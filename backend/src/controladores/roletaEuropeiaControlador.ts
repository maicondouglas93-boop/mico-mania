import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { RoletaEuropeiaServico } from '../servicos/roletaEuropeiaServico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaApostaRoleta = z
  .object({
    tipoAposta: z.enum(
      [
        'PLENO',
        'VERMELHO',
        'PRETO',
        'PAR',
        'IMPAR',
        'BAIXO',
        'ALTO',
        'DUZIA',
        'COLUNA',
      ],
      { error: 'Tipo de aposta inválido para Roleta Europeia.' },
    ),
    valorApostado: z.coerce
      .number({ error: 'Valor da aposta é obrigatório.' })
      .positive('O valor da aposta deve ser maior que zero.'),
    numero: z.coerce.number().int().min(0).max(36).optional(),
    duzia: z.coerce
      .number()
      .int()
      .refine((v): v is 1 | 2 | 3 => v === 1 || v === 2 || v === 3, {
        message: 'A dúzia deve ser 1, 2 ou 3.',
      })
      .optional(),
    coluna: z.coerce
      .number()
      .int()
      .refine((v): v is 1 | 2 | 3 => v === 1 || v === 2 || v === 3, {
        message: 'A coluna deve ser 1, 2 ou 3.',
      })
      .optional(),
    chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
  })
  .superRefine((dados, contexto) => {
    if (dados.tipoAposta === 'PLENO' && dados.numero === undefined) {
      contexto.addIssue({
        code: 'custom',
        path: ['numero'],
        message: 'Para aposta PLENO, informe um número entre 0 e 36.',
      });
    }

    if (dados.tipoAposta === 'DUZIA' && dados.duzia === undefined) {
      contexto.addIssue({
        code: 'custom',
        path: ['duzia'],
        message: 'Para aposta DUZIA, informe duzia igual a 1, 2 ou 3.',
      });
    }

    if (dados.tipoAposta === 'COLUNA' && dados.coluna === undefined) {
      contexto.addIssue({
        code: 'custom',
        path: ['coluna'],
        message: 'Para aposta COLUNA, informe coluna igual a 1, 2 ou 3.',
      });
    }
  });

type CorpoApostaRoleta = z.infer<typeof esquemaApostaRoleta>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP da Roleta Europeia.
 */
export function criarRoletaEuropeiaControlador(
  roletaServico: RoletaEuropeiaServico,
) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await roletaServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async apostar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoApostaRoleta>(resposta);
      const resultado = await roletaServico.apostar(usuarioId, dados);
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await roletaServico.listarHistorico(usuarioId, paginacao);
      resposta.status(200).json(historico);
    },
  };
}
