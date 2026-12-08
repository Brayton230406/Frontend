// Mide cuánto tarda en verse el primer producto del catálogo en dos URL publicadas (solo lectura).
// Uso: node scripts/perf-compare.mjs <url-antes> <url-despues> [repeticiones]
import { chromium } from '@playwright/test';
import { writeFile, mkdir } from 'node:fs/promises';

const [before, after, runs = '4'] = process.argv.slice(2);
if (!before || !after) { console.error('Uso: node scripts/perf-compare.mjs <antes> <despues> [n]'); process.exit(1); }

async function measure(browser, url) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  await context.addInitScript(() => localStorage.setItem('michoks-age-confirmed', '1'));
  const page = await context.newPage();
  const start = Date.now();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const dom = Date.now() - start;
  await page.locator('.product-card').first().waitFor({ state: 'visible', timeout: 60000 });
  const firstProduct = Date.now() - start;
  const stats = await page.evaluate(() => {
    const res = performance.getEntriesByType('resource');
    const js = res.filter(r => r.initiatorType === 'script' || r.name.endsWith('.js'));
    const nav = performance.getEntriesByType('navigation')[0];
    return {
      requests: res.length + 1,
      jsKB: Math.round(js.reduce((s, r) => s + (r.encodedBodySize || 0), 0) / 1024),
      totalKB: Math.round((res.reduce((s, r) => s + (r.encodedBodySize || 0), 0) + (nav?.encodedBodySize || 0)) / 1024),
      apiMs: Math.round(Math.max(0, ...res.filter(r => r.name.includes('/api/v1/')).map(r => r.duration))),
    };
  });
  await context.close();
  return { dom, firstProduct, ...stats };
}

const browser = await chromium.launch();
const result = { fecha: new Date().toISOString(), criterio_ms: 3000, sitios: {} };
for (const [name, url] of [['antes', before], ['despues', after]]) {
  const samples = [];
  for (let i = 0; i < Number(runs); i++) samples.push(await measure(browser, url));
  const warm = samples.slice(1).map(s => s.firstProduct).sort((a, b) => a - b);
  result.sitios[name] = { url, muestras: samples, primera_carga_ms: samples[0].firstProduct, mediana_caliente_ms: warm[Math.floor(warm.length / 2)] };
}
await browser.close();
await mkdir('test-results', { recursive: true });
await writeFile('test-results/perf-compare.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
