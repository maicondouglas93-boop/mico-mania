import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { CrashFogueteServico } from '../servicos/crashFogueteServico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaIniciarCrash = z.object({
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  autoCashout: z
    .union([
      z.coerce
        .number()
        .min(1.01, 'O auto-cashout mínimo é 1.01x.')
        .max(10_000, 'O auto-cashout máximo é 10.000x.'),
      z.null(),
    ])
    .optional(),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

export const esquemaSacarCrash = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
});

type CorpoIniciarCrash = z.infer<typeof esquemaIniciarCrash>;
type CorpoSacarCrash = z.infer<typeof esquemaSacarCrash>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do Crash Foguete.
 */
export function criarCrashFogueteControlador(
  crashServico: CrashFogueteServico,
) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await crashServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async obterAtiva(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const resultado = await crashServico.obterEstadoAtivo(usuarioId);
      resposta.status(200).json(resultado);
    },

    async iniciar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoIniciarCrash>(resposta);
      const resultado = await crashServico.iniciarPartida(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async sacar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoSacarCrash>(resposta);
      const resultado = await crashServico.sacar(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await crashServico.listarHistorico(
        usuarioId,
        paginacao,
      );
      resposta.status(200).json(historico);
    },
  };
}
