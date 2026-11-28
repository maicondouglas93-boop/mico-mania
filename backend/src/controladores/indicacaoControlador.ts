import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { IndicacaoServico } from '../servicos/indicacaoServico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaAtualizarConfiguracaoIndicacao = z.object({
  ativa: z.boolean({ error: 'O campo "ativa" deve ser booleano.' }),
  valorBonusIndicador: z.coerce
    .number({ error: 'Valor do bônus para quem indica é obrigatório.' })
    .min(0, 'O bônus para quem indica não pode ser negativo.')
    .max(1000, 'O bônus máximo para quem indica é R$ 1.000,00.'),
  valorBonusIndicado: z.coerce
    .number({ error: 'Valor do bônus para quem foi indicado é obrigatório.' })
    .min(0, 'O bônus para o indicado não pode ser negativo.')
    .max(1000, 'O bônus máximo para o indicado é R$ 1.000,00.'),
  depositoMinimo: z.coerce
    .number({ error: 'Depósito mínimo é obrigatório.' })
    .min(0, 'O depósito mínimo não pode ser negativo.')
    .max(5000, 'O depósito mínimo máximo permitido é R$ 5.000,00.'),
  gatilho: z.enum(['PRIMEIRO_DEPOSITO', 'CADASTRO'], {
    error: 'Gatilho deve ser PRIMEIRO_DEPOSITO ou CADASTRO.',
  }),
});

export const esquemaFiltroIndicacoesAdmin = esquemaPaginacao.extend({
  status: z.enum(['PENDENTE', 'CREDITADO', 'CANCELADO']).optional(),
});

type CorpoConfigIndicacao = z.infer<typeof esquemaAtualizarConfiguracaoIndicacao>;
type FiltroIndicacoesAdmin = z.infer<typeof esquemaFiltroIndicacoesAdmin>;

/**
 * Cria o controlador HTTP das rotas públicas, de jogador e administrativas de indicações.
 */
export function criarIndicacaoControlador(indicacaoServico: IndicacaoServico) {
  return {
    async obterConfiguracaoPublica(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const configuracao = await indicacaoServico.obterConfiguracaoPublica();
      resposta.status(200).json({ configuracao });
    },

    async obterMeuResumo(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const resumo = await indicacaoServico.obterResumoJogador(usuarioId);
      resposta.status(200).json(resumo);
    },

    async obterConfiguracaoAdmin(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const configuracao = await indicacaoServico.obterConfiguracaoAdmin();
      resposta.status(200).json({ configuracao });
    },

    async atualizarConfiguracaoAdmin(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoConfigIndicacao>(resposta);
      const configuracao = await indicacaoServico.atualizarConfiguracaoAdmin(
        usuarioId,
        dados,
      );
      resposta.status(200).json({ configuracao });
    },

    async listarIndicacoesAdmin(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const filtro = obterConsultaValidada<FiltroIndicacoesAdmin>(resposta);
      const resultado = await indicacaoServico.listarIndicacoesAdmin(filtro);
      resposta.status(200).json(resultado);
    },
  };
}
