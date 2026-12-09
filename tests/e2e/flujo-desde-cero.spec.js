// Flujo completo desde una base VACÍA (sin semillas): el administrador crea los catálogos, el proveedor,
// los productos Zhumir y la caja surtida, compra por jabas y six packs, arma una caja y el cliente compra.
// Todo por la interfaz; la API solo se usa para comprobar resultados. Nunca ejecutar contra producción.
//   FLOW_BASE_URL=http://localhost:5174 FLOW_API_URL=http://127.0.0.1:5051/api/v1 \
//   FLOW_ADMIN_USER=… FLOW_ADMIN_PASSWORD=… FLOW_CLIENT_USER=… FLOW_CLIENT_EMAIL=… FLOW_CLIENT_PASSWORD=… \
//   npx playwright test flujo-desde-cero --project=escritorio
import { test, expect } from '@playwright/test';

const BASE = process.env.FLOW_BASE_URL || 'http://localhost:5174';
const API = process.env.FLOW_API_URL || 'http://127.0.0.1:5051/api/v1';
const admin = { user: process.env.FLOW_ADMIN_USER, password: process.env.FLOW_ADMIN_PASSWORD };
const client = { user: process.env.FLOW_CLIENT_USER, email: process.env.FLOW_CLIENT_EMAIL, password: process.env.FLOW_CLIENT_PASSWORD };
const shot = (page, name) => page.screenshot({ path: `docs/evidencias/flujo/${name}.png` });
const day = (offset = 0) => new Date(Date.now() + offset * 86400000 - 5 * 3600000).toISOString().slice(0, 10); // Guayaquil
/** Código de lote automático que asigna el servidor: L-AAAAMMDD-NN (consecutivo por producto y día). */
const lot = (date, n = 1) => `L-${date.replaceAll('-', '')}-${String(n).padStart(2, '0')}`;

test.use({ baseURL: BASE });
test.describe.configure({ mode: 'serial' });
test.skip(!admin.user || !client.user, 'Define FLOW_ADMIN_* y FLOW_CLIENT_* (base de pruebas vacía).');

const tokens = {};
async function token(request, who) {
  if (!tokens[who.user]) {
    const r = await request.post(API + '/auth/login', { data: { identifier: who.user, password: who.password } });
    expect(r.ok(), await r.text()).toBeTruthy();
    tokens[who.user] = (await r.json()).data.token;
  }
  return tokens[who.user];
}
async function get(request, path, who = admin) {
  const r = await request.get(API + path, { headers: { Authorization: 'Bearer ' + await token(request, who) } });
  expect(r.ok(), await r.text()).toBeTruthy();
  return r.json();
}
async function asAdmin(page, path) {
  const t = await token(page.request, admin);
  await page.addInitScript(v => { localStorage.setItem('michoks-age-confirmed', '1'); sessionStorage.setItem('michoks.session', v); }, t);
  await page.goto(path);
}
async function pick(page, label, text, option = text) {
  await page.getByRole('combobox', { name: label, exact: true }).fill(text);
  await page.getByRole('option', { name: option }).first().click();
}
/** Elige en un <select> la opción cuyo texto contiene `text` (las etiquetas agregan detalles como "· 30 días"). */
async function choose(select, text) {
  const value = await select.evaluate((el, t) => [...el.options].find(o => o.textContent.includes(t))?.value, text);
  expect(value, `opción que contenga "${text}"`).toBeTruthy();
  await select.selectOption(value);
}
// El SKU lo asigna el servidor (MCH-0001…): los productos se buscan por nombre.
const productId = async (request, name) => (await get(request, '/admin/productos?q=' + encodeURIComponent(name))).data.find(p => p.nombre === name).id_producto;

/** Alta en un catálogo de Configuración (formulario genérico con errores por campo). */
async function createConfig(page, table, values) {
  await page.goto('/admin/configuracion/' + table);
  await page.getByRole('button', { name: '+ Nuevo' }).click();
  const dialog = page.getByRole('dialog');
  for (const [column, value] of Object.entries(values)) {
    const field = dialog.locator('#cfg-' + column);
    if (await field.evaluate(el => el.tagName === 'SELECT')) await choose(field, value);
    else await field.fill(String(value));
  }
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Guardado. Los selectores ya muestran el cambio.')).toBeVisible();
  await expect(dialog).toBeHidden();
}

