// Recorridos RDA 3: seguridad de rutas, vista del cliente, CRUD de productos, baja de lote vencido, Kardex,
// cajas compuestas, checkout idempotente y accesibilidad (axe). Los tiempos se guardan como evidencia de las tareas HCI.
import { test, expect } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { API, admin, client, login, loginWithForm, passAgeGate, apiToken, shot, today } from './helpers.js';

const axeSource = readFileSync(new URL('../../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const timings = {};
const stamp = Date.now().toString(36).toUpperCase();

async function axe(page) {
  await page.addScriptTag({ content: axeSource });
  const result = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations
    .map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })));
  return result.filter(v => ['serious', 'critical'].includes(v.impact));
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(() => {
  test.skip(!admin.user || !admin.password || !client.user || !client.password, 'Define QA_ADMIN_* y QA_CLIENT_* para un ambiente de pruebas.');
});

test.afterAll(() => {
  if (!Object.keys(timings).length) return;
  mkdirSync('test-results', { recursive: true });
  writeFileSync('test-results/hci-timings.json', JSON.stringify({ fecha: new Date().toISOString(), ...timings }, null, 2));
});

test('rutas protegidas: visitante va a ingresar y cliente no entra al panel', async ({ page }) => {
  await passAgeGate(page);
  await page.goto('/admin/productos');
  await expect(page).toHaveURL(/\/ingresar\?volver=/);
  await loginWithForm(page, client);
  await page.goto('/admin/kardex');
  await expect(page.getByRole('heading', { name: 'No tienes permiso para esta sección' })).toBeVisible();
});

test('API pública y tarjeta del cliente sin costos, proveedores ni componentes', async ({ page, request }) => {
  const r = await request.get(API + '/productos?q=RDA3-ZH&limit=20');
  const rows = (await r.json()).data;
  const allowed = ['id', 'name', 'price', 'category', 'size', 'packUnits', 'description', 'image', 'occasions', 'stock'];
  for (const row of rows) expect(Object.keys(row).sort()).toEqual([...allowed].sort());
  const kit = rows.find(p => p.name.includes('se arma al vender'));
  expect(kit?.stock).toBe(1); // 12 Coco, 8 Pink, 5 Maracuyá → limita Maracuyá: floor(5/4)=1
  await passAgeGate(page);
  await page.goto('/?q=Caja%20surtida');
  await expect(page.getByRole('heading', { name: /Caja surtida Zhumir x12/ }).first()).toBeVisible();
  const body = await page.locator('main').innerText();
  expect(body).not.toMatch(/costo|proveedor|componente/i);
  await shot(page, '01-catalogo-cliente');
});

test('Tarea 1: registrar un producto con presentación y proveedor real @hci', async ({ page }) => {
  await login(page, admin);
  const start = Date.now();
  await page.goto('/admin/productos/nuevo');
  await page.getByLabel('Nombre comercial').fill(`Ron prueba RDA3 ${stamp}`);
  await expect(page.getByLabel('SKU (automático)')).toHaveValue(/^MCH-\d{4}$/);
  await page.getByRole('combobox', { name: 'Marca' }).fill('Zhumir');
  await page.getByRole('option', { name: 'Zhumir', exact: true }).click();
  await page.getByRole('combobox', { name: 'Presentación' }).fill('700');
  await page.getByRole('option', { name: /Botella 700 ml/ }).first().click();
  await page.getByLabel('Precio de venta (USD)').fill('12.50');
  await page.getByRole('checkbox', { name: /^Zhumir/ }).check();
  await page.getByRole('button', { name: '+ Agregar proveedor' }).click();
  await page.getByRole('combobox', { name: 'Proveedor' }).fill('Zhumir (prueba)');
  await page.getByRole('option', { name: /Destilería Zhumir/ }).click();
  await page.getByLabel('¿Cómo te lo vende?').selectOption({ label: 'Six pack (6 u.)' });
  await page.getByLabel('Precio del empaque (USD)').fill('42.60');
  await expect(page.getByText(/= \$7,10 por botella/)).toBeVisible();
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  await expect(page.getByText(/Producto creado con el SKU MCH-\d{4}/)).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/productos\/\d+$/);
  timings.registrar_producto_ms = Date.now() - start;
  await expect(page.getByText(/No tiene unidades disponibles/)).toBeVisible(); // diagnóstico: se ve pero sin stock
  await shot(page, '02-producto-guardado-diagnostico');
});

