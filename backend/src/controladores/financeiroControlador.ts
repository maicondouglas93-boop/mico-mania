import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
  obterParametrosValidados,
} from '../intermediarios/validarRequisicao';
import { FinanceiroServico } from '../servicos/financeiroServico';
import { esquemaParametroIdUuid } from './carteiraControlador';

const regexDataIsoCurta = /^\d{4}-\d{2}-\d{2}$/;

export const esquemaFiltroFinanceiro = z.object({
  dataInicio: z
    .string()
    .trim()
    .regex(regexDataIsoCurta, 'dataInicio deve estar no formato AAAA-MM-DD.')
    .optional(),
  dataFim: z
    .string()
    .trim()
    .regex(regexDataIsoCurta, 'dataFim deve estar no formato AAAA-MM-DD.')
    .optional(),
});

export const esquemaCriarLancamentoCaixa = z.object({
  tipo: z.enum(['ENTRADA', 'SAIDA', 'RETIRADA_LUCRO']),
  categoria: z.enum([
    'APORTE_CAIXA',
    'RECEITA_EXTRA',
    'MARKETING',
    'INFRAESTRUTURA',
    'TAXAS_GATEWAY',
    'EQUIPE',
    'IMPOSTOS',
    'RETIRADA_SOCIO',
    'OUTROS',
  ]),
  valor: z.coerce
    .number({ error: 'Valor do lançamento é obrigatório.' })
    .positive('O valor do lançamento deve ser maior que zero.')
    .max(10_000_000, 'O valor máximo permitido por lançamento é R$ 10.000.000,00.'),
  descricao: z
    .string({ error: 'Descrição é obrigatória.' })
    .trim()
    .min(3, 'Descrição deve ter ao menos 3 caracteres.')
    .max(200, 'Descrição deve ter no máximo 200 caracteres.'),
  dataReferencia: z
    .string({ error: 'Data de referência é obrigatória.' })
    .trim()
    .regex(regexDataIsoCurta, 'dataReferencia deve estar no formato AAAA-MM-DD.'),
  observacao: z.string().trim().max(500).optional(),
});

type FiltroFinanceiroQuery = z.infer<typeof esquemaFiltroFinanceiro>;
type CorpoCriarLancamentoCaixa = z.infer<typeof esquemaCriarLancamentoCaixa>;
type ParametroIdUuid = z.infer<typeof esquemaParametroIdUuid>;

/**
 * Cria o controlador HTTP financeiro do painel administrativo.
 */
export function criarFinanceiroControlador(financeiroServico: FinanceiroServico) {
  return {
    async obterResumo(_requisicao: Request, resposta: Response): Promise<void> {
      const filtro = obterConsultaValidada<FiltroFinanceiroQuery>(resposta);
      const resumo = await financeiroServico.obterResumo(filtro);
      resposta.status(200).json(resumo);
    },

    async criarLancamento(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId: adminId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoCriarLancamentoCaixa>(resposta);
      const lancamento = await financeiroServico.criarLancamento(adminId, dados);
      resposta.status(201).json({ lancamento });
    },

    async excluirLancamento(_requisicao: Request, resposta: Response): Promise<void> {
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      await financeiroServico.excluirLancamento(id);
      resposta.status(204).send();
    },
  };
}