test('0 · la base empieza vacía: sin productos, proveedores ni catálogo público', async ({ page, request }) => {
  expect((await get(request, '/admin/productos')).meta.total).toBe(0);
  expect((await get(request, '/admin/proveedores')).data).toHaveLength(0);
  expect((await (await request.get(API + '/productos')).json()).data).toHaveLength(0);
  await asAdmin(page, '/admin/productos');
  await expect(page.getByText('Todavía no hay productos.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Crear el primer producto' })).toBeVisible();
  await shot(page, '00-panel-vacio');
});

test('1 · catálogos base: unidad, almacén, ubicación, condición de pago, categoría con FIFO, marca y presentaciones', async ({ page, request }) => {
  await asAdmin(page, '/admin/configuracion');
  await createConfig(page, 'unidad_medida', { nombre: 'Mililitro', simbolo: 'ml' });
  await createConfig(page, 'almacen', { nombre: 'Bodega central', direccion: 'Av. 10 de Agosto y Colón, Quito' });
  await createConfig(page, 'ubicacion', { id_almacen: 'Bodega central', descripcion: 'Percha de aguardientes' }); // código UB-01 automático
  await createConfig(page, 'condicion_pago', { nombre: 'Crédito 30 días', dias_credito: 30 });
  await createConfig(page, 'categoria', { nombre: 'Aguardientes', descripcion: 'Aguardientes de caña' });
  await createConfig(page, 'marca', { nombre: 'Zhumir', pais_origen: 'Ecuador' });
  await createConfig(page, 'presentacion', { nombre: 'Botella 700 ml', id_unidad_medida: 'Mililitro (ml)', cantidad: 700, unidades_pack: 1 });
  await createConfig(page, 'presentacion', { nombre: 'Caja surtida 12 × 700 ml', id_unidad_medida: 'Mililitro (ml)', cantidad: 8400, unidades_pack: 12 });
  // Política de salida de la categoría: el aguardiente no caduca → FIFO.
  await page.goto('/admin/configuracion/categoria_config');
  await page.getByRole('row', { name: /Aguardientes/ }).getByRole('button', { name: 'Editar' }).click();
  await page.getByRole('dialog').locator('#cfg-politica_salida').selectOption('FIFO');
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('row', { name: /Aguardientes/ })).toContainText('FIFO');
  await shot(page, '01-politica-categoria');
  const empaques = (await get(request, '/admin/config/empaque')).data.map(e => `${e.nombre}:${e.unidades}`);
  expect(empaques).toEqual(expect.arrayContaining(['Six pack:6', 'Jaba o caja de 12:12']));
});

