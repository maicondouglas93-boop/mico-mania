const CACHE_ESTATICO = 'mico-mania-static-v1';
const CACHE_PAGINAS = 'mico-mania-pages-v1';
const CACHES_ATIVOS = [CACHE_ESTATICO, CACHE_PAGINAS];

const RECURSOS_PRE_CACHE = [
  '/offline',
  '/manifest.webmanifest',
  '/icones/icon-192x192.png',
  '/icones/icon-512x512.png',
];

const FALLBACK_OFFLINE_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="theme-color" content="#090F1F" />
  <title>Mico Mania — Sem conexão</title>
  <style>
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; background:#090F1F; color:#fff; font-family:system-ui,sans-serif; padding:24px; text-align:center; }
    .card { max-width:380px; background:#162229; border:1px solid #34414D; border-radius:20px; padding:28px; }
    h1 { font-size:20px; margin:0 0 10px; color:#D5F108; }
    p { font-size:14px; line-height:1.5; color:#A2B6AC; margin:0 0 20px; }
    button { background:#01DA7F; color:#090F1F; border:0; border-radius:12px; padding:12px 20px; font-weight:800; cursor:pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Sem conexão no momento</h1>
    <p>Saldos, apostas e pagamentos Pix exigem conexão ativa com o servidor. Restabeleça a internet e tente novamente.</p>
    <button onclick="window.location.reload()">Tentar reconectar</button>
  </div>
</body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_ESTATICO);
      await Promise.allSettled(
        RECURSOS_PRE_CACHE.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const chaves = await caches.keys();
      await Promise.all(
        chaves
          .filter((chave) => !CACHES_ATIVOS.includes(chave))
          .map((chave) => caches.delete(chave)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.tipo === 'PULAR_ESPERA') {
    void self.skipWaiting();
  }
});

function ehAtivoEstaticoCacheavel(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/icones/') ||
    pathname.startsWith('/imagens/') ||
    pathname.startsWith('/audio/efeitos/') ||
    pathname === '/icon.svg' ||
    pathname === '/manifest.webmanifest'
  );
}

self.addEventListener('fetch', (event) => {
  const requisicao = event.request;

  // 1. Apenas GET
  if (requisicao.method !== 'GET') return;

  const url = new URL(requisicao.url);

  // 2. Apenas mesma origem
  if (url.origin !== self.location.origin) return;

  // 3. Nunca interceptar nem cachear endpoints de API (saldos, apostas, Pix, auth)
  if (url.pathname.startsWith('/api/')) return;

  // 4. Nunca interceptar Range requests nem trilhas musicais longas
  if (
    requisicao.headers.has('range') ||
    url.pathname.startsWith('/audio/musicas/')
  ) {
    return;
  }

  // Navegações: Network-First com fallback para /offline
  if (requisicao.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(requisicao);
        } catch {
          const cache = await caches.open(CACHE_ESTATICO);
          const paginaOffline = await cache.match('/offline');
          if (paginaOffline) {
            return paginaOffline;
          }
          return new Response(FALLBACK_OFFLINE_HTML, {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
      })(),
    );
    return;
  }

  // Ativos estáticos seguros: Cache-First com armazenamento sob demanda
  if (ehAtivoEstaticoCacheavel(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_ESTATICO);
        const emCache = await cache.match(requisicao);
        if (emCache) return emCache;

        try {
          const resposta = await fetch(requisicao);
          if (resposta && resposta.ok && resposta.status === 200) {
            void cache.put(requisicao, resposta.clone());
          }
          return resposta;
        } catch {
          return new Response('', { status: 504, statusText: 'Offline' });
        }
      })(),
    );
    return;
  }

  // Demais GETs da mesma origem: Network-First sem cachear dados dinâmicos
  event.respondWith(fetch(requisicao));
});
