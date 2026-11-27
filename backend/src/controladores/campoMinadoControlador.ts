import { Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import {
  obterConsultaValidada,
  obterCorpoValidado,
} from '../intermediarios/validarRequisicao';
import { CampoMinadoServico } from '../servicos/campoMinadoServico';
import { esquemaPaginacao } from './carteiraControlador';

export const esquemaIniciarCampoMinado = z.object({
  valorApostado: z.coerce
    .number({ error: 'Valor da aposta é obrigatório.' })
    .positive('O valor da aposta deve ser maior que zero.'),
  quantidadeMinas: z.coerce
    .number({ error: 'Quantidade de minas é obrigatória.' })
    .int('Quantidade de minas deve ser um número inteiro.')
    .min(1, 'Mínimo de 1 mina por tabuleiro.')
    .max(24, 'Máximo de 24 minas por tabuleiro.'),
  chaveIdempotencia: z.string().trim().min(8).max(120).optional(),
});

export const esquemaRevelarCampoMinado = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
  posicao: z.coerce
    .number({ error: 'Posição da célula é obrigatória.' })
    .int('A posição da célula deve ser inteira.')
    .min(0, 'A posição mínima é 0.')
    .max(24, 'A posição máxima é 24.'),
});

export const esquemaSacarCampoMinado = z.object({
  partidaId: z.string().uuid('partidaId inválido (UUID esperado).').optional(),
});

type CorpoIniciar = z.infer<typeof esquemaIniciarCampoMinado>;
type CorpoRevelar = z.infer<typeof esquemaRevelarCampoMinado>;
type CorpoSacar = z.infer<typeof esquemaSacarCampoMinado>;
type ConsultaHistorico = z.infer<typeof esquemaPaginacao>;

/**
 * Cria o controlador HTTP do Campo Minado 5x5.
 */
export function criarCampoMinadoControlador(
  campoMinadoServico: CampoMinadoServico,
) {
  return {
    async obterRegras(_requisicao: Request, resposta: Response): Promise<void> {
      const regras = await campoMinadoServico.obterRegras();
      resposta.status(200).json(regras);
    },

    async obterAtiva(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const resultado = await campoMinadoServico.obterPartidaAtiva(usuarioId);
      resposta.status(200).json(resultado);
    },

    async iniciar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoIniciar>(resposta);
      const resultado = await campoMinadoServico.iniciarPartida(
        usuarioId,
        dados,
      );
      resposta.status(resultado.idempotente ? 200 : 201).json(resultado);
    },

    async revelar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoRevelar>(resposta);
      const resultado = await campoMinadoServico.revelarCelula(
        usuarioId,
        dados,
      );
      resposta.status(200).json(resultado);
    },

    async sacar(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const dados = obterCorpoValidado<CorpoSacar>(resposta);
      const resultado = await campoMinadoServico.sacar(usuarioId, dados);
      resposta.status(200).json(resultado);
    },

    async listarHistorico(
      _requisicao: Request,
      resposta: Response,
    ): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const paginacao = obterConsultaValidada<ConsultaHistorico>(resposta);
      const historico = await campoMinadoServico.listarHistorico(
        usuarioId,
        paginacao,
      );
      resposta.status(200).json(historico);
    },
  };
}