test('2 · proveedor con condición de pago y contacto', async ({ page, request }) => {
  await asAdmin(page, '/admin/proveedores');
  await page.getByRole('button', { name: '+ Nuevo proveedor' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Razón social').fill('Dilcorp Distribuidora (prueba)');
  await dialog.getByLabel('RUC / identificación fiscal').fill('1790012345001');
  await choose(dialog.getByLabel('Condición de pago'), 'Crédito 30 días');
  await expect(dialog.getByText('Después de guardarlo podrás agregar sus contactos')).toBeVisible();
  await dialog.getByRole('button', { name: 'Guardar proveedor' }).click();
  await expect(page.getByText(/Proveedor Dilcorp Distribuidora \(prueba\) guardado/)).toBeVisible();
  await page.getByRole('button', { name: 'Editar Dilcorp Distribuidora (prueba)' }).click();
  await dialog.locator('#c-n').fill('Ventas Dilcorp');
  await dialog.locator('#c-t').fill('022345678');
  await dialog.getByRole('button', { name: '+ Agregar contacto' }).click();
  await expect(dialog.getByText('Ventas Dilcorp')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('row', { name: /Dilcorp Distribuidora/ })).toContainText('Crédito 30 días');
  await shot(page, '02-proveedor');
  expect((await get(request, '/admin/proveedores')).data).toHaveLength(1);
});

const flavors = [
  // Dilcorp vende cada sabor por jaba de 12 a USD 66 → 5,50 por botella.
  { nombre: 'Zhumir Coco 700 ml', precio: '8.90', empaque: 'Jaba o caja de 12', costoEmpaque: '66.00' },
  { nombre: 'Zhumir Pink 700 ml', precio: '8.90', empaque: 'Jaba o caja de 12', costoEmpaque: '66.00' },
  { nombre: 'Zhumir Maracuyá 700 ml', precio: '8.90', empaque: 'Jaba o caja de 12', costoEmpaque: '66.00' },
];

async function productBase(page, { nombre, precio, presentacion = 'Botella 700 ml' }) {
  await page.goto('/admin/productos/nuevo');
  await page.getByLabel('Nombre comercial').fill(nombre);
  await expect(page.getByLabel('SKU (automático)')).toHaveValue(/^MCH-\d{4}$/); // no se escribe: se asigna en orden
  await pick(page, 'Marca', 'Zhumir');
  await pick(page, 'Presentación', presentacion.split(' ')[0], new RegExp(presentacion.replace(/[()×]/g, '.')));
  await page.getByLabel('Precio de venta (USD)').fill(precio);
  await page.getByRole('checkbox', { name: /^Aguardientes/ }).check();
}

test('3 · tres sabores simples con proveedor real y política heredada', async ({ page, request }) => {
  await asAdmin(page, '/admin/productos');
  for (const f of flavors) {
    await productBase(page, f);
    await page.getByRole('button', { name: '+ Agregar proveedor' }).click();
    await pick(page, 'Proveedor', 'Dilcorp', /Dilcorp Distribuidora/);
    await choose(page.getByLabel('¿Cómo te lo vende?'), f.empaque);
    await page.getByLabel('Precio del empaque (USD)').fill(f.costoEmpaque);
    await expect(page.getByText(/= \$5,50 por botella/)).toBeVisible();
    await page.getByRole('button', { name: 'Guardar producto' }).click();
    await expect(page.getByText(/Producto creado con el SKU MCH-\d{4}/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Registrar su primera compra' })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/productos\/\d+$/);
    await expect(page.getByText(/No tiene unidades disponibles/)).toBeVisible(); // visible pero sin stock aún
  }
  await shot(page, '03-sabor-sin-stock');
  const list = (await get(request, '/admin/productos?q=Zhumir')).data.filter(p => flavors.some(f => f.nombre === p.nombre));
  expect(list).toHaveLength(3);
  const numbers = list.map(p => Number(/^MCH-(\d{4})$/.exec(p.sku)[1])).sort((a, b) => a - b);
  expect(numbers[2] - numbers[0]).toBe(2); // SKU consecutivos, sin escribirlos
  for (const p of list) expect(p.politica).toBe('FIFO'); // heredada de Aguardientes
});

test('4 · caja surtida x12 (4 Coco, 4 Pink, 4 Maracuyá): armada al vender y lista para regalar', async ({ page, request }) => {
  await asAdmin(page, '/admin/productos');
  for (const kit of [
    { nombre: 'Caja surtida Zhumir x12', precio: '99.00', modo: 'armar_al_vender' },
    { nombre: 'Caja Zhumir x12 lista para regalar', precio: '104.00', modo: 'stock_propio' },
  ]) {
    await productBase(page, { ...kit, presentacion: 'Caja surtida 12 × 700 ml' });
    await page.getByRole('radio', { name: /Compuesto/ }).check();
    await page.locator(`input[type=radio][value=${kit.modo}]`).check();
    for (const [i, f] of flavors.entries()) {
      if (i > 0 || !(await page.getByRole('combobox', { name: 'Componente' }).count())) await page.getByRole('button', { name: '+ Agregar componente' }).click();
      await page.getByRole('combobox', { name: 'Componente' }).nth(i).fill(f.nombre.split(' ')[1]);
      await page.getByRole('option', { name: new RegExp(f.nombre) }).first().click();
      await page.getByLabel('Unidades por caja').nth(i).fill('4');
    }
    await page.getByRole('button', { name: 'Guardar producto' }).click();
    await expect(page.getByText(/Producto creado con el SKU/)).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/productos\/\d+$/);
  }
  await shot(page, '04-caja-compuesta');
  const kit = (await get(request, '/admin/productos/' + await productId(request, 'Caja surtida Zhumir x12'))).data;
  expect(kit.componentes_detalle.map(c => Number(c.cantidad))).toEqual([4, 4, 4]);
  expect(kit.modo_compuesto).toBe('armar_al_vender');
});

async function purchase(page, lines, ingreso) {
  await page.goto('/admin/compras');
  await pick(page, 'Proveedor', 'Dilcorp', /Dilcorp Distribuidora/);
  await page.getByRole('radio', { name: 'Mercadería recibida ahora' }).check();
  await choose(page.getByLabel('Ubicación de destino'), 'Percha de aguardientes (UB-01)');
  for (const [i, l] of lines.entries()) {
    if (i > 0) await page.getByRole('button', { name: '+ Agregar producto' }).click();
    await page.getByRole('combobox', { name: 'Producto (unidad mínima)' }).nth(i).fill(l.nombre.split(' ')[1]);
    await page.getByRole('option', { name: new RegExp(l.nombre) }).first().click();
    // Empaque y precio llegan solos desde lo registrado con el proveedor (jaba de 12 a USD 66).
    await expect(page.locator('#pu-e' + i)).toHaveValue(/\d+/);
    await expect(page.locator('#pu-k' + i)).toHaveValue(l.propuesto || '66.00');
    await choose(page.locator('#pu-e' + i), l.empaque); // si llega otro empaque, el precio se recalcula desde 5,50 por botella
    await page.getByLabel('Cantidad de empaques').nth(i).fill(String(l.paquetes));
    await expect(page.locator('#pu-k' + i)).toHaveValue(l.costo);
    await expect(page.locator('#pu-l' + i)).toHaveValue(''); // lote nuevo con código automático
    await page.getByLabel('Fecha de ingreso').nth(i).fill(ingreso);
  }
}

test('5 · compra por jabas y six packs: se desglosa en botellas con costo unitario', async ({ page, request }) => {
  await asAdmin(page, '/admin/compras');
  await purchase(page, [
    { nombre: 'Zhumir Coco 700 ml', empaque: 'Jaba o caja de 12', paquetes: 2, costo: '66.00' },
    { nombre: 'Zhumir Pink 700 ml', empaque: 'Jaba o caja de 12', paquetes: 1, costo: '66.00' },
    { nombre: 'Zhumir Maracuyá 700 ml', empaque: 'Six pack', paquetes: 1, costo: '33.00' },
  ], day(-2));
  await expect(page.getByText('Total $231,00')).toBeVisible();
  await shot(page, '05-compra-por-jabas');
  await page.getByRole('button', { name: 'Registrar compra recibida' }).dblclick(); // doble clic: una sola compra
  await expect(page.getByText(/Compra recibida: el lote, el stock y el Kardex/).first()).toBeVisible();
  // Segunda compra días después: otro six pack de Maracuyá en un lote nuevo (para probar FIFO entre lotes).
  // Compras recuerda el último empaque y precio pagado a este proveedor: ahora propone six pack a USD 33.
  await purchase(page, [{ nombre: 'Zhumir Maracuyá 700 ml', empaque: 'Six pack', paquetes: 1, costo: '33.00', propuesto: '33.00' }], day(0));
  await page.getByRole('button', { name: 'Registrar compra recibida' }).click();
  await expect(page.getByText(/Compra recibida: el lote, el stock y el Kardex/).first()).toBeVisible();

  expect((await get(request, '/admin/compras')).meta.total).toBe(2);
  const expected = { 'Zhumir Coco 700 ml': 24, 'Zhumir Pink 700 ml': 12, 'Zhumir Maracuyá 700 ml': 12 };
  for (const [name, units] of Object.entries(expected)) {
    const id = await productId(request, name);
    const entries = (await get(request, `/admin/kardex?producto=${id}&limit=50`)).data;
    expect(entries.reduce((s, m) => s + Number(m.cantidad), 0)).toBe(units);
    for (const m of entries) { expect(Number(m.costo_unitario)).toBe(5.5); expect(Number(m.costo_total)).toBe(m.cantidad * 5.5); } // 66/12 y 33/6
  }
});

test('6 · inventario: botellas por lote, FIFO heredado y caja limitada por el sabor escaso', async ({ page, request }) => {
  await asAdmin(page, '/admin/inventario');
  await pick(page, 'Producto', 'Maracuy', /Zhumir Maracuyá/);
  await expect(page.getByText('FIFO').first()).toBeVisible();
  const rows = page.getByRole('row', { name: /L-\d{8}-\d{2}/ });
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText(lot(day(-2))); // ingresó antes → sale primero
  await expect(rows.first()).toContainText('Sale primero');
  await shot(page, '06-inventario-maracuya-fifo');
  const kit = (await (await request.get(API + '/productos?q=Caja%20surtida')).json()).data.find(p => p.name === 'Caja surtida Zhumir x12');
  expect(kit.stock).toBe(3); // min(24/4, 12/4, 12/4)
});

test('7 · armar 1 caja lista para regalar descuenta 4 de cada sabor por FIFO', async ({ page, request }) => {
  await asAdmin(page, '/admin/inventario');
  await pick(page, 'Producto', 'regalar', /Caja Zhumir x12 lista para regalar/);
  await page.getByRole('button', { name: /Armar/ }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Cajas a armar').fill('1');
  await choose(dialog.getByLabel('Ubicación de las cajas'), 'Percha de aguardientes (UB-01)');
  await dialog.getByRole('button', { name: /Armar/ }).last().click();
  await expect(dialog.getByText(/armad/i).first()).toBeVisible();
  await shot(page, '07-armado-caja-regalo');
  await page.keyboard.press('Escape');
  const pub = (await (await request.get(API + '/productos?q=Zhumir&limit=20')).json()).data;
  const stock = name => pub.find(p => p.name === name)?.stock;
  expect(stock('Caja Zhumir x12 lista para regalar')).toBe(1);
  expect(stock('Zhumir Coco 700 ml')).toBe(20);
  expect(stock('Zhumir Maracuyá 700 ml')).toBe(8);
  expect(stock('Caja surtida Zhumir x12')).toBe(2); // min(20/4, 8/4, 8/4)
  // Costo del lote armado = componentes consumidos (4 + 4 + 4 botellas a 5,50) ÷ 1 caja = 66,00.
  const regalo = await productId(request, 'Caja Zhumir x12 lista para regalar');
  const entry = (await get(request, `/admin/kardex?producto=${regalo}&tipo=${encodeURIComponent('Entrada por armado')}`)).data[0];
  expect(entry.codigo_lote).toMatch(/^ARM-\d+$/);
  expect([Number(entry.costo_unitario), Number(entry.costo_total)]).toEqual([66, 66]);
});

test('8 · el cliente se registra y compra 1 caja surtida + media jaba de Coco (6 botellas)', async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem('michoks-age-confirmed', '1'));
  await page.goto('/registro');
  await page.getByLabel('Nombre completo').fill('Cliente Flujo Prueba');
  await page.getByLabel('Usuario').fill(client.user);
  await page.getByLabel('Correo').fill(client.email);
  await page.getByLabel('Contraseña').fill(client.password);
  await page.getByRole('checkbox', { name: /18 años/ }).check();
  await page.getByRole('checkbox', { name: /términos/ }).check();
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('link', { name: 'Ingresar' })).toHaveCount(0);

  await page.goto('/?q=Zhumir');
  const main = page.locator('main');
  await expect(main.getByRole('heading', { name: 'Caja surtida Zhumir x12' })).toBeVisible();
  expect(await main.innerText()).not.toMatch(/costo|proveedor|componente|Dilcorp/i);
  await shot(page, '08-catalogo-cliente');
  await page.getByRole('button', { name: /Agregar al carrito.*Caja surtida Zhumir x12/ }).click();
  await page.getByRole('button', { name: /Agregar al carrito.*Zhumir Coco 700 ml/ }).click();
  await page.goto('/carrito');
  const coco = page.getByRole('spinbutton', { name: /Zhumir Coco/ });
  await coco.fill('6');
  await coco.blur();
  await page.goto('/checkout');
  await page.getByRole('radio', { name: /Retiro en tienda/ }).check();
  await choose(page.getByLabel('Sucursal de retiro'), 'Bodega central');
  await page.getByLabel('Nombre o razón social').fill('Cliente Flujo Prueba');
  await page.getByLabel('Cédula o RUC').fill('1710034065');
  await page.getByLabel('Dirección fiscal').fill('Quito, prueba');
  await page.getByRole('button', { name: 'Registrar pedido' }).dblclick();
  await expect(page).toHaveURL(/\/cuenta\/pedidos\/\d+/);
  await shot(page, '09-pedido-cliente');
  const orders = (await get(request, '/pedidos/mis-pedidos', client)).data;
  expect(orders).toHaveLength(1);
});

test('9 · reservas por lote FIFO: Maracuyá toma 2 del lote viejo y 2 del nuevo', async ({ page, request }) => {
  const order = (await get(request, '/admin/pedidos')).data[0];
  const detail = (await get(request, '/admin/pedidos/' + order.id_pedido)).data;
  const byLot = {};
  for (const r of detail.detalles.flatMap(l => l.reservas.filter(x => x.activa))) byLot[`${r.producto} · ${r.lote}`] = (byLot[`${r.producto} · ${r.lote}`] || 0) + Number(r.cantidad);
  // Coco: 6 sueltas + 4 de la caja. Maracuyá: al lote viejo le quedaban 2 tras el armado → 2 del primero y 2 del segundo.
  const [old, recent] = [lot(day(-2)), lot(day(0))];
  expect(byLot).toEqual({ [`Zhumir Coco 700 ml · ${old}`]: 10, [`Zhumir Pink 700 ml · ${old}`]: 4, [`Zhumir Maracuyá 700 ml · ${old}`]: 2, [`Zhumir Maracuyá 700 ml · ${recent}`]: 2 });
  const caja = detail.detalles.find(l => l.nombre === 'Caja surtida Zhumir x12');
  expect(caja.reservas.map(r => r.lote)).toEqual([old, old, old, recent]);
  await asAdmin(page, '/admin/pedidos/' + order.id_pedido);
  await expect(page.getByRole('heading', { name: 'Productos y lotes reservados' })).toBeVisible();
  await shot(page, '10-pedido-reservas-fifo');
});

test('10 · despachar descuenta los lotes reservados y escribe el Kardex', async ({ page, request }) => {
  const order = (await get(request, '/admin/pedidos')).data[0];
  await asAdmin(page, '/admin/pedidos/' + order.id_pedido);
  await page.getByRole('button', { name: 'Despachar' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /Despachar|Confirmar/ }).last().click();
  await expect(page.getByText('Despachado').first()).toBeVisible();
  await shot(page, '11-pedido-despachado');
  const pub = (await (await request.get(API + '/productos?q=Zhumir&limit=20')).json()).data;
  const stock = name => pub.find(p => p.name === name)?.stock;
  expect(stock('Zhumir Coco 700 ml')).toBe(10);
  expect(stock('Zhumir Pink 700 ml')).toBe(4);
  expect(stock('Zhumir Maracuyá 700 ml')).toBe(4);
  expect(stock('Caja surtida Zhumir x12')).toBe(1);
  await page.goto('/admin/kardex');
  await pick(page, 'Producto', 'Maracuy', /Zhumir Maracuyá/);
  await expect(page.getByRole('row', { name: new RegExp(lot(day(0))) }).first()).toBeVisible();
  // Kardex con costo: cada salida (venta o armado) se valora al costo de compra de su lote (5,50 por botella).
  const out = (await get(request, '/admin/kardex?tipo=' + encodeURIComponent('Salida por venta') + '&limit=50')).data;
  expect(out.reduce((n, m) => n + m.cantidad, 0)).toBe(18); // 6 Coco sueltas + 12 botellas de la caja surtida
  for (const m of out) expect([Number(m.costo_unitario), Number(m.costo_total)]).toEqual([5.5, m.cantidad * 5.5]);
  await shot(page, '12-kardex-maracuya');
});
