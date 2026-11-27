import { NextFunction, Request, RequestHandler, Response } from 'express';

export interface OpcoesLimitadorRequisicoes {
  janelaMs: number;
  maximoRequisicoes: number;
  prefixoChave: string;
  desabilitado?: boolean;
}

interface RegistroJanela {
  contagem: number;
  resetaEm: number;
}

/**
 * Cria um intermediário de limitação de taxa (rate limit) em memória por IP
 * usando janela fixa com limpeza periódica sem bloquear o encerramento do processo.
 */
export function criarLimitadorRequisicoes(
  opcoes: OpcoesLimitadorRequisicoes,
): RequestHandler {
  if (opcoes.desabilitado || opcoes.maximoRequisicoes <= 0) {
    return (_requisicao: Request, _resposta: Response, proximo: NextFunction) => {
      proximo();
    };
  }

  const registros = new Map<string, RegistroJanela>();
  const intervaloLimpeza = Math.max(opcoes.janelaMs, 60_000);

  const temporizador = setInterval(() => {
    const agora = Date.now();
    for (const [chave, registro] of registros.entries()) {
      if (registro.resetaEm <= agora) {
        registros.delete(chave);
      }
    }
  }, intervaloLimpeza);

  // Evita manter o event loop ativo durante testes ou encerramento limpo.
  temporizador.unref();

  return (requisicao: Request, resposta: Response, proximo: NextFunction): void => {
    const ip = requisicao.ip || requisicao.socket.remoteAddress || 'desconhecido';
    const chave = `${opcoes.prefixoChave}:${ip}`;
    const agora = Date.now();

    let registro = registros.get(chave);
    if (!registro || registro.resetaEm <= agora) {
      registro = {
        contagem: 0,
        resetaEm: agora + opcoes.janelaMs,
      };
      registros.set(chave, registro);
    }

    registro.contagem += 1;

    const restantes = Math.max(0, opcoes.maximoRequisicoes - registro.contagem);
    const segundosAteReset = Math.max(
      1,
      Math.ceil((registro.resetaEm - agora) / 1000),
    );

    resposta.setHeader('X-RateLimit-Limit', String(opcoes.maximoRequisicoes));
    resposta.setHeader('X-RateLimit-Remaining', String(restantes));
    resposta.setHeader(
      'X-RateLimit-Reset',
      String(Math.ceil(registro.resetaEm / 1000)),
    );

    if (registro.contagem > opcoes.maximoRequisicoes) {
      resposta.setHeader('Retry-After', String(segundosAteReset));
      resposta.status(429).json({
        erro: 'Muitas requisições. Aguarde alguns instantes e tente novamente.',
        codigo: 'LIMITE_REQUISICOES_EXCEDIDO',
      });
      return;
    }

    proximo();
  };
}
