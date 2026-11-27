import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { DepositoServico } from '../servicos/depositoServico';
import { esquemaPaginacao } from './carteiraControlador';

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

type CorpoGerarDeposito = z.infer<typeof esquemaGerarDepositoPix>;
type FiltroDepositosQuery = z.infer<typeof esquemaFiltroDepositos>;
type CorpoWebhookAsaas = z.infer<typeof esquemaWebhookAsaas>;

/**
 * Cria o controlador HTTP para depósitos Pix via Asaas e recepção de webhooks.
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
  };
}
