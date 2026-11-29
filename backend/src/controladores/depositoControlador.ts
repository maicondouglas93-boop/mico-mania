import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
  obterParametrosValidados,
} from '../intermediarios/validarRequisicao';
import { DepositoServico } from '../servicos/depositoServico';
import {
  esquemaPaginacao,
  esquemaParametroIdUuid,
} from './carteiraControlador';

export const esquemaGerarDepositoPix = z.object({
  valor: z.coerce
    .number({ error: 'O valor do depósito é obrigatório.' })
    .positive('O valor do depósito deve ser maior que zero.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

export const esquemaFiltroDepositos = esquemaPaginacao.extend({
  status: z
    .enum(['PENDENTE', 'CONFIRMADO', 'VENCIDO', 'CANCELADO', 'ESTORNADO'])
    .optional(),
});

export const esquemaWebhookAsaas = z.object({
  event: z.string().min(1, 'Evento do webhook é obrigatório.'),
  payment: z
    .object({
      id: z.string().min(1),
      value: z.number().optional(),
      status: z.string().optional(),
    })
    .optional(),
});

export const esquemaWebhookMercadoPago = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    type: z.string().optional(),
    topic: z.string().optional(),
    action: z.string().optional(),
    data: z
      .object({
        id: z.union([z.string(), z.number()]).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const esquemaWebhookInfinitePay = z
  .object({
    event: z.string().optional(),
    type: z.string().optional(),
    status: z.string().optional(),
    order_nsu: z.string().optional(),
    invoice_slug: z.string().optional(),
    slug: z.string().optional(),
    transaction_nsu: z.string().optional(),
    amount: z.union([z.number(), z.string()]).optional(),
    paid_amount: z.union([z.number(), z.string()]).optional(),
    installments: z.union([z.number(), z.string()]).optional(),
    capture_method: z.string().optional(),
    receipt_url: z.string().optional(),
    data: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

export const esquemaVerificarDepositoBody = z
  .object({
    orderNsu: z.string().trim().max(150).optional(),
    transactionNsu: z.string().trim().max(150).optional(),
    slug: z.string().trim().max(150).optional(),
  })
  .optional();

type CorpoGerarDeposito = z.infer<typeof esquemaGerarDepositoPix>;
type FiltroDepositosQuery = z.infer<typeof esquemaFiltroDepositos>;
type CorpoWebhookAsaas = z.infer<typeof esquemaWebhookAsaas>;
type ParametroIdUuid = z.infer<typeof esquemaParametroIdUuid>;
type CorpoWebhookMercadoPago = z.infer<typeof esquemaWebhookMercadoPago>;
type CorpoWebhookInfinitePay = z.infer<typeof esquemaWebhookInfinitePay>;

/**
 * Cria o controlador HTTP para depósitos Pix (Mercado Pago / Asaas) e recepção de webhooks.
 */
export function criarDepositoControlador(depositoServico: DepositoServico) {
  return {
    async gerarDepositoPix(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoGerarDeposito>(resposta);
      const resultado = await depositoServico.gerarDepositoPix(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async verificarDepositoJogador(
      requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const parsedBody = esquemaVerificarDepositoBody.safeParse(requisicao.body);
      const extras = parsedBody.success ? parsedBody.data : undefined;
      const resultado = await depositoServico.verificarDepositoJogador(
        usuarioId,
        id,
        extras,
      );
      resposta.status(200).json(resultado);
    },

    async listarDepositosJogador(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const filtro = obterConsultaValidada<FiltroDepositosQuery>(resposta);
      const depositos = await depositoServico.listarDepositosJogador(
        usuarioId,
        filtro,
      );
      resposta.status(200).json(depositos);
    },

    async listarDepositosAdmin(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const filtro = obterConsultaValidada<FiltroDepositosQuery>(resposta);
      const depositos = await depositoServico.listarDepositosAdmin(filtro);
      resposta.status(200).json(depositos);
    },

    async receberWebhookAsaas(
      requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const tokenRecebido = requisicao.header('asaas-access-token') ?? '';
      const payload = obterCorpoValidado<CorpoWebhookAsaas>(resposta);
      const resultado = await depositoServico.processarWebhookAsaas(
        tokenRecebido,
        payload,
      );
      resposta.status(200).json(resultado);
    },

    async receberWebhookMercadoPago(
      requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const xSignature = requisicao.header('x-signature') ?? '';
      const xRequestId = requisicao.header('x-request-id') ?? '';
      const query = requisicao.query as Record<string, unknown>;
      const dataIdQuery =
        typeof query['data.id'] === 'string'
          ? query['data.id']
          : typeof query.id === 'string'
            ? query.id
            : '';
      const tipoQuery =
        typeof query.type === 'string'
          ? query.type
          : typeof query.topic === 'string'
            ? query.topic
            : '';
      const payload = obterCorpoValidado<CorpoWebhookMercadoPago>(resposta);

      const resultado = await depositoServico.processarWebhookMercadoPago({
        xSignature,
        xRequestId,
        dataIdQuery,
        tipoQuery,
        payload,
      });
      resposta.status(200).json(resultado);
    },

    async receberWebhookInfinitePay(
      requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const query = requisicao.query as Record<string, unknown>;
      const tokenHeader = requisicao.header('x-infinitepay-token') ?? '';
      const tokenQuery = typeof query.token === 'string' ? query.token : '';
      const payload = obterCorpoValidado<CorpoWebhookInfinitePay>(resposta);

      const resultado = await depositoServico.processarWebhookInfinitePay({
        tokenRecebido: tokenHeader || tokenQuery,
        payload,
      });
      resposta.status(200).json(resultado);
    },
  };
}
