// Evidencia de depuración: abre las DevTools reales de Chromium sobre la app local y captura Network, Console, Elements y Application.
// Uso: con npm run dev y la API local de pruebas en marcha, node scripts/devtools-evidence.mjs
import { chromium } from '@playwright/test';
const OUT = new URL('../docs/evidencias/depuracion', import.meta.url).pathname;
const port = 9334;
const target = await chromium.launch({ args: ['--remote-debugging-port=' + port] });
const tctx = await target.newContext({ viewport: { width: 1280, height: 800 }, locale: 'es-EC' });
await tctx.addInitScript(() => { localStorage.setItem('michoks-age-confirmed', '1'); localStorage.setItem('michoks-theme', 'light'); });
const page = await tctx.newPage();
await page.goto('about:blank');
const t = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find(x => x.type === 'page');
const viewer = await chromium.launch();
const vp = await viewer.newPage({ viewport: { width: 1500, height: 860 } });
const open = async file => { await vp.goto('http://127.0.0.1:' + port + '/devtools/' + file + '?ws=127.0.0.1:' + port + '/devtools/page/' + t.id); await vp.waitForTimeout(2500); };
const tab = async name => { await vp.getByRole('tab', { name, exact: true }).first().click(); await vp.waitForTimeout(800); };
const shot = async name => { await vp.screenshot({ path: OUT + '/' + name + '.png' }); console.log('captura', name); };
const consoleRun = async code => {
  const prompt = vp.locator('.console-prompt-editor-container .cm-content').first();
  await prompt.click(); await vp.keyboard.type(code); await vp.keyboard.press('Enter'); await vp.waitForTimeout(1500);
};


const computed = async () => {
  await vp.getByRole('tab', { name: 'Computed', exact: true }).first().click(); await vp.waitForTimeout(600);
  const f = vp.getByRole('searchbox').last(); if (await f.count()) { await f.fill('color').catch(() => {}); await vp.waitForTimeout(800); }
  await vp.locator('.computed-style-property').filter({ hasText: /^color/ }).first().click().catch(() => {});
  await vp.waitForTimeout(800);
};

// 1. Network: catálogo filtrado, petición pública con X-Correlation-ID.
await open('devtools_app.html');
await tab('Network');
await page.goto('http://localhost:5173/?q=whisky'); await page.waitForTimeout(3000);
await vp.getByText('Fetch/XHR', { exact: true }).first().click().catch(() => {});
await vp.waitForTimeout(800);
await shot('01-network-lista');
await vp.getByText(/^productos\?/).first().click(); await vp.waitForTimeout(1200);
await shot('02-network-cabeceras');

// 2. Console: reproducir un 422 y leer el requestId.
await tab('Console');
await consoleRun("await fetch('/api/v1/productos?limit=-1').then(async r => ({ status: r.status, correlacion: r.headers.get('X-Correlation-ID'), cuerpo: await r.json() }))");
await vp.locator('.console-view-object-properties-section, .console-object').last().click().catch(() => {});
await vp.waitForTimeout(600);
await vp.getByText('cuerpo', { exact: true }).last().click().catch(() => {});
await vp.waitForTimeout(600);
await vp.getByText('error', { exact: true }).last().click().catch(() => {});
await vp.waitForTimeout(800);
await shot('03-console-422');

// 3. Elements: el título del hero que Bootstrap volvió oscuro (antes) y la corrección (después).
await page.goto('http://localhost:5173/'); await page.waitForTimeout(2500);
await open('inspector.html');
await tab('Console');
await consoleRun("document.documentElement.style.setProperty('--bs-heading-color', '#171b17'); inspect(document.querySelector('.hero h1'))");
await vp.waitForTimeout(1500);
await computed();
await shot('04-elements-antes');
await tab('Console');
await consoleRun("document.documentElement.style.removeProperty('--bs-heading-color'); inspect(document.querySelector('.hero h1'))");
await vp.waitForTimeout(1500);
await computed();
await shot('05-elements-despues');

// 4. Application: preferencias en localStorage (el token vive en sessionStorage y no se muestra).
await open('devtools_app.html');
await tab('Application');
await vp.getByText('Local storage', { exact: true }).first().click();
await vp.keyboard.press('ArrowRight'); await vp.waitForTimeout(500);
await vp.keyboard.press('ArrowDown'); await vp.keyboard.press('Enter');
await vp.waitForTimeout(1200);
await shot('06-application-localstorage');

await viewer.close(); await target.close();
