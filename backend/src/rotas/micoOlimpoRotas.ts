import { RequestHandler, Router } from 'express';
import {
  criarMicoOlimpoControlador,
  esquemaGirarBonusMicoOlimpo,
  esquemaGirarMicoOlimpo,
  esquemaHistoricoMicoOlimpo,
} from '../controladores/micoOlimpoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { MicoOlimpoServico } from '../servicos/micoOlimpoServico';

/**
 * Define as rotas do slot Mico Olimpo montadas em /api/jogos/mico-olimpo.
 */
export function criarMicoOlimpoRotas(
  micoOlimpoServico: MicoOlimpoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarMicoOlimpoControlador(micoOlimpoServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.get('/estado', autenticacaoObrigatoria, controlador.obterEstado);

  roteador.post(
    '/girar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaGirarMicoOlimpo }),
    controlador.girar,
  );

  roteador.post(
    '/girar-bonus',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaGirarBonusMicoOlimpo }),
    controlador.girarBonus,
  );

  roteador.get(
    '/historico',
    autenticacaoObrigatoria,
    validarRequisicao({ consulta: esquemaHistoricoMicoOlimpo }),
    controlador.listarHistorico,
  );

  return roteador;
}
