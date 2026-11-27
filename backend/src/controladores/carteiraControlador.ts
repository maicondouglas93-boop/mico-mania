import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
  obterParametrosValidados,
} from '../intermediarios/validarRequisicao';
import { CarteiraServico } from '../servicos/carteiraServico';

export const esquemaPaginacao = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
});

export const esquemaFiltroSaques = esquemaPaginacao.extend({
  status: z
    .enum(['PENDENTE', 'EM_ANALISE', 'PAGO', 'REJEITADO', 'CANCELADO'])
    .optional(),
});

export const esquemaSolicitarSaque = z.object({
  valor: z.coerce
    .number({ error: 'Valor do saque é obrigatório.' })
    .positive('O valor do saque deve ser positivo.'),
  tipoChavePix: z.enum(['CPF', 'CNPJ', 'EMAIL', 'TELEFONE', 'ALEATORIA'], {
    error: 'Tipo de chave Pix inválido.',
  }),
  chavePix: z
    .string({ error: 'Chave Pix é obrigatória.' })
    .trim()
    .min(3, 'Chave Pix inválida.')
    .max(140, 'Chave Pix excede o tamanho máximo.'),
  nomeTitular: z
    .string({ error: 'Nome do titular é obrigatório.' })
    .trim()
    .min(3, 'Nome do titular deve ter ao menos 3 caracteres.')
    .max(120, 'Nome do titular excede o tamanho máximo.'),
  cpfTitular: z.string().trim().min(11).max(14).optional(),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

export const esquemaParametroIdUuid = z.object({
  id: z.string().uuid('Identificador inválido (UUID esperado).'),
});

type ConsultaPaginacao = z.infer<typeof esquemaPaginacao>;
type ConsultaFiltroSaques = z.infer<typeof esquemaFiltroSaques>;
type CorpoSolicitarSaque = z.infer<typeof esquemaSolicitarSaque>;
type ParametroIdUuid = z.infer<typeof esquemaParametroIdUuid>;

/**
 * Cria o controlador HTTP da carteira BRL, extrato e saques manuais do jogador.
 */
export function criarCarteiraControlador(carteiraServico: CarteiraServico) {
  return {
    async obterSaldo(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const saldo = await carteiraServico.obterSaldo(usuarioId);
      resposta.status(200).json(saldo);
    },

    async listarExtrato(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaPaginacao>(resposta);
      const extrato = await carteiraServico.listarExtrato(usuarioId, paginacao);
      resposta.status(200).json(extrato);
    },

    async solicitarSaque(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoSolicitarSaque>(resposta);
      const resultado = await carteiraServico.solicitarSaque(usuarioId, dados);
      resposta.status(201).json(resultado);
    },

    async listarSaques(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const filtro = obterConsultaValidada<ConsultaFiltroSaques>(resposta);
      const saques = await carteiraServico.listarSaquesJogador(usuarioId, filtro);
      resposta.status(200).json(saques);
    },

    async cancelarSaque(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const { id } = obterParametrosValidados<ParametroIdUuid>(resposta);
      const resultado = await carteiraServico.cancelarSaqueJogador(id, usuarioId);
      resposta.status(200).json(resultado);
    },
  };
}
