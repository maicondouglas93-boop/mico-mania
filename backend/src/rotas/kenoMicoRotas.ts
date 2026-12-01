import { RequestHandler, Router } from 'express';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import {
  criarKenoMicoControlador,
  esquemaApostaKeno,
} from '../controladores/kenoMicoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { KenoMicoServico } from '../servicos/kenoMicoServico';

/**
 * Monta as rotas do jogo Keno do Mico em /api/jogos/keno.
 */
export function criarKenoMicoRotas(
  kenoServico: KenoMicoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarKenoMicoControlador(kenoServico);

  roteador.get('/regras', controlador.obterRegras);

  roteador.post(
    '/apostar',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaApostaKeno }),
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
