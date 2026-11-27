import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarCrashFogueteControlador,
  esquemaIniciarCrash,
  esquemaSacarCrash,
} from '../controladores/crashFogueteControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { CrashFogueteServico } from '../servicos/crashFogueteServico';

/**
 * Define as rotas do Crash Foguete montadas em /api/jogos/crash.
 */
export function criarCrashFogueteRotas(
  crashServico: CrashFogueteServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarCrashFogueteControlador(crashServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.get('/ativa', autenticacaoObrigatoria, controlador.obterAtiva);

  roteador.post(
    '/iniciar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaIniciarCrash }),
    controlador.iniciar,
  );

  roteador.post(
    '/sacar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaSacarCrash }),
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
