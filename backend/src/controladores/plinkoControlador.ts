import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { PlinkoServico } from '../servicos/plinkoServico';
import { LinhasPlinko } from '../utilitarios/plinko';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaApostaPlinko = z.object({
  linhas: z.coerce
    .number({ error: 'A quantidade de linhas é obrigatória.' })
    .int('A quantidade de linhas deve ser um número inteiro.')
    .refine(
      (valor): valor is LinhasPlinko =>
        valor === 8 || valor === 12 || valor === 16,
      'Quantidade de linhas deve ser 8, 12 ou 16.',
    ),
  risco: z.enum(['BAIXO', 'MEDIO', 'ALTO'], {
    error: 'Nível de risco deve ser "BAIXO", "MEDIO" ou "ALTO".',
  }),
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

type CorpoApostaPlinko = z.infer<typeof esquemaApostaPlinko>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do jogo Plinko Mico.
 */
export function criarPlinkoControlador(plinkoServico: PlinkoServico) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await plinkoServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async apostar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoApostaPlinko>(resposta);
      const resultado = await plinkoServico.apostar(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await plinkoServico.listarHistorico(
        usuarioId,
        paginacao,
      );
      resposta.status(200).json(historico);
    },
  };
}
