import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarPlinkoControlador,
  esquemaApostaPlinko,
} from '../controladores/plinkoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { PlinkoServico } from '../servicos/plinkoServico';

/**
 * Monta as rotas do jogo Plinko Mico.
 */
export function criarPlinkoRotas(
  plinkoServico: PlinkoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarPlinkoControlador(plinkoServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.post(
    '/apostar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaApostaPlinko }),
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
