import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { HiLoMicoServico } from '../servicos/hiloMicoServico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaIniciarHiLo = z.object({
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

export const esquemaPalpiteHiLo = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
  palpite: z.enum(['MAIOR', 'MENOR'], {
    error: 'Palpite deve ser MAIOR ou MENOR.',
  }),
});

export const esquemaPularHiLo = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
});

export const esquemaSacarHiLo = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
});

type CorpoIniciar = z.infer<typeof esquemaIniciarHiLo>;
type CorpoPalpite = z.infer<typeof esquemaPalpiteHiLo>;
type CorpoPular = z.infer<typeof esquemaPularHiLo>;
type CorpoSacar = z.infer<typeof esquemaSacarHiLo>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do Hi-Lo do Mico.
 */
export function criarHiLoMicoControlador(hiLoServico: HiLoMicoServico) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await hiLoServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async obterAtiva(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const resultado = await hiLoServico.obterPartidaAtiva(usuarioId);
      resposta.status(200).json(resultado);
    },

    async iniciar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoIniciar>(resposta);
      const resultado = await hiLoServico.iniciarPartida(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async palpitar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoPalpite>(resposta);
      const resultado = await hiLoServico.palpitar(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async pular(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoPular>(resposta);
      const resultado = await hiLoServico.pular(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async sacar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoSacar>(resposta);
      const resultado = await hiLoServico.sacar(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await hiLoServico.listarHistorico(usuarioId, paginacao);
      resposta.status(200).json(historico);
    },
  };
}
