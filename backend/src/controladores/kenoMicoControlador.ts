import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { KenoMicoServico } from '../servicos/kenoMicoServico';
import {
  MAXIMO_ESCOLHAS_KENO,
  TOTAL_NUMEROS_KENO,
} from '../utilitarios/kenoMico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaApostaKeno = z.object({
  numerosEscolhidos: z
    .array(
      z.coerce
        .number({ error: 'Número da cartela inválido.' })
        .int('Os números da cartela devem ser inteiros.')
        .min(1, 'O menor número permitido é 1.')
        .max(TOTAL_NUMEROS_KENO, `O maior número permitido é ${TOTAL_NUMEROS_KENO}.`),
      { error: 'Escolha entre 1 e 10 números para apostar.' },
    )
    .min(1, 'Escolha pelo menos 1 número.')
    .max(MAXIMO_ESCOLHAS_KENO, `Escolha no máximo ${MAXIMO_ESCOLHAS_KENO} números.`),
  risco: z.enum(['BAIXO', 'MEDIO', 'ALTO'], {
    error: 'Nível de risco deve ser "BAIXO", "MEDIO" ou "ALTO".',
  }),
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

type CorpoApostaKeno = z.infer<typeof esquemaApostaKeno>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do jogo Keno do Mico.
 */
export function criarKenoMicoControlador(kenoServico: KenoMicoServico) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await kenoServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async apostar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoApostaKeno>(resposta);
      const resultado = await kenoServico.apostar(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await kenoServico.listarHistorico(
        usuarioId,
        paginacao,
      );
      resposta.status(200).json(historico);
    },
  };
}
