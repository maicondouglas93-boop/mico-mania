import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarRodaMicoControlador,
  esquemaApostaRoda,
} from '../controladores/rodaMicoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { RodaMicoServico } from '../servicos/rodaMicoServico';

/**
 * Monta as rotas do jogo Roda do Mico em /api/jogos/roda.
 */
export function criarRodaMicoRotas(
  rodaServico: RodaMicoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarRodaMicoControlador(rodaServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.post(
    '/apostar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaApostaRoda }),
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
