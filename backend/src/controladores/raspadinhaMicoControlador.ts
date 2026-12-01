import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { RaspadinhaMicoServico } from '../servicos/raspadinhaMicoServico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaApostaRaspadinha = z.object({
  risco: z.enum(['BAIXO', 'MEDIO', 'ALTO'], {
    error: 'Modalidade deve ser "BAIXO", "MEDIO" ou "ALTO".',
  }),
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

type CorpoApostaRaspadinha = z.infer<typeof esquemaApostaRaspadinha>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do jogo Raspadinha do Mico.
 */
export function criarRaspadinhaMicoControlador(
  raspadinhaServico: RaspadinhaMicoServico,
) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await raspadinhaServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async apostar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoApostaRaspadinha>(resposta);
      const resultado = await raspadinhaServico.apostar(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await raspadinhaServico.listarHistorico(
        usuarioId,
        paginacao,
      );
      resposta.status(200).json(historico);
    },
  };
}
