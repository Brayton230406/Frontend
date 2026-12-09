// Correcciones encontradas al recorrer producción el 9 de diciembre de 2026. Solo contra la API de PRUEBAS.
// 1) Compras abierta desde un producto recién creado lo muestra elegido y nunca dice que el proveedor no tiene productos.
// 2) La tarjeta simulada cobra al registrar el pedido y el pago queda aplicado a la factura.
// 3) La factura incluye la entrega a domicilio: su total es lo que paga el cliente.
import { test, expect } from '@playwright/test';
import { API, admin, client, apiToken, login } from './helpers.js';

const stamp = Date.now().toString(36);

async function get(request, account, path) {
  const r = await request.get(API + path, { headers: { Authorization: 'Bearer ' + await apiToken(request, account) } });
  expect(r.ok(), await r.text()).toBeTruthy();
  return (await r.json()).data;
}

test('Compras desde un producto recién creado: producto elegido, empaque y precio sin avisos falsos', async ({ page }) => {
  await login(page, admin, '/admin/productos/nuevo');
  const name = `Aguardiente prueba ${stamp}`;
  await page.getByLabel('Nombre comercial').fill(name);
  await page.getByRole('combobox', { name: 'Marca' }).fill('Zhumir');
  await page.getByRole('option', { name: 'Zhumir', exact: true }).click();
  await page.getByRole('combobox', { name: 'Presentación' }).fill('700');
  await page.getByRole('option', { name: /Botella 700 ml/ }).first().click();
  await page.getByLabel('Precio de venta (USD)').fill('6.50');
  await page.getByRole('button', { name: '+ Agregar proveedor' }).click();
  await page.getByRole('combobox', { name: 'Proveedor' }).fill('Zhumir (prueba)');
  await page.getByRole('option', { name: /Destilería Zhumir/ }).click();
  await page.getByLabel('¿Cómo te lo vende?').selectOption({ label: 'Six pack (6 u.)' });
  await page.getByLabel('Precio del empaque (USD)').fill('27.00');
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  await expect(page.getByText(/Producto creado con el SKU MCH-\d{4}/)).toBeVisible();

  // Navegación dentro de la SPA: antes reutilizaba la lista de productos cargada antes de crear este.
  await page.getByRole('link', { name: 'Registrar su primera compra' }).click();
  await expect(page).toHaveURL(/\/admin\/compras\?producto=\d+&proveedor=\d+/);
  await expect(page.getByRole('combobox', { name: 'Producto (unidad mínima)' })).toHaveValue(new RegExp(name));
  await expect(page.getByText(/Se muestran los \d+ productos que vende este proveedor/)).toBeVisible();
  await expect(page.getByText('Este proveedor aún no tiene productos registrados')).toHaveCount(0);
  await expect(page.locator('#pu-k0')).toHaveValue('27.00');
  await expect(page.getByText('Entrarán 6 botellas')).toBeVisible();
});

test('tarjeta simulada con entrega: pedido Pagado y factura con entrega, saldada', async ({ page, request }) => {
  await login(page, client, '/?q=Corona');
  await page.getByRole('button', { name: /Agregar al carrito.*Cerveza Corona six pack/ }).click();
  await page.goto('/checkout');
  await page.getByLabel('Entrega a domicilio').check();
  await page.getByLabel('Dirección de entrega').fill('Calle de prueba 123');
  await page.getByLabel('Nombre o razón social').fill('Cliente QA');
  await page.getByLabel('Cédula o RUC').fill('9999999999999');
  await page.getByLabel('Dirección fiscal').fill('Quito, prueba');
  await page.getByLabel('Tarjeta (pago simulado)').check();
  await page.getByRole('button', { name: 'Registrar pedido' }).click();
  await expect(page.getByText(/registrado y pagado con tarjeta/)).toBeVisible();
  await expect(page).toHaveURL(/\/cuenta\/pedidos\/\d+/);
  const id = page.url().match(/pedidos\/(\d+)/)[1];

  const order = await get(request, client, '/pedidos/' + id);
  expect(order.factura.entrega).toBe('3.00');
  expect(order.factura.pagado).toBe(order.factura.total);
  expect(Number(order.factura.total)).toBeCloseTo(Number(order.factura.subtotal) + Number(order.factura.impuesto), 2);
  expect(order.historial.at(-1).estado).toBe('Pagado');
  await page.reload();
  await expect(page.getByText('Entrega a domicilio')).toBeVisible();

  // Administración ve la misma factura saldada (antes: Pagado $0,00 y total sin la entrega).
  const invoices = await get(request, admin, '/admin/facturas?q=WEB-' + id);
  const invoice = invoices.find(f => f.numero === 'WEB-' + id);
  expect([invoice.total, invoice.pagado, invoice.entrega]).toEqual([order.factura.total, order.factura.total, '3.00']);
});
