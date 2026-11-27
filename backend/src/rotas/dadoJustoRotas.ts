import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarDadoJustoControlador,
  esquemaApostaDadoJusto,
} from '../controladores/dadoJustoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { DadoJustoServico } from '../servicos/dadoJustoServico';

/**
 * Define as rotas do jogo Dado Justo montadas em /api/jogos/dado-justo.
 */
export function criarDadoJustoRotas(
  dadoJustoServico: DadoJustoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarDadoJustoControlador(dadoJustoServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.post(
    '/apostar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaApostaDadoJusto }),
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
