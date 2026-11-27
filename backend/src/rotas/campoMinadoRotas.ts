import { RequestHandler, Router } from 'express';
import {
  criarCampoMinadoControlador,
  esquemaIniciarCampoMinado,
  esquemaRevelarCampoMinado,
  esquemaSacarCampoMinado,
} from '../controladores/campoMinadoControlador';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { CampoMinadoServico } from '../servicos/campoMinadoServico';

/**
 * Define as rotas do Campo Minado 5x5 montadas em /api/jogos/campo-minado.
 */
export function criarCampoMinadoRotas(
  campoMinadoServico: CampoMinadoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarCampoMinadoControlador(campoMinadoServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.get('/ativa', autenticacaoObrigatoria, controlador.obterAtiva);

  roteador.post(
    '/iniciar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaIniciarCampoMinado }),
    controlador.iniciar,
  );

  roteador.post(
    '/revelar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaRevelarCampoMinado }),
    controlador.revelar,
  );

  roteador.post(
    '/sacar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaSacarCampoMinado }),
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
