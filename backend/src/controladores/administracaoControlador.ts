import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
  obterParametrosValidados,
} from '../intermediarios/validarRequisicao';
import { CarteiraServico } from '../servicos/carteiraServico';
import { esquemaFiltroSaques, esquemaParametroIdUuid } from './carteiraControlador';

function ehUrlHttpsValida(valor: string): boolean {
  try {
    return new URL(valor).protocol === 'https:';
  } catch {
    return false;
  }
}

export const esquemaAprovarSaque = z.object({
  identificadorPix: z.string().trim().min(3).max(150).optional(),
  comprovanteUrl: z
    .string()
    .trim()
    .url('URL do comprovante inválida.')
    .refine(ehUrlHttpsValida, {
      message: 'URL do comprovante deve utilizar protocolo HTTPS.',
    })
    .optional(),
  observacaoAdmin: z.string().trim().max(500).optional(),
});

export const esquemaRejeitarSaque = z.object({
  motivoRejeicao: z
    .string({ error: 'Motivo da rejeição é obrigatório.' })
    .trim()
    .min(5, 'Informe um motivo de rejeição com ao menos 5 caracteres.')
    .max(500, 'Motivo de rejeição excede 500 caracteres.'),
  observacaoAdmin: z.string().trim().max(500).optional(),
});

export const esquemaCreditoManual = z.object({
  usuarioId: z.string().uuid('usuarioId inválido (UUID esperado).'),
  valor: z.coerce
    .number({ error: 'Valor do crédito é obrigatório.' })
    .positive('O valor deve ser maior que zero.'),
  tipo: z
    .enum(['BONUS_CREDITO', 'AJUSTE_ADMINISTRATIVO'])
    .default('AJUSTE_ADMINISTRATIVO'),
  descricao: z
    .string({ error: 'Descrição do lançamento é obrigatória.' })
    .trim()
    .min(3, 'Descrição deve ter ao menos 3 caracteres.')
    .max(200, 'Descrição deve ter no máximo 200 caracteres.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

type FiltroSaquesAdmin = z.infer<typeof esquemaFiltroSaques>;
type ParametroIdUuid = z.infer<typeof esquemaParametroIdUuid>;
type CorpoAprovarSaque = z.infer<typeof esquemaAprovarSaque>;
type CorpoRejeitarSaque = z.infer<typeof esquemaRejeitarSaque>;
type CorpoCreditoManual = z.infer<typeof esquemaCreditoManual>;

/**
 * Cria o controlador administrativo para avaliação manual de saques e créditos auditados.
 */
export function criarAdministracaoControlador(carteiraServico: CarteiraServico) {
  return {
    async listarSaques(_requisicao: Request, resposta: Response): Promise<void> {
      const filtro = obterConsultaValidada<FiltroSaquesAdmin>(resposta);
      const saques = await carteiraServico.listarSaquesAdmin(filtro);
      resposta.status(200).json(saques);
    },

    async marcarEmAnalise(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId: adminId } = obterUsuarioAutenticado(resposta);
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const solicitacao = await carteiraServico.iniciarAnaliseSaque(id, adminId);
      resposta.status(200).json({ solicitacao });
    },

    async aprovarSaque(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId: adminId } = obterUsuarioAutenticado(resposta);
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const dados = obterCorpoValidado<CorpoAprovarSaque>(resposta);
      const resultado = await carteiraServico.aprovarSaqueManual(id, adminId, dados);
      resposta.status(200).json(resultado);
    },

    async rejeitarSaque(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId: adminId } = obterUsuarioAutenticado(resposta);
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const dados = obterCorpoValidado<CorpoRejeitarSaque>(resposta);
      const resultado = await carteiraServico.rejeitarSaqueManual(id, adminId, dados);
      resposta.status(200).json(resultado);
    },

    async creditarManualmente(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId: adminId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoCreditoManual>(resposta);
      const resultado = await carteiraServico.creditarManualmente(adminId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },
  };
}
