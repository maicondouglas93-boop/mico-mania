import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { MicoOlimpoServico } from '../servicos/micoOlimpoServico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaGirarMicoOlimpo = z.object({
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

export const esquemaGirarBonusMicoOlimpo = z.object({
  sessaoBonusId: z
    .string()
    .uuid('sessaoBonusId inválido (UUID esperado).')
    .optional(),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

export const esquemaHistoricoMicoOlimpo = esquemaPaginacao.extend({
  modo: z.enum(['TODOS', 'BASE', 'BONUS']).optional().default('TODOS'),
});

type CorpoGirar = z.infer<typeof esquemaGirarMicoOlimpo>;
type CorpoGirarBonus = z.infer<typeof esquemaGirarBonusMicoOlimpo>;
type ConsultaHistorico = z.infer<typeof esquemaHistoricoMicoOlimpo>;

/**
 * Controlador HTTP do slot Mico Olimpo.
 */
export function criarMicoOlimpoControlador(
  micoOlimpoServico: MicoOlimpoServico,
) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await micoOlimpoServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async obterEstado(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const estado = await micoOlimpoServico.obterEstado(usuarioId);
      resposta.status(200).json(estado);
    },

    async girar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoGirar>(resposta);
      const resultado = await micoOlimpoServico.girar(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async girarBonus(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoGirarBonus>(resposta);
      const resultado = await micoOlimpoServico.girarBonus(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const { pagina, limite, modo } =
        obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await micoOlimpoServico.listarHistorico(
        usuarioId,
        { pagina, limite },
        { modo },
      );
      resposta.status(200).json(historico);
    },
  };
}
