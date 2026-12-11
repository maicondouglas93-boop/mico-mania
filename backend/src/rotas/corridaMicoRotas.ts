import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import { obterConsultaValidada, obterCorpoValidado, validarRequisicao } from '../intermediarios/validarRequisicao';
import type { RepositorioCorrida } from '../modelos/corridaMicoModelo';
import { COMPETIDORES_CORRIDA } from '../utilitarios/corridaMico';

const esquemaApostar = z.object({
  competidor: z.enum(COMPETIDORES_CORRIDA.map(({ id }) => id)),
  valorApostado: z.number().positive(),
  chaveIdempotencia: z.string().uuid(),
});

export function criarCorridaMicoRotas(repositorio: RepositorioCorrida, autenticacao: RequestHandler) {
  const rotas = Router();

  rotas.get('/regras', async (_req, res) => {
    res.json(await repositorio.obterRegras());
  });
  rotas.post('/apostar', autenticacao, validarRequisicao({ corpo: esquemaApostar }), async (_req, res) => {
    const { usuarioId } = obterUsuarioAutenticado(res);
    const entrada = obterCorpoValidado<z.infer<typeof esquemaApostar>>(res);
    const resultado = await repositorio.apostar(usuarioId, entrada);
    res.status(resultado.idempotente ? 200 : 201).json(resultado);
  });
  rotas.get('/historico', autenticacao, validarRequisicao({ consulta: esquemaPaginacao }), async (_req, res) => {
    const { usuarioId } = obterUsuarioAutenticado(res);
    const paginacao = obterConsultaValidada<z.infer<typeof esquemaPaginacao>>(res);
    res.set('Cache-Control', 'no-store').json(await repositorio.listarHistorico(usuarioId, paginacao));
  });

  return rotas;
}
