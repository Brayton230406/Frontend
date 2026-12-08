// Genera docs/RDA3-MICHOKS.pdf a partir de docs/informe/RDA3-MICHOKS.html (capturas locales incluidas).
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(resolve('docs/informe/RDA3-MICHOKS.html')).href, { waitUntil: 'load' });
const broken = await page.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')));
if (broken.length) { console.error('Imágenes faltantes:', broken); process.exit(1); }
await page.pdf({ path: 'docs/RDA3-MICHOKS.pdf', format: 'A4', printBackground: true, displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="font:8px Arial;width:100%;text-align:center;color:#777">MICHOKS · RDA 3 · <span class="pageNumber"></span>/<span class="totalPages"></span></div>',
  margin: { top: '14mm', bottom: '16mm', left: '12mm', right: '12mm' } });
await browser.close();
console.log('docs/RDA3-MICHOKS.pdf generado');
