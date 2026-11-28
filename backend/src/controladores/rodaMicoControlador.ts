import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { RodaMicoServico } from '../servicos/rodaMicoServico';
import { SegmentosRoda } from '../utilitarios/rodaMico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaApostaRoda = z.object({
  segmentos: z.coerce
    .number({ error: 'A quantidade de segmentos é obrigatória.' })
    .int('A quantidade de segmentos deve ser um número inteiro.')
    .refine(
      (valor): valor is SegmentosRoda =>
        valor === 10 || valor === 20 || valor === 30,
      'Quantidade de segmentos deve ser 10, 20 ou 30.',
    ),
  risco: z.enum(['BAIXO', 'MEDIO', 'ALTO'], {
    error: 'Nível de risco deve ser "BAIXO", "MEDIO" ou "ALTO".',
  }),
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

type CorpoApostaRoda = z.infer<typeof esquemaApostaRoda>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do jogo Roda do Mico.
 */
export function criarRodaMicoControlador(rodaServico: RodaMicoServico) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await rodaServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async apostar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoApostaRoda>(resposta);
      const resultado = await rodaServico.apostar(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await rodaServico.listarHistorico(
        usuarioId,
        paginacao,
      );
      resposta.status(200).json(historico);
    },
  };
}
