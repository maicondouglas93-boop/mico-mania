import { RequestHandler, Router } from 'express';
import {
  criarAdministracaoControlador,
  esquemaAprovarSaque,
  esquemaCreditoManual,
  esquemaRejeitarSaque,
} from '../controladores/administracaoControlador';
import {
  criarAuditoriaControlador,
  esquemaAlterarStatusUsuario,
  esquemaCriarConfiguracaoJogo,
  esquemaFiltroConfiguracoesJogos,
  esquemaFiltroLedgerAdmin,
  esquemaFiltroRodadasAdmin,
  esquemaFiltroUsuariosAdmin,
} from '../controladores/auditoriaControlador';
import {
  esquemaFiltroSaques,
  esquemaParametroIdUuid,
} from '../controladores/carteiraControlador';
import {
  criarDepositoControlador,
  esquemaFiltroDepositos,
} from '../controladores/depositoControlador';
import {
  criarFinanceiroControlador,
  esquemaCriarLancamentoCaixa,
  esquemaFiltroFinanceiro,
} from '../controladores/financeiroControlador';
import {
  criarIndicacaoControlador,
  esquemaAtualizarConfiguracaoIndicacao,
  esquemaFiltroIndicacoesAdmin,
} from '../controladores/indicacaoControlador';
import {
  exigirPapel,
  obterUsuarioAutenticado,
} from '../intermediarios/autenticacao';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { AuditoriaServico } from '../servicos/auditoriaServico';
import { AutenticacaoServico } from '../servicos/autenticacaoServico';
import { CarteiraServico } from '../servicos/carteiraServico';
import { DepositoServico } from '../servicos/depositoServico';
import { FinanceiroServico } from '../servicos/financeiroServico';
import { IndicacaoServico } from '../servicos/indicacaoServico';

/**
 * Define as rotas administrativas protegidas em /api/administracao.
 */
