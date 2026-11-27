import { Router } from 'express';
import {
  criarSaudeControlador,
  esquemaConsultaSaude,
} from '../controladores/saudeControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { SaudeServico } from '../servicos/saudeServico';

/**
 * Define as rotas de verificação de saúde montadas em /api/saude.
 */
export function criarSaudeRotas(saudeServico: SaudeServico): Router {
  const roteador = Router();
  const controlador = criarSaudeControlador(saudeServico);

  roteador.get(
    '/',
    validarRequisicao({ consulta: esquemaConsultaSaude }),
    controlador.verificar,
  );

  return roteador;
}
