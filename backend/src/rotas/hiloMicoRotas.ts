import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarHiLoMicoControlador,
  esquemaIniciarHiLo,
  esquemaPalpiteHiLo,
  esquemaPularHiLo,
  esquemaSacarHiLo,
} from '../controladores/hiloMicoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { HiLoMicoServico } from '../servicos/hiloMicoServico';

/**
 * Define as rotas do Hi-Lo do Mico montadas em /api/jogos/hilo.
 */
export function criarHiLoMicoRotas(
  hiLoServico: HiLoMicoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarHiLoMicoControlador(hiLoServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.get('/ativa', autenticacaoObrigatoria, controlador.obterAtiva);

  roteador.post(
    '/iniciar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaIniciarHiLo }),
    controlador.iniciar,
  );

  roteador.post(
    '/palpite',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaPalpiteHiLo }),
    controlador.palpitar,
  );

  roteador.post(
    '/pular',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaPularHiLo }),
    controlador.pular,
  );

  roteador.post(
    '/sacar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaSacarHiLo }),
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
