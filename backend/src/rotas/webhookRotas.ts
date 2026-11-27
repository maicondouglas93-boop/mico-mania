import { Router } from 'express';
import {
  criarDepositoControlador,
  esquemaWebhookAsaas,
} from '../controladores/depositoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { DepositoServico } from '../servicos/depositoServico';

/**
 * Define as rotas públicas autenticadas por token de webhook em /api/webhooks.
 */
export function criarWebhookRotas(depositoServico: DepositoServico): Router {
  const roteador = Router();
  const controlador = criarDepositoControlador(depositoServico);

  roteador.post(
    '/asaas',
    validarRequisicao({ corpo: esquemaWebhookAsaas }),
    controlador.receberWebhookAsaas,
  );

  return roteador;
}
