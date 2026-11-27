import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarTigreDaSorteControlador,
  esquemaGiroTigreDaSorte,
} from '../controladores/tigreDaSorteControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { TigreDaSorteServico } from '../servicos/tigreDaSorteServico';

/**
 * Define as rotas do Tigre da Sorte 3x3 montadas em /api/jogos/tigre-da-sorte.
 */
export function criarTigreDaSorteRotas(
  tigreServico: TigreDaSorteServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarTigreDaSorteControlador(tigreServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.post(
    '/girar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaGiroTigreDaSorte }),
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
