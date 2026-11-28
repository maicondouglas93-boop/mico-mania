import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { TorreMicoServico } from '../servicos/torreMicoServico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaIniciarTorre = z.object({
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  dificuldade: z.enum(['FACIL', 'MEDIO', 'DIFICIL', 'EXTREMO'], {
    error: 'Dificuldade deve ser FACIL, MEDIO, DIFICIL ou EXTREMO.',
  }),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

export const esquemaEscolherPortaTorre = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
  porta: z.coerce
    .number({ error: 'Porta escolhida é obrigatória.' })
    .int('A porta escolhida deve ser inteira.')
    .min(0, 'A porta mínima é 0.')
    .max(3, 'A porta máxima é 3.'),
});

export const esquemaSacarTorre = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
});

type CorpoIniciar = z.infer<typeof esquemaIniciarTorre>;
type CorpoEscolher = z.infer<typeof esquemaEscolherPortaTorre>;
type CorpoSacar = z.infer<typeof esquemaSacarTorre>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do Mico Tower.
 */
export function criarTorreMicoControlador(torreServico: TorreMicoServico) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await torreServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async obterAtiva(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const resultado = await torreServico.obterPartidaAtiva(usuarioId);
      resposta.status(200).json(resultado);
    },

    async iniciar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoIniciar>(resposta);
      const resultado = await torreServico.iniciarPartida(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async escolher(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoEscolher>(resposta);
      const resultado = await torreServico.escolherPorta(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async sacar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoSacar>(resposta);
      const resultado = await torreServico.sacar(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await torreServico.listarHistorico(
        usuarioId,
        paginacao,
      );
      resposta.status(200).json(historico);
    },
  };
}
