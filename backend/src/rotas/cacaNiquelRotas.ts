import { RequestHandler, Router } from 'express';
import {
  criarCacaNiquelControlador,
  esquemaGiroCacaNiquel,
} from '../controladores/cacaNiquelControlador';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { CacaNiquelServico } from '../servicos/cacaNiquelServico';

/**
 * Define as rotas do Caça-Níquel montadas em /api/jogos/caca-niquel.
 */
export function criarCacaNiquelRotas(
  cacaNiquelServico: CacaNiquelServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarCacaNiquelControlador(cacaNiquelServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.post(
    '/girar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaGiroCacaNiquel }),
    controlador.girar,
  );

  roteador.get(
    '/historico',
    autenticacaoObrigatoria,
    validarRequisicao({ consulta: esquemaPaginacao }),
    controlador.listarHistorico,
  );

  return roteador;
}
