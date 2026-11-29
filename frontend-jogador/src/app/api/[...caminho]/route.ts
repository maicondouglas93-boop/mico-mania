import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const preferredRegion = 'iad1';

const CABECALHOS_REQUISICAO_PERMITIDOS = [
  'accept',
  'authorization',
  'content-type',
  'cookie',
  'user-agent',
  'x-contexto-app',
  'x-forwarded-for',
] as const;

const CABECALHOS_RESPOSTA_IGNORADOS = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-encoding',
  'content-length',
  'host',
  'set-cookie',
]);

function resolverBaseBackend(): URL {
  const baseBruta = (
    process.env.API_INTERNA_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:3333'
  ).replace(/\/$/, '');

  return new URL(baseBruta);
}

async function encaminhar(
  requisicao: NextRequest,
  contexto: { params: Promise<{ caminho: string[] }> },
): Promise<NextResponse> {
  const { caminho } = await contexto.params;

  let urlDestino: URL;
  try {
    const urlBase = resolverBaseBackend();
    const segmentos = caminho.map((segmento) => encodeURIComponent(segmento)).join('/');
    urlDestino = new URL(`/api/${segmentos}${requisicao.nextUrl.search}`, urlBase);

    if (urlDestino.origin !== urlBase.origin) {
      return NextResponse.json(
        { erro: 'Caminho de requisição inválido.', codigo: 'CAMINHO_INVALIDO' },
        { status: 400 },
      );
    }
  } catch {
    return NextResponse.json(
      { erro: 'Caminho de requisição inválido.', codigo: 'CAMINHO_INVALIDO' },
      { status: 400 },
    );
  }

  const cabecalhos = new Headers();
  for (const nome of CABECALHOS_REQUISICAO_PERMITIDOS) {
    const valor = requisicao.headers.get(nome);
    if (valor !== null) {
      cabecalhos.set(nome, valor);
    }
  }

  const metodo = requisicao.method.toUpperCase();
  let corpo: ArrayBuffer | undefined;
  if (metodo !== 'GET' && metodo !== 'HEAD') {
    const buffer = await requisicao.arrayBuffer();
    if (buffer.byteLength > 0) {
      corpo = buffer;
    }
  }

  try {
    const respostaUpstream = await fetch(urlDestino, {
      method: metodo,
      headers: cabecalhos,
      body: corpo,
      redirect: 'manual',
      cache: 'no-store',
    });

    const cabecalhosResposta = new Headers();
    respostaUpstream.headers.forEach((valor, chave) => {
      if (!CABECALHOS_RESPOSTA_IGNORADOS.has(chave.toLowerCase())) {
        cabecalhosResposta.append(chave, valor);
      }
    });

    for (const cookie of respostaUpstream.headers.getSetCookie()) {
      cabecalhosResposta.append('set-cookie', cookie);
    }

    if (respostaUpstream.status === 204 || respostaUpstream.status === 304) {
      return new NextResponse(null, {
        status: respostaUpstream.status,
        headers: cabecalhosResposta,
      });
    }

    const corpoResposta = await respostaUpstream.arrayBuffer();
    cabecalhosResposta.set('content-length', String(corpoResposta.byteLength));
    return new NextResponse(corpoResposta, {
      status: respostaUpstream.status,
      headers: cabecalhosResposta,
    });
  } catch {
    return NextResponse.json(
      { erro: 'Serviço temporariamente indisponível.', codigo: 'SERVICO_INDISPONIVEL' },
      { status: 502 },
    );
  }
}

export function GET(
  requisicao: NextRequest,
  contexto: { params: Promise<{ caminho: string[] }> },
) {
  return encaminhar(requisicao, contexto);
}

export function POST(
  requisicao: NextRequest,
  contexto: { params: Promise<{ caminho: string[] }> },
) {
  return encaminhar(requisicao, contexto);
}

export function PATCH(
  requisicao: NextRequest,
  contexto: { params: Promise<{ caminho: string[] }> },
) {
  return encaminhar(requisicao, contexto);
}

export function PUT(
  requisicao: NextRequest,
  contexto: { params: Promise<{ caminho: string[] }> },
) {
  return encaminhar(requisicao, contexto);
}

export function DELETE(
  requisicao: NextRequest,
  contexto: { params: Promise<{ caminho: string[] }> },
) {
  return encaminhar(requisicao, contexto);
}
