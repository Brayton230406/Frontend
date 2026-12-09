// Usuario final sin conocimientos de base de datos: no escribe SKU, códigos de proveedor ni códigos de lote,
// y Compras propone el empaque y el precio registrados con cada proveedor. Solo contra la API de PRUEBAS.
import { test, expect } from '@playwright/test';
import { API, admin, apiToken, login } from './helpers.js';

const stamp = Date.now().toString(36);
const today = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10); // Guayaquil

async function api(request, method, path, data) {
  const token = await apiToken(request, admin);
  const r = await request[method](API + path, { headers: { Authorization: 'Bearer ' + token }, data });
  expect(r.ok(), await r.text()).toBeTruthy();
  return (await r.json()).data;
}

test('SKU y código del proveedor automáticos; Compras propone empaque, precio y lote', async ({ page, request }) => {
  const opt = name => api(request, 'get', '/admin/opciones/' + name);
  const [brands, sizes, suppliers, packs, places] = await Promise.all(['marcas', 'presentaciones', 'proveedores', 'empaques', 'ubicaciones'].map(opt));
  const supplier = suppliers.find(s => s.activo && /Zhumir/.test(s.label)) || suppliers.find(s => s.activo);
  const sixPack = packs.find(p => p.unidades === 6);
  const jaba = packs.find(p => p.unidades === 12);

  // Alta sin SKU ni código de proveedor: el servidor asigna MCH-#### y usa el SKU como código del proveedor.
  const before = await api(request, 'get', '/admin/productos/siguiente-sku');
  const product = await api(request, 'post', '/admin/productos', {
    nombre: `Switch prueba ${stamp}`, sku: '', id_marca: brands[0].value, id_presentacion: (sizes.find(s => s.unidades_pack === 1 && /355|330|500/.test(s.label)) || sizes.find(s => s.unidades_pack === 1)).value,
    precio_base: '1.50', publicado: false, categorias: [], tipo: 'simple',
    proveedores: [{ id_proveedor: supplier.value, id_empaque: sixPack.value, costo_empaque: '5.40' }],
  });
  expect(product.sku).toMatch(/^MCH-\d{4}$/);
  expect(product.sku >= before.sku).toBeTruthy();
  const link = product.proveedores_detalle[0];
  expect([link.codigo_proveedor, link.costo, link.costo_empaque, link.empaque]).toEqual([product.sku, '0.90', '5.40', sixPack.label.replace(/ \(.*$/, '')]);

  // Compras: elegir proveedor y producto completa el empaque y el precio.
  await login(page, admin, `/admin/compras?proveedor=${supplier.value}&producto=${product.id_producto}`);
  await expect(page.locator('#pu-e0')).toHaveValue(sixPack.value);
  await expect(page.locator('#pu-k0')).toHaveValue('5.40');
  await expect(page.getByText('Precio registrado con este proveedor')).toBeVisible();
  await page.locator('#pu-e0').selectOption(jaba.value); // otro empaque → precio desde 0,90 por botella
  await expect(page.locator('#pu-k0')).toHaveValue('10.80');
  await page.locator('#pu-e0').selectOption(sixPack.value);
  await page.locator('#pu-c0').fill('2');
  await page.getByLabel('Ubicación de destino').selectOption(places[0].value);
  await expect(page.locator('#pu-l0')).toHaveValue(''); // lote nuevo con código automático
  await expect(page.getByText('Entrarán 12 botellas')).toBeVisible();
  await page.getByRole('button', { name: 'Registrar compra recibida' }).click();
  await expect(page.getByText(/Compra recibida: el lote, el stock y el Kardex/)).toBeVisible();

  const lots = await api(request, 'get', `/admin/productos/${product.id_producto}/lotes`);
  expect(lots).toHaveLength(1);
  expect(lots[0].codigo_lote).toBe(`L-${today().replaceAll('-', '')}-01`);
  expect(lots[0].cantidad).toBe(12);

  // Segunda compra: el lote existente aparece en la lista y se le suma la mercadería.
  await page.getByRole('tab', { name: 'Registrar compra' }).click();
  await page.getByRole('combobox', { name: 'Producto (unidad mínima)' }).fill(`Switch prueba ${stamp}`);
  await page.getByRole('option', { name: new RegExp(`Switch prueba ${stamp}`) }).first().click();
  await expect(page.locator('#pu-k0')).toHaveValue('5.40');
  await page.locator('#pu-l0').selectOption(lots[0].id_lote);
  await expect(page.getByLabel('Fecha de ingreso')).toHaveCount(0); // usa los datos del lote elegido
  await page.getByRole('button', { name: 'Registrar compra recibida' }).click();
  await expect(page.getByText(/Compra recibida/).first()).toBeVisible();
  const after = await api(request, 'get', `/admin/productos/${product.id_producto}/lotes`);
  expect(after.map(l => [l.codigo_lote, l.cantidad])).toEqual([[lots[0].codigo_lote, 18]]);

  // El producto ya no pide «stock inicial»: el stock entra por Compras.
  await page.goto('/admin/productos/nuevo');
  await expect(page.getByText('Stock inicial')).toHaveCount(0);
  await expect(page.getByLabel('SKU (automático)')).toHaveValue(/^MCH-\d{4}$/);
});

test('Configuración explica cada catálogo y genera los códigos internos', async ({ page }) => {
  await login(page, admin, '/admin/configuracion');
  await expect(page.getByText('Alta, edición y baja con validación del servidor')).toHaveCount(0);
  await expect(page.getByText(/Lugares dentro de cada almacén/)).toBeVisible();
  await page.goto('/admin/configuracion/motivo_ajuste');
  await page.getByRole('button', { name: '+ Nuevo' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#cfg-nombre').fill(`Pérdida prueba ${stamp.replace(/\d/g, '')}`);
  await expect(dialog.getByText(/PERDIDA_PRUEBA/)).toBeVisible(); // código interno generado desde el nombre
  await expect(dialog.locator('#cfg-codigo')).toHaveCount(0);
});
