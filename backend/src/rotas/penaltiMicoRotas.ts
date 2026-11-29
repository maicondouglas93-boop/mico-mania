import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarPenaltiMicoControlador,
  esquemaChutarPenalti,
  esquemaIniciarPenalti,
  esquemaSacarPenalti,
} from '../controladores/penaltiMicoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { PenaltiMicoServico } from '../servicos/penaltiMicoServico';

/**
 * Define as rotas do Pênalti do Mico montadas em /api/jogos/penalti.
 */
export function criarPenaltiMicoRotas(
  penaltiServico: PenaltiMicoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarPenaltiMicoControlador(penaltiServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.get('/ativa', autenticacaoObrigatoria, controlador.obterAtiva);

  roteador.post(
    '/iniciar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaIniciarPenalti }),
    controlador.iniciar,
  );

  roteador.post(
    '/chutar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaChutarPenalti }),
    controlador.chutar,
  );

  roteador.post(
    '/sacar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaSacarPenalti }),
    controlador.sacar,
  );

  roteador.get(
    '/historico',
    autenticacaoObrigatoria,
    validarRequisicao({ consulta: esquemaPaginacao }),
    controlador.listarHistorico,
  );

  return roteador;
}
