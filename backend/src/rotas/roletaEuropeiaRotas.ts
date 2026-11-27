import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarRoletaEuropeiaControlador,
  esquemaApostaRoleta,
} from '../controladores/roletaEuropeiaControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { RoletaEuropeiaServico } from '../servicos/roletaEuropeiaServico';

/**
 * Define as rotas da Roleta Europeia montadas em /api/jogos/roleta-europeia.
 */
export function criarRoletaEuropeiaRotas(
  roletaServico: RoletaEuropeiaServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarRoletaEuropeiaControlador(roletaServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.post(
    '/apostar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaApostaRoleta }),
    controlador.apostar,
  );

  roteador.get(
    '/historico',
    autenticacaoObrigatoria,
    validarRequisicao({ consulta: esquemaPaginacao }),
    controlador.listarHistorico,
  );

  return roteador;
}
