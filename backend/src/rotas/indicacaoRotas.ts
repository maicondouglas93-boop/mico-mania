import { RequestHandler, Router } from 'express';
import { criarIndicacaoControlador } from '../controladores/indicacaoControlador';
import { IndicacaoServico } from '../servicos/indicacaoServico';

/**
 * Define as rotas de programa de indicação sob /api/indicacoes.
 */
export function criarIndicacaoRotas(
  indicacaoServico: IndicacaoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarIndicacaoControlador(indicacaoServico);

  roteador.get('/configuracao', controlador.obterConfiguracaoPublica);
  roteador.get(
    '/meu-resumo',
    autenticacaoObrigatoria,
    controlador.obterMeuResumo,
  );

  return roteador;
}
