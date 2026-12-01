import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarRaspadinhaMicoControlador,
  esquemaApostaRaspadinha,
} from '../controladores/raspadinhaMicoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { RaspadinhaMicoServico } from '../servicos/raspadinhaMicoServico';

/**
 * Monta as rotas do jogo Raspadinha do Mico em /api/jogos/raspadinha.
 */
export function criarRaspadinhaMicoRotas(
  raspadinhaServico: RaspadinhaMicoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarRaspadinhaMicoControlador(raspadinhaServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.post(
    '/apostar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaApostaRaspadinha }),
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
