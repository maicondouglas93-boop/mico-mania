import { NextRequest, NextResponse } from 'next/server';
import { SITE_INDISPONIVEL } from './configuracoes/modoSite';

export function proxy(request: NextRequest) {
  if (!SITE_INDISPONIVEL) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;

  if (
    pathname === '/404' ||
    pathname.startsWith('/_next/') ||
    pathname === '/favicon.ico' ||
    pathname === '/icon.svg' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/sw.js' ||
    pathname === '/robots.txt' ||
    pathname.startsWith('/icones/')
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json(
      { erro: 'Recurso indisponível.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const resposta = NextResponse.redirect(new URL('/404', request.url), 307);
  resposta.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  return resposta;
}

export const config = {
  matcher: ['/:path*'],
};
