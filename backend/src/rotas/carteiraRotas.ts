import { RequestHandler, Router } from 'express';
import {
  criarCarteiraControlador,
  esquemaFiltroSaques,
  esquemaPaginacao,
  esquemaParametroIdUuid,
  esquemaSolicitarSaque,
} from '../controladores/carteiraControlador';
import {
  criarDepositoControlador,
  esquemaFiltroDepositos,
  esquemaGerarDepositoPix,
} from '../controladores/depositoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { CarteiraServico } from '../servicos/carteiraServico';
import { DepositoServico } from '../servicos/depositoServico';

/**
 * Define as rotas da carteira BRL, depósitos Pix (Asaas) e saques manuais em /api/carteira.
 */
export function criarCarteiraRotas(
  carteiraServico: CarteiraServico,
  depositoServico: DepositoServico,
  autenticacaoObrigatoria: RequestHandler,
): Router {
  const roteador = Router();
  const controlador = criarCarteiraControlador(carteiraServico);
  const controladorDeposito = criarDepositoControlador(depositoServico);

  roteador.use(autenticacaoObrigatoria);

  roteador.get('/saldo', controlador.obterSaldo);

  roteador.get(
    '/extrato',
    validarRequisicao({ consulta: esquemaPaginacao }),
    controlador.listarExtrato,
  );

  roteador.post(
    '/depositos/pix',
    validarRequisicao({ corpo: esquemaGerarDepositoPix }),
    controladorDeposito.gerarDepositoPix,
  );

  roteador.get(
    '/depositos',
    validarRequisicao({ consulta: esquemaFiltroDepositos }),
    controladorDeposito.listarDepositosJogador,
  );

  roteador.post(
    '/depositos/:id/verificar',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    controladorDeposito.verificarDepositoJogador,
  );

  roteador.post(
    '/saques',
    validarRequisicao({ corpo: esquemaSolicitarSaque }),
    controlador.solicitarSaque,
  );

  roteador.get(
    '/saques',
    validarRequisicao({ consulta: esquemaFiltroSaques }),
    controlador.listarSaques,
  );

  roteador.post(
    '/saques/:id/cancelar',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    controlador.cancelarSaque,
  );

  return roteador;
}
