import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
  obterParametrosValidados,
} from '../intermediarios/validarRequisicao';
import { AuditoriaServico } from '../servicos/auditoriaServico';
import { esquemaPaginacao, esquemaParametroIdUuid } from './carteiraControlador';

const tiposLancamentoEnum = z.enum([
  'DEPOSITO_PIX',
  'SAQUE_BLOQUEIO',
  'SAQUE_CONCLUIDO',
  'SAQUE_ESTORNADO',
  'APOSTA_DEBITADA',
  'PREMIO_CREDITADO',
  'ESTORNO_RODADA',
  'BONUS_CREDITO',
  'AJUSTE_ADMINISTRATIVO',
]);

const tiposJogoEnum = z.enum([
  'ROLETA_EUROPEIA',
  'DADO_JUSTO',
  'CACA_NIQUEL',
  'TIGRE_DA_SORTE',
  'CAMPO_MINADO',
  'CRASH_FOGUETE',
  'PLINKO',
  'TORRE_MICO',
  'RODA_MICO',
  'PENALTI_MICO',
  'KENO_MICO',
  'RASPADINHA_MICO',
  'HILO_MICO',
  'MICO_OLIMPO',
  'COFRE_MICO',
  'CORRIDA_MICO',
  'CODIGO_MICO',
]);

export const esquemaFiltroLedgerAdmin = esquemaPaginacao.extend({
  usuarioId: z.string().uuid('usuarioId inválido (UUID esperado).').optional(),
  tipo: tiposLancamentoEnum.optional(),
});

export const esquemaFiltroUsuariosAdmin = esquemaPaginacao.extend({
  papel: z.enum(['JOGADOR', 'ADMINISTRADOR']).optional(),
  ativo: z
    .enum(['true', 'false'])
    .optional()
    .transform((valor) =>
      valor === undefined ? undefined : valor === 'true',
    ),
  busca: z.string().trim().max(120).optional(),
});

export const esquemaAlterarStatusUsuario = z.object({
  ativo: z.boolean({ error: 'O campo "ativo" deve ser booleano.' }),
});

export const esquemaFiltroRodadasAdmin = esquemaPaginacao.extend({
  tipoJogo: tiposJogoEnum.optional(),
  usuarioId: z.string().uuid('usuarioId inválido (UUID esperado).').optional(),
  apenasPremiadas: z
    .enum(['true', 'false'])
    .optional()
    .transform((valor) => valor === 'true'),
});

export const esquemaFiltroConfiguracoesJogos = z.object({
  tipoJogo: tiposJogoEnum.optional(),
  apenasAtivas: z
    .enum(['true', 'false'])
    .optional()
    .transform((valor) => valor === 'true'),
});

export const esquemaCriarConfiguracaoJogo = z.object({
  tipoJogo: tiposJogoEnum,
  nomeExibicao: z
    .string({ error: 'Nome de exibição é obrigatório.' })
    .trim()
    .min(3, 'Nome de exibição deve ter ao menos 3 caracteres.')
    .max(100),
  descricaoRegras: z
    .string({ error: 'Descrição das regras é obrigatória.' })
    .trim()
    .min(10, 'Descrição das regras deve ter ao menos 10 caracteres.')
    .max(1000),
  rtpTeoricoPercentual: z.coerce
    .number({ error: 'RTP teórico é obrigatório.' })
    .min(1, 'RTP teórico mínimo é 1%.')
    .max(100, 'RTP teórico máximo é 100%.'),
  margemCasaPercentual: z.coerce
    .number({ error: 'Margem da casa é obrigatória.' })
    .min(0, 'Margem da casa não pode ser negativa.')
    .max(99, 'Margem da casa máxima é 99%.'),
  apostaMinima: z.coerce.number().positive('Aposta mínima deve ser positiva.'),
  apostaMaxima: z.coerce.number().positive('Aposta máxima deve ser positiva.'),
  parametros: z.record(z.string(), z.unknown()).default({}),
  ativa: z.boolean().default(true),
});

