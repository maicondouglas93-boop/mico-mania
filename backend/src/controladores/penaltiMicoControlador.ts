import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { PenaltiMicoServico } from '../servicos/penaltiMicoServico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaIniciarPenalti = z.object({
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  dificuldade: z.enum(['FACIL', 'MEDIO', 'DIFICIL'], {
    error: 'Dificuldade deve ser FACIL, MEDIO ou DIFICIL.',
  }),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

export const esquemaChutarPenalti = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
  alvo: z.coerce
    .number({ error: 'Alvo do chute é obrigatório.' })
    .int('O alvo escolhido deve ser inteiro.')
    .min(0, 'O alvo mínimo é 0.')
    .max(4, 'O alvo máximo é 4.'),
});

export const esquemaSacarPenalti = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
});

type CorpoIniciar = z.infer<typeof esquemaIniciarPenalti>;
type CorpoChutar = z.infer<typeof esquemaChutarPenalti>;
type CorpoSacar = z.infer<typeof esquemaSacarPenalti>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do Pênalti do Mico.
 */
export function criarPenaltiMicoControlador(
  penaltiServico: PenaltiMicoServico,
) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await penaltiServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async obterAtiva(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const resultado = await penaltiServico.obterPartidaAtiva(usuarioId);
      resposta.status(200).json(resultado);
    },

    async iniciar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoIniciar>(resposta);
      const resultado = await penaltiServico.iniciarPartida(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async chutar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoChutar>(resposta);
      const resultado = await penaltiServico.chutar(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async sacar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoSacar>(resposta);
      const resultado = await penaltiServico.sacar(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await penaltiServico.listarHistorico(
        usuarioId,
        paginacao,
      );
      resposta.status(200).json(historico);
    },
  };
}