test('errores junto al campo y datos conservados al fallar', async ({ page }) => {
  await login(page, admin);
  await page.goto('/admin/productos/nuevo');
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  await expect(page.locator('#nombre-error')).toBeVisible();
  await expect(page.locator('#nombre')).toBeFocused();
  await page.getByLabel('Nombre comercial').fill('Duplicado de prueba');
  await page.getByRole('combobox', { name: 'Marca' }).fill('Coca');
  await page.getByRole('option', { name: 'Coca-Cola' }).click();
  await page.getByRole('combobox', { name: 'Presentación' }).fill('500');
  await page.getByRole('option', { name: /Botella 500 ml/ }).first().click();
  await page.getByLabel('Precio de venta (USD)').fill('1.999');
  await page.getByRole('button', { name: '+ Agregar proveedor' }).click();
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  await expect(page.locator('#precio-error')).toBeVisible();
  await expect(page.locator('#emp-0-error')).toBeVisible(); // falta indicar cómo lo vende el proveedor
  await expect(page.getByLabel('Nombre comercial')).toHaveValue('Duplicado de prueba');
  await shot(page, '03-error-por-campo');
});

test('Tarea 2: dar de baja un lote vencido desde Inventario @hci', async ({ page, request }) => {
  // Preparación por API: lote vencido ficticio (ingresó hace 40 días, venció ayer) para que la prueba sea repetible.
  const token = await apiToken(request, admin);
  const headers = { Authorization: 'Bearer ' + token };
  const products = (await (await request.get(API + '/admin/productos?q=RDA3-COCA-500', { headers })).json()).data;
  const coca = products[0];
  const reasons = (await (await request.get(API + '/admin/opciones/motivos', { headers })).json()).data;
  const locations = (await (await request.get(API + '/admin/opciones/ubicaciones', { headers })).json()).data;
  const lot = `VENC-${stamp}`;
  const setup = await request.post(API + '/admin/inventario/ajustes', { headers, data: {
    id_producto: coca.id_producto, id_ubicacion: locations.find(l => l.label.includes('PERCHA-A1')).value, id_motivo_ajuste: reasons.find(r => r.codigo === 'SOBRANTE').value,
    cantidad: '4', fecha_efectiva: today(-40), observacion: 'Preparación de prueba E2E', lote: { codigo_lote: lot, fecha_ingreso: today(-40), fecha_caducidad: today(-1) } } });
  expect(setup.status(), await setup.text()).toBe(201);

  await login(page, admin);
  const start = Date.now();
  await page.goto('/admin/inventario');
  await page.getByRole('combobox', { name: 'Producto' }).fill('RDA3-COCA');
  await page.getByRole('option', { name: /Coca-Cola Original 500 ml/ }).click();
  const row = page.getByRole('row', { name: new RegExp(lot) });
  await expect(row.getByText('Vencido')).toBeVisible();
  await shot(page, '04-inventario-lotes-fefo');
  await row.getByRole('button', { name: /Dar de baja/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar ajuste de inventario' });
  await expect(dialog.getByLabel('Motivo')).toHaveValue(reasons.find(r => r.codigo === 'CADUCIDAD').value);
  await dialog.getByLabel('Observación').fill(`Baja E2E del lote ${lot}`);
  const submit = dialog.getByRole('button', { name: 'Registrar ajuste' });
  await submit.dblclick(); // doble clic: debe registrar una sola baja
  await expect(page.getByText(/Ajuste #\d+ registrado/)).toBeVisible();
  timings.baja_lote_vencido_ms = Date.now() - start;
  await shot(page, '05-ajuste-caducidad-resultado');
  const kardex = (await (await request.get(API + `/admin/kardex?producto=${coca.id_producto}&motivo=CADUCIDAD&limit=100`, { headers })).json()).data;
  expect(kardex.filter(m => m.codigo_lote === lot)).toHaveLength(1);
});

test('Tarea 3: encontrar el movimiento en el Kardex @hci', async ({ page }) => {
  await login(page, admin);
  const start = Date.now();
  await page.goto('/admin/kardex');
  await page.getByRole('combobox', { name: 'Producto' }).fill('RDA3-COCA');
  await page.getByRole('option', { name: /Coca-Cola Original 500 ml/ }).click();
  await page.getByLabel('Motivo').selectOption('CADUCIDAD');
  const row = page.getByRole('row', { name: new RegExp(`VENC-${stamp}`) });
  await expect(row).toBeVisible();
  await expect(row).toContainText('-4');
  await expect(row).toContainText('Administrador QA');
  timings.encontrar_kardex_ms = Date.now() - start;
  await shot(page, '06-kardex-filtrado');
});

test('FEFO visible: el lote con caducidad más próxima sale primero', async ({ page }) => {
  await login(page, admin);
  await page.goto('/admin/inventario');
  await page.getByRole('combobox', { name: 'Producto' }).fill('RDA3-COCA');
  await page.getByRole('option', { name: /Coca-Cola Original 500 ml/ }).click();
  await expect(page.getByRole('row', { name: /CC-2612-B/ })).toContainText('Sale primero');
  await page.getByRole('combobox', { name: 'Producto' }).fill('RDA3-JW');
  await page.getByRole('option', { name: /Johnnie Walker Black/ }).click();
  await expect(page.getByRole('row', { name: /JW-2510/ })).toContainText('Sale primero');
  await expect(page.getByText(/Primero en entrar/)).toBeVisible();
});

test('checkout idempotente: doble clic registra un solo pedido y reserva por lote', async ({ page, request }) => {
  await login(page, client);
  await page.goto('/?q=Corona');
  await page.getByRole('button', { name: /Agregar al carrito.*Cerveza Corona six pack/ }).click();
  await page.goto('/checkout');
  await page.getByLabel('Sucursal de retiro').selectOption({ index: 1 });
  await page.getByLabel('Nombre o razón social').fill('Cliente QA');
  await page.getByLabel('Cédula o RUC').fill('1710034065');
  await page.getByLabel('Dirección fiscal').fill('Quito, prueba');
  const before = (await (await request.get(API + '/pedidos/mis-pedidos', { headers: { Authorization: 'Bearer ' + await apiToken(request, client) } })).json()).data.length;
  await page.getByRole('button', { name: 'Registrar pedido' }).dblclick();
  await expect(page).toHaveURL(/\/cuenta\/pedidos\/\d+/);
  const after = (await (await request.get(API + '/pedidos/mis-pedidos', { headers: { Authorization: 'Bearer ' + await apiToken(request, client) } })).json()).data.length;
  expect(after - before).toBe(1);
  await shot(page, '07-pedido-cliente');
});

test('accesibilidad WCAG A/AA sin fallas graves en pantallas clave', async ({ page }) => {
  await passAgeGate(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Tu gusto/ })).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await login(page, admin);
  for (const path of ['/admin/productos/nuevo', '/admin/kardex', '/admin/inventario', '/admin/pedidos']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(await axe(page), path).toEqual([]);
  }
});

test('móvil: catálogo y menú del panel usables @movil', async ({ page }) => {
  await passAgeGate(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Tu gusto/ })).toBeVisible();
  await shot(page, '08-movil-catalogo');
  await login(page, admin, '/admin');
  await page.getByRole('button', { name: /Menú/ }).click();
  await expect(page.getByRole('link', { name: 'Kardex' })).toBeVisible();
  await shot(page, '09-movil-menu-admin');
});
