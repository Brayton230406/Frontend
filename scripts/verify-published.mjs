// Verificación de SOLO LECTURA del despliegue publicado: no inicia sesión ni crea pedidos, ajustes o facturas.
// Uso: node scripts/verify-published.mjs [url-frontend] [url-api]
import { chromium } from '@playwright/test';
import { writeFile, mkdir } from 'node:fs/promises';

const WEB = (process.argv[2] || 'https://michoks-frontend.onrender.com').replace(/\/$/, '');
const API = (process.argv[3] || 'https://michoks-web.onrender.com/api/v1').replace(/\/$/, '');
const checks = [];
const check = (name, expected, actual, ok) => { checks.push({ name, expected, actual, ok }); console.log(`${ok ? 'OK  ' : 'FAIL'} ${name} → ${actual}`); };
const SENSITIVE = ['costo', 'costo_unitario', 'proveedor', 'proveedores', 'componentes', 'id_proveedor', 'password', 'hash'];

// API pública
const t0 = Date.now();
const health = await fetch(API + '/salud');
check('API /salud', '200', `${health.status} en ${Date.now() - t0} ms`, health.status === 200);
const list = await fetch(API + '/productos?limit=50', { headers: { Origin: WEB } });
check('CORS para el frontend publicado', WEB, list.headers.get('access-control-allow-origin'), list.headers.get('access-control-allow-origin') === WEB);
const evil = await fetch(API + '/productos?limit=1', { headers: { Origin: 'https://sitio-ajeno.example' } });
check('CORS rechaza un origen ajeno', 'sin cabecera', String(evil.headers.get('access-control-allow-origin')), !evil.headers.get('access-control-allow-origin'));
const products = (await list.json()).data || [];
const leaked = products.flatMap(p => Object.keys(p).filter(k => SENSITIVE.includes(k)));
check('API pública sin costos, proveedores ni componentes', 'ningún campo sensible', leaked.length ? [...new Set(leaked)].join(',') : `0 campos en ${products.length} productos`, !leaked.length && products.length > 0);
for (const path of ['/admin/resumen', '/admin/kardex', '/admin/opciones/productos', '/pedidos']) {
  const r = await fetch(API + path);
  check(`GET ${path} sin token`, '401', String(r.status), r.status === 401);
}
const forged = await fetch(API + '/admin/resumen', { headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.e30.firma-falsa' } });
check('Token falsificado', '401', String(forged.status), forged.status === 401);

// Navegador
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 820 } });
await page.addInitScript(() => localStorage.setItem('michoks-age-confirmed', '1'));
const errors = [];
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
let start = Date.now();
await page.goto(WEB + '/');
await page.locator('.product-card').first().waitFor({ timeout: 30000 });
const firstProduct = Date.now() - start;
const cards = await page.locator('.product-card').count();
check('Catálogo publicado muestra productos', '≥1 producto en < 3000 ms', `${cards} productos en ${firstProduct} ms`, cards > 0 && firstProduct < 3000);
const cardText = (await page.locator('.product-card').first().innerText()).toLowerCase();
check('Tarjeta sin costo ni proveedor', 'sin “costo”/“proveedor”', /costo|proveedor/.test(cardText) ? 'aparece' : 'no aparece', !/costo|proveedor/.test(cardText));
await mkdir('docs/evidencias', { recursive: true });
await page.screenshot({ path: 'docs/evidencias/10-publicado-catalogo.png' });
await page.locator('.product-card a').first().click();
await page.waitForURL(/\/producto\//);
await page.locator('h1').first().waitFor();
check('Ficha de producto por navegación SPA', 'ruta /producto/:id', new URL(page.url()).pathname, /\/producto\//.test(page.url()));
start = Date.now();
await page.goto(WEB + '/admin/kardex');
await page.waitForURL(/\/ingresar/, { timeout: 15000 }).catch(() => {});
check('Ruta profunda /admin/kardex sin sesión', 'redirige a /ingresar con destino', new URL(page.url()).pathname + new URL(page.url()).search, /\/ingresar/.test(page.url()));
await page.screenshot({ path: 'docs/evidencias/11-publicado-guarda-admin.png' });
const deep = await fetch(WEB + '/admin/kardex');
check('Código HTTP de ruta profunda', '200 (regla rewrite)', String(deep.status), deep.status === 200);
check('Consola sin errores', '0', String(errors.length) + (errors.length ? ' · ' + errors[0].slice(0, 120) : ''), errors.length === 0);
await browser.close();

await mkdir('test-results', { recursive: true });
await writeFile('test-results/published-check.json', JSON.stringify({ fecha: new Date().toISOString(), WEB, API, checks }, null, 2));
const failed = checks.filter(c => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} verificaciones correctas`);
process.exitCode = failed ? 1 : 0;
