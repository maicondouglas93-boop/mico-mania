import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { esquemaPaginacao } from '../controladores/carteiraControlador';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import { obterConsultaValidada, obterCorpoValidado, validarRequisicao } from '../intermediarios/validarRequisicao';
import type { RepositorioCofre } from '../modelos/cofreMicoModelo';

const esquemaIniciar = z.object({
  valorApostado: z.number().positive(),
  chaveIdempotencia: z.string().uuid(),
});

const esquemaConcluir = z.object({
  partidaId: z.string().uuid(),
  guardados: z.tuple([z.boolean(), z.boolean(), z.boolean()]),
});

export function criarCofreMicoRotas(repositorio: RepositorioCofre, autenticacao: RequestHandler) {
  const rotas = Router();

  rotas.get('/regras', async (_req, res) => {
    res.json(await repositorio.obterRegras());
  });
  rotas.get('/ativa', autenticacao, async (_req, res) => {
    const { usuarioId } = obterUsuarioAutenticado(res);
    res.set('Cache-Control', 'no-store').json(await repositorio.obterAtiva(usuarioId));
  });
  rotas.post('/iniciar', autenticacao, validarRequisicao({ corpo: esquemaIniciar }), async (_req, res) => {
    const { usuarioId } = obterUsuarioAutenticado(res);
    const { valorApostado, chaveIdempotencia } = obterCorpoValidado<z.infer<typeof esquemaIniciar>>(res);
    const resultado = await repositorio.iniciar(usuarioId, valorApostado, chaveIdempotencia);
    res.status(resultado.idempotente ? 200 : 201).json(resultado);
  });
  rotas.post('/concluir', autenticacao, validarRequisicao({ corpo: esquemaConcluir }), async (_req, res) => {
    const { usuarioId } = obterUsuarioAutenticado(res);
    const { partidaId, guardados } = obterCorpoValidado<z.infer<typeof esquemaConcluir>>(res);
    res.json(await repositorio.concluir(usuarioId, partidaId, guardados));
  });
  rotas.get('/historico', autenticacao, validarRequisicao({ consulta: esquemaPaginacao }), async (_req, res) => {
    const { usuarioId } = obterUsuarioAutenticado(res);
    const paginacao = obterConsultaValidada<z.infer<typeof esquemaPaginacao>>(res);
    res.set('Cache-Control', 'no-store').json(await repositorio.listarHistorico(usuarioId, paginacao));
  });

  return rotas;
}
