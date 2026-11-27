import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { DadoJustoServico } from '../servicos/dadoJustoServico';
import { ALVO_MAXIMO_DADO, ALVO_MINIMO_DADO } from '../utilitarios/dadoJusto';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaApostaDadoJusto = z.object({
  direcao: z.enum(['ABAIXO', 'ACIMA'], {
    error: 'Direção deve ser "ABAIXO" ou "ACIMA".',
  }),
  alvo: z.coerce
    .number({ error: 'O alvo é obrigatório.' })
    .int('O alvo deve ser um número inteiro.')
    .min(ALVO_MINIMO_DADO, `O alvo mínimo é ${ALVO_MINIMO_DADO}.`)
    .max(ALVO_MAXIMO_DADO, `O alvo máximo é ${ALVO_MAXIMO_DADO}.`),
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

type CorpoApostaDado = z.infer<typeof esquemaApostaDadoJusto>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do jogo Dado Justo.
 */
export function criarDadoJustoControlador(dadoJustoServico: DadoJustoServico) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await dadoJustoServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async apostar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoApostaDado>(resposta);
      const resultado = await dadoJustoServico.apostar(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await dadoJustoServico.listarHistorico(
        usuarioId,
        paginacao,
      );
      resposta.status(200).json(historico);
    },
  };
}
