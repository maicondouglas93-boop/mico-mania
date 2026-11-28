import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const URL_BASE = (process.env.E2E_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
);
const CHROME_PATH =
  process.env.CHROME_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DIR_SHOTS =
  process.env.E2E_SHOTS_DIR ||
  path.resolve(process.cwd(), 'testes', 'evidencias');

fs.mkdirSync(DIR_SHOTS, { recursive: true });

const pageErrors = [];
const falhasHttp = [];

const navegador = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
});

try {
  const contexto = await navegador.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const pagina = await contexto.newPage();

  pagina.on('pageerror', (err) => {
    pageErrors.push(`pageerror: ${err.message}`);
  });
  pagina.on('console', (msg) => {
    if (msg.type() === 'error') {
      const texto = msg.text();
      // Visitante sem cookie recebe 401 esperado ao tentar restaurar sessão silenciosamente.
      if (!texto.includes('status of 401')) {
        pageErrors.push(`console.error: ${texto}`);
      }
    }
  });
  pagina.on('response', (resp) => {
    const status = resp.status();
    const url = resp.url();
    if (status === 404 || status >= 500) {
      falhasHttp.push(`${status} ${url}`);
    }
  });

  console.log('1. Lobby visitante + filtros de categoria...');
  await pagina.goto(`${URL_BASE}/`, { waitUntil: 'networkidle' });
  await pagina.waitForSelector('article');
  assert.equal(await pagina.locator('article').count(), 6);

  await pagina.getByRole('tab', { name: /Slots/i }).click();
  assert.equal(await pagina.locator('article').count(), 2);

  await pagina.getByRole('tab', { name: /Crash & Minas/i }).click();
  assert.equal(await pagina.locator('article').count(), 2);

  await pagina.getByRole('tab', { name: /Mesa/i }).click();
  assert.equal(await pagina.locator('article').count(), 2);

  await pagina.getByRole('tab', { name: /Todos/i }).click();
  assert.equal(await pagina.locator('article').count(), 6);

  console.log('2. Login real + toggle de senha + persistência pós-F5...');
  await pagina.goto(`${URL_BASE}/entrar`, { waitUntil: 'networkidle' });
  const campoSenha = pagina.locator('#senha');
  assert.equal(await campoSenha.getAttribute('type'), 'password');
  await pagina.getByRole('button', { name: 'Mostrar senha' }).click();
  assert.equal(await campoSenha.getAttribute('type'), 'text');

  await pagina.fill('#email', 'jogador@micomania.local');
  await pagina.fill('#senha', 'Jogador@123');
  await Promise.all([
    pagina.waitForResponse(
      (r) =>
        r.url().includes('/api/autenticacao/entrar') &&
        r.request().method() === 'POST',
    ),
    pagina.locator('form button[type="submit"]').click(),
  ]);
  await pagina.waitForURL(`${URL_BASE}/`);
  await pagina.waitForSelector('a[href="/carteira"]:has-text("Saldo")');

  await pagina.reload({ waitUntil: 'networkidle' });
  await pagina.waitForSelector('a[href="/carteira"]:has-text("Saldo")');

  console.log('3. Tigre da Sorte 3x3: modal + giro real contra backend...');
  await pagina.goto(`${URL_BASE}/jogos/tigre-da-sorte`, {
    waitUntil: 'networkidle',
  });
  await pagina.getByRole('button', { name: /Regras e Linhas/i }).click();
  await pagina.waitForSelector('[role="dialog"]');
  await pagina.keyboard.press('Escape');
  await pagina.waitForSelector('[role="dialog"]', { state: 'detached' });

  await pagina.getByRole('button', { name: /Turbo OFF/i }).click();
  await pagina.getByRole('button', { name: 'Mín', exact: true }).click();

  const [respTigre] = await Promise.all([
    pagina.waitForResponse(
      (r) =>
        r.url().includes('/api/jogos/tigre-da-sorte/girar') &&
        r.request().method() === 'POST',
    ),
    pagina.locator('form button[type="submit"]').click(),
  ]);
  assert.equal(respTigre.status(), 201);

  await pagina
    .locator('[aria-live="polite"]')
    .getByText(/linha\(s\) premiada|Nenhuma linha fechada/i)
    .waitFor({ timeout: 5000 });
  await pagina.waitForTimeout(300);
  await pagina.screenshot({
    path: path.join(DIR_SHOTS, 'e2e-tigre-pos-giro.png'),
  });

  console.log('4. Dado Justo: aposta real contra backend...');
  await pagina.goto(`${URL_BASE}/jogos/dado-justo`, {
    waitUntil: 'networkidle',
  });
  await pagina.getByRole('button', { name: /Acima ou igual/i }).click();
  await pagina.getByRole('button', { name: 'Mín', exact: true }).click();

  const [respDado] = await Promise.all([
    pagina.waitForResponse(
      (r) =>
        r.url().includes('/api/jogos/dado-justo/apostar') &&
        r.request().method() === 'POST',
    ),
    pagina.locator('form button[type="submit"]').click(),
  ]);
  assert.equal(respDado.status(), 201);
  await pagina
    .locator('[aria-live="polite"]')
    .getByText(/Vitória!|Aposta não premiada/i)
    .waitFor({ timeout: 5000 });

  console.log('4b. Campo Minado 5x5: partida real contra backend...');
  await pagina.goto(`${URL_BASE}/jogos/campo-minado`, {
    waitUntil: 'networkidle',
  });
  await pagina.getByRole('button', { name: /Regras e Multiplicadores/i }).click();
  await pagina.waitForSelector('[role="dialog"]');
  await pagina.keyboard.press('Escape');
  await pagina.waitForSelector('[role="dialog"]', { state: 'detached' });

  // Se não houver partida ativa prévia, inicia uma nova com 1 mina e aposta mínima
  const btnIniciar = pagina.locator('form button[type="submit"]');
  if (await btnIniciar.count()) {
    await pagina.getByRole('button', { name: '1', exact: true }).click();
    await pagina.getByRole('button', { name: 'Mín', exact: true }).click();
    const [respIniciar] = await Promise.all([
      pagina.waitForResponse(
        (r) =>
          r.url().includes('/api/jogos/campo-minado/iniciar') &&
          r.request().method() === 'POST',
      ),
      btnIniciar.click(),
    ]);
    assert.equal(respIniciar.status(), 201);
  }

  // Revela a casa 1; se sobreviver, realiza cashout
  const [respRevelar] = await Promise.all([
    pagina.waitForResponse(
      (r) =>
        r.url().includes('/api/jogos/campo-minado/revelar') &&
        r.request().method() === 'POST',
    ),
    pagina.getByRole('button', { name: 'Casa 1', exact: true }).click(),
  ]);
  assert.equal(respRevelar.status(), 200);
  const dadosRevelar = await respRevelar.json();

  if (dadosRevelar.partida?.status === 'EM_ANDAMENTO') {
    const [respSacar] = await Promise.all([
      pagina.waitForResponse(
        (r) =>
          r.url().includes('/api/jogos/campo-minado/sacar') &&
          r.request().method() === 'POST',
      ),
      pagina.getByRole('button', { name: /^Sacar /i }).click(),
    ]);
    assert.equal(respSacar.status(), 200);
  }

  await pagina
    .locator('[aria-live="polite"]')
    .getByText(/Cashout realizado!|Tabuleiro completo!|Você atingiu uma mina!/i)
    .waitFor({ timeout: 5000 });
  await pagina.waitForTimeout(250);
  await pagina.screenshot({
    path: path.join(DIR_SHOTS, 'e2e-campo-minado.png'),
  });

  console.log('4c. Crash Foguete: voo real contra backend...');
  await pagina.goto(`${URL_BASE}/jogos/crash`, {
    waitUntil: 'networkidle',
  });
  await pagina.getByRole('button', { name: /Regras do Jogo/i }).click();
  await pagina.waitForSelector('[role="dialog"]');
  await pagina.keyboard.press('Escape');
  await pagina.waitForSelector('[role="dialog"]', { state: 'detached' });

  const btnLancarCrash = pagina.locator('form button[type="submit"]');
  if (await btnLancarCrash.count()) {
    await pagina.getByRole('button', { name: '1,5×', exact: true }).click();
    await pagina.getByRole('button', { name: 'Mín', exact: true }).click();
    const [respIniciarCrash] = await Promise.all([
      pagina.waitForResponse(
        (r) =>
          r.url().includes('/api/jogos/crash/iniciar') &&
          r.request().method() === 'POST',
      ),
      btnLancarCrash.click(),
    ]);
    assert.equal(respIniciarCrash.status(), 201);
  }

  await pagina
    .locator('[aria-live="polite"]')
    .getByText(/Cashout em|Foguete explodiu em/i)
    .waitFor({ timeout: 15000 });
  await pagina.waitForTimeout(250);
  await pagina.screenshot({
    path: path.join(DIR_SHOTS, 'e2e-crash.png'),
  });

  console.log('5. Carteira BRL logada...');
  await pagina.goto(`${URL_BASE}/carteira`, { waitUntil: 'networkidle' });
  await pagina.waitForSelector('h1:has-text("Carteira BRL")');
  const linhasExtrato = await pagina.locator('table tbody tr').count();
  assert.ok(linhasExtrato >= 2, 'esperava lançamentos no extrato da carteira');

  console.log('6. Matriz de responsividade logada...');
  const rotasMatriz = [
    '/',
    '/jogos/tigre-da-sorte',
    '/jogos/crash',
    '/jogos/campo-minado',
    '/jogos/caca-niquel',
    '/jogos/roleta',
    '/jogos/dado-justo',
    '/carteira',
  ];
  const viewports = [
    { nome: 'mobile-360', width: 360, height: 800 },
    { nome: 'mobile-390', width: 390, height: 844 },
    { nome: 'tablet-768', width: 768, height: 1024 },
    { nome: 'desktop-1024', width: 1024, height: 900 },
    { nome: 'desktop-1440', width: 1440, height: 900 },
  ];

  for (const vp of viewports) {
    await pagina.setViewportSize({ width: vp.width, height: vp.height });
    for (const rota of rotasMatriz) {
      await pagina.goto(`${URL_BASE}${rota}`, { waitUntil: 'networkidle' });
      const medidas = await pagina.evaluate(() => {
        const nav = document.querySelector('header nav');
        const right = document.querySelector('header > div > div:last-child');
        const rNav = nav ? nav.getBoundingClientRect() : null;
        const rRight = right ? right.getBoundingClientRect() : null;
        return {
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          navVisivel: Boolean(rNav && rNav.width > 0),
          folgaHeader:
            rNav && rRight && rNav.width > 0
              ? Math.round(rRight.left - rNav.right)
              : null,
        };
      });
      assert.ok(
        medidas.scrollWidth <= medidas.innerWidth,
        `Overflow horizontal em ${rota} (${vp.nome}): scrollWidth=${medidas.scrollWidth} > innerWidth=${medidas.innerWidth}`,
      );
      if (medidas.navVisivel && medidas.folgaHeader !== null) {
        assert.ok(
          medidas.folgaHeader >= 4,
          `Colisão no header em ${rota} (${vp.nome}): folga=${medidas.folgaHeader}`,
        );
      }
      if (vp.nome === 'desktop-1440' && rota !== '/carteira') {
        const textoPagina = await pagina.evaluate(
          () => document.body.innerText,
        );
        assert.ok(
          !/\bRTP\b|probabilidade/i.test(textoPagina),
          `Texto residual de RTP/probabilidade detectado em ${rota}`,
        );
      }
    }
  }

  // Capturas mobile logada + drawer + verificação acima da dobra nos jogos
  await pagina.setViewportSize({ width: 390, height: 844 });

  await pagina.goto(`${URL_BASE}/jogos/campo-minado`, {
    waitUntil: 'networkidle',
  });
  const dobraCampoMinado = await pagina.evaluate(() => {
    const grid = document.querySelector('[role="grid"]')?.getBoundingClientRect();
    const btn = document.querySelector('form button[type="submit"]')?.getBoundingClientRect();
    return {
      gridBottom: grid ? Math.round(grid.bottom) : 9999,
      btnBottom: btn ? Math.round(btn.bottom) : 9999,
    };
  });
  assert.ok(
    dobraCampoMinado.gridBottom <= 844 && dobraCampoMinado.btnBottom <= 844,
    `Campo Minado fora da primeira tela mobile: gridBottom=${dobraCampoMinado.gridBottom}, btnBottom=${dobraCampoMinado.btnBottom}`,
  );
  await pagina.screenshot({
    path: path.join(DIR_SHOTS, 'e2e-mobile-campo-minado.png'),
  });

  await pagina.goto(`${URL_BASE}/jogos/crash`, { waitUntil: 'networkidle' });
  const dobraCrash = await pagina.evaluate(() => {
    const svg = document
      .querySelector('svg[aria-label="Gráfico multiplicador Crash Foguete"]')
      ?.getBoundingClientRect();
    const btn = document.querySelector('form button[type="submit"]')?.getBoundingClientRect();
    return {
      svgBottom: svg ? Math.round(svg.bottom) : 9999,
      btnBottom: btn ? Math.round(btn.bottom) : 9999,
    };
  });
  assert.ok(
    dobraCrash.svgBottom <= 844 && dobraCrash.btnBottom <= 844,
    `Crash fora da primeira tela mobile: svgBottom=${dobraCrash.svgBottom}, btnBottom=${dobraCrash.btnBottom}`,
  );
  await pagina.screenshot({
    path: path.join(DIR_SHOTS, 'e2e-mobile-crash.png'),
  });

  await pagina.goto(`${URL_BASE}/`, { waitUntil: 'networkidle' });
  await pagina.screenshot({
    path: path.join(DIR_SHOTS, 'e2e-mobile-logado.png'),
  });
  await pagina.getByRole('button', { name: 'Abrir menu' }).click();
  await pagina.waitForSelector('#menu-mobile-jogador');
  await pagina.waitForTimeout(300);
  await pagina.screenshot({
    path: path.join(DIR_SHOTS, 'e2e-mobile-drawer.png'),
  });
  await pagina.keyboard.press('Escape');
  await pagina.waitForSelector('#menu-mobile-jogador', { state: 'detached' });

  console.log('7. Logout real via UI...');
  await pagina.setViewportSize({ width: 1440, height: 900 });
  await Promise.all([
    pagina.waitForResponse(
      (r) =>
        r.url().includes('/api/autenticacao/sair') &&
        r.request().method() === 'POST',
    ),
    pagina.getByRole('button', { name: 'Sair da conta' }).click(),
  ]);
  await pagina.reload({ waitUntil: 'networkidle' });
  await pagina.waitForSelector('a[href="/entrar"]:has-text("Entrar")');

  assert.deepEqual(pageErrors, [], `Erros no console: ${pageErrors.join(' | ')}`);
  assert.deepEqual(falhasHttp, [], `Respostas 404/5xx: ${falhasHttp.join(' | ')}`);
  console.log('SUCESSO E2E COMPLETO: zero erros, zero 404, zero overflow!');
} finally {
  await navegador.close();
}