type FiltroLedger = z.infer<typeof esquemaFiltroLedgerAdmin>;
type FiltroUsuarios = z.infer<typeof esquemaFiltroUsuariosAdmin>;
type FiltroRodadas = z.infer<typeof esquemaFiltroRodadasAdmin>;
type CorpoAlterarStatus = z.infer<typeof esquemaAlterarStatusUsuario>;
type FiltroConfiguracoes = z.infer<typeof esquemaFiltroConfiguracoesJogos>;
type CorpoCriarConfiguracao = z.infer<typeof esquemaCriarConfiguracaoJogo>;
type ParametroIdUuid = z.infer<typeof esquemaParametroIdUuid>;

/**
 * Cria o controlador HTTP administrativo para auditoria, usuários, rodadas e versionamento matemático.
 */
export function criarAuditoriaControlador(auditoriaServico: AuditoriaServico) {
  return {
    async obterResumo(_requisicao: Request, resposta: Response): Promise<void> {
      const resumo = await auditoriaServico.obterResumoPlataforma();
      resposta.status(200).json(resumo);
    },

    async listarLedger(_requisicao: Request, resposta: Response): Promise<void> {
      const filtro = obterConsultaValidada<FiltroLedger>(resposta);
      const ledger = await auditoriaServico.listarLedgerGlobal(filtro);
      resposta.status(200).json(ledger);
    },

    async listarUsuarios(_requisicao: Request, resposta: Response): Promise<void> {
      const filtro = obterConsultaValidada<FiltroUsuarios>(resposta);
      const usuarios = await auditoriaServico.listarUsuarios(filtro);
      resposta.status(200).json(usuarios);
    },

    async obterUsuarioDetalhe(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const detalhes = await auditoriaServico.obterDetalhesUsuario(id);
      resposta.status(200).json(detalhes);
    },

    async alterarStatusUsuario(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId: adminId } = obterUsuarioAutenticado(resposta);
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const { ativo } = obterCorpoValidado<CorpoAlterarStatus>(resposta);
      const usuario = await auditoriaServico.alterarStatusUsuario(
        adminId,
        id,
        ativo,
      );
      resposta.status(200).json({ usuario });
    },

    async listarRodadas(_requisicao: Request, resposta: Response): Promise<void> {
      const filtro = obterConsultaValidada<FiltroRodadas>(resposta);
      const rodadas = await auditoriaServico.listarRodadasGlobal(filtro);
      resposta.status(200).json(rodadas);
    },

    async listarConfiguracoesJogos(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const filtro = obterConsultaValidada<FiltroConfiguracoes>(resposta);
      const configuracoes = await auditoriaServico.listarConfiguracoesJogos(filtro);
      resposta.status(200).json({ itens: configuracoes });
    },

    async criarConfiguracaoJogo(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId: adminId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoCriarConfiguracao>(resposta);
      const configuracao = await auditoriaServico.criarNovaVersaoConfiguracao(
        adminId,
        dados,
      );
      resposta.status(201).json({ configuracao });
    },

    async ativarConfiguracaoJogo(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const configuracao = await auditoriaServico.ativarVersaoConfiguracao(id);
      resposta.status(200).json({ configuracao });
    },

    async obterRodadaDetalhe(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const detalhes = await auditoriaServico.obterDetalhesRodada(id);
      resposta.status(200).json(detalhes);
    },

    async obterLancamentoDetalhe(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const detalhes = await auditoriaServico.obterDetalhesLancamento(id);
      resposta.status(200).json(detalhes);
    },

    async obterSaqueDetalhe(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const detalhes = await auditoriaServico.obterDetalhesSaque(id);
      resposta.status(200).json(detalhes);
    },

    async obterDepositoDetalhe(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const detalhes = await auditoriaServico.obterDetalhesDeposito(id);
      resposta.status(200).json(detalhes);
    },
  };
}
