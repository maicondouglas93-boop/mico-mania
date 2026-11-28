import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarTorreMicoControlador,
  esquemaEscolherPortaTorre,
  esquemaIniciarTorre,
  esquemaSacarTorre,
} from '../controladores/torreMicoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { TorreMicoServico } from '../servicos/torreMicoServico';

/**
 * Define as rotas do Mico Tower montadas em /api/jogos/torre.
 */
export function criarTorreMicoRotas(
  torreServico: TorreMicoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarTorreMicoControlador(torreServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.get('/ativa', autenticacaoObrigatoria, controlador.obterAtiva);

  roteador.post(
    '/iniciar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaIniciarTorre }),
    controlador.iniciar,
  );

  roteador.post(
    '/escolher',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaEscolherPortaTorre }),
    controlador.escolher,
  );

  roteador.post(
    '/sacar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaSacarTorre }),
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