export function criarAdministracaoRotas(
  carteiraServico: CarteiraServico,
  auditoriaServico: AuditoriaServico,
  depositoServico: DepositoServico,
  autenticacaoObrigatoria: RequestHandler,
  autenticacaoServico?: AutenticacaoServico,
  indicacaoServico?: IndicacaoServico,
  financeiroServico?: FinanceiroServico,
): Router {
  const roteador = Router();
  const controladorSaques = criarAdministracaoControlador(carteiraServico);
  const controladorAuditoria = criarAuditoriaControlador(auditoriaServico);
  const controladorDeposito = criarDepositoControlador(depositoServico);
  const controladorFinanceiro = financeiroServico
    ? criarFinanceiroControlador(financeiroServico)
    : null;
  const controladorIndicacao = indicacaoServico
    ? criarIndicacaoControlador(indicacaoServico)
    : null;

  roteador.use(autenticacaoObrigatoria, exigirPapel('ADMINISTRADOR'));

  roteador.get(
    '/saques',
    validarRequisicao({ consulta: esquemaFiltroSaques }),
    controladorSaques.listarSaques,
  );

  roteador.get(
    '/saques/:id',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    controladorAuditoria.obterSaqueDetalhe,
  );

  roteador.patch(
    '/saques/:id/em-analise',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    controladorSaques.marcarEmAnalise,
  );

  roteador.post(
    '/saques/:id/aprovar',
    validarRequisicao({
      parametros: esquemaParametroIdUuid,
      corpo: esquemaAprovarSaque,
    }),
    controladorSaques.aprovarSaque,
  );

  roteador.post(
    '/saques/:id/rejeitar',
    validarRequisicao({
      parametros: esquemaParametroIdUuid,
      corpo: esquemaRejeitarSaque,
    }),
    controladorSaques.rejeitarSaque,
  );

  roteador.post(
    '/creditos-manuais',
    validarRequisicao({ corpo: esquemaCreditoManual }),
    controladorSaques.creditarManualmente,
  );

  roteador.get('/auditoria/resumo', controladorAuditoria.obterResumo);

  roteador.get(
    '/ledger',
    validarRequisicao({ consulta: esquemaFiltroLedgerAdmin }),
    controladorAuditoria.listarLedger,
  );

  roteador.get(
    '/ledger/:id',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    controladorAuditoria.obterLancamentoDetalhe,
  );

  roteador.get(
    '/usuarios',
    validarRequisicao({ consulta: esquemaFiltroUsuariosAdmin }),
    controladorAuditoria.listarUsuarios,
  );

  roteador.get(
    '/usuarios/:id',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    controladorAuditoria.obterUsuarioDetalhe,
  );

  roteador.patch(
    '/usuarios/:id/status',
    validarRequisicao({
      parametros: esquemaParametroIdUuid,
      corpo: esquemaAlterarStatusUsuario,
    }),
    controladorAuditoria.alterarStatusUsuario,
  );

  roteador.get(
    '/usuarios/:id/sessoes',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    async (requisicao, resposta) => {
      const ativas = autenticacaoServico
        ? await autenticacaoServico.contarSessoesAtivas(String(requisicao.params.id))
        : 0;
      resposta.status(200).json({ sessoesAtivas: ativas });
    },
  );

  roteador.post(
    '/usuarios/:id/sessoes/encerrar',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    async (requisicao, resposta) => {
      const encerradas = autenticacaoServico
        ? await autenticacaoServico.encerrarSessoesUsuario(String(requisicao.params.id))
        : 0;
      resposta.status(200).json({ sessoesEncerradas: encerradas });
    },
  );

  roteador.post(
    '/usuarios/:id/codigo-recuperacao',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    async (requisicao, resposta) => {
      if (!autenticacaoServico) {
        throw new ErroAplicacao(
          'Serviço de autenticação indisponível.',
          503,
          'SERVICO_INDISPONIVEL',
        );
      }
      const { usuarioId: adminId } = obterUsuarioAutenticado(resposta);
      const resultado = await autenticacaoServico.gerarCodigoRecuperacaoAdmin(
        adminId,
        String(requisicao.params.id),
      );
      resposta.status(201).json(resultado);
    },
  );

  roteador.get(
    '/rodadas',
    validarRequisicao({ consulta: esquemaFiltroRodadasAdmin }),
    controladorAuditoria.listarRodadas,
  );

  roteador.get(
    '/rodadas/:id',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    controladorAuditoria.obterRodadaDetalhe,
  );

  roteador.get(
    '/configuracoes-jogos',
    validarRequisicao({ consulta: esquemaFiltroConfiguracoesJogos }),
    controladorAuditoria.listarConfiguracoesJogos,
  );

  roteador.post(
    '/configuracoes-jogos',
    validarRequisicao({ corpo: esquemaCriarConfiguracaoJogo }),
    controladorAuditoria.criarConfiguracaoJogo,
  );

  roteador.post(
    '/configuracoes-jogos/:id/ativar',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    controladorAuditoria.ativarConfiguracaoJogo,
  );

  roteador.get(
    '/depositos',
    validarRequisicao({ consulta: esquemaFiltroDepositos }),
    controladorDeposito.listarDepositosAdmin,
  );

  roteador.get(
    '/depositos/:id',
    validarRequisicao({ parametros: esquemaParametroIdUuid }),
    controladorAuditoria.obterDepositoDetalhe,
  );

  if (controladorFinanceiro) {
    roteador.get(
      '/financeiro/resumo',
      validarRequisicao({ consulta: esquemaFiltroFinanceiro }),
      controladorFinanceiro.obterResumo,
    );

    roteador.post(
      '/financeiro/lancamentos',
      validarRequisicao({ corpo: esquemaCriarLancamentoCaixa }),
      controladorFinanceiro.criarLancamento,
    );

    roteador.delete(
      '/financeiro/lancamentos/:id',
      validarRequisicao({ parametros: esquemaParametroIdUuid }),
      controladorFinanceiro.excluirLancamento,
    );
  }

  if (controladorIndicacao) {
    roteador.get(
      '/indicacoes/configuracao',
      controladorIndicacao.obterConfiguracaoAdmin,
    );

    roteador.patch(
      '/indicacoes/configuracao',
      validarRequisicao({ corpo: esquemaAtualizarConfiguracaoIndicacao }),
      controladorIndicacao.atualizarConfiguracaoAdmin,
    );

    roteador.get(
      '/indicacoes',
      validarRequisicao({ consulta: esquemaFiltroIndicacoesAdmin }),
      controladorIndicacao.listarIndicacoesAdmin,
    );
  }

  return roteador;
}
