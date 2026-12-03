import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';

const require = createRequire(import.meta.url);
const site = 'http://127.0.0.1:' + (process.env.FRONTEND_PORT || '5173');
test.use({ launchOptions: { executablePath: process.env.CHROMIUM_EXECUTABLE }, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('Compra móvil con registro, sesión, carrito persistente y pedido propio', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const username = 'qa_' + randomUUID().slice(0, 8);
  const password = 'Qa-' + randomUUID();
  await page.goto(site);
  await page.locator('#age-accept').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.product-card')).toHaveCount(10);
  await page.locator('[data-add-product]').first().click();
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  for (const [name,value] of Object.entries({nombre_usuario:username,nombre:'Cliente QA',correo:username+'@example.test',password})) {
    await page.locator('[name="' + name + '"]').fill(value);
  }
  await page.locator('[name="mayor_edad"]').check();
  await page.locator('[name="acepta_terminos"]').check();
  await page.getByRole('button',{name:'Registrarme'}).click();
  await page.locator('[name="identifier"]').fill(username);
  await page.locator('[name="password"]').fill(password);
  await page.getByRole('button',{name:'Iniciar sesión'}).click();
  await page.locator('[data-add-product]').first().click();
  await expect(page.locator('#cart-count')).toHaveText('1');
  await page.reload();
  await expect(page.locator('#cart-count')).toHaveText('1');
  await page.locator('.cart-button').click();
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const issues = await page.evaluate(async () => (await window.axe.run(document, {
    runOnly: {type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}
  })).violations.map(rule=>({id:rule.id, targets:rule.nodes.map(n=>n.target)})));
  expect(issues).toEqual([]);
  for(const [key,value] of Object.entries({f_nombre:'Cliente QA',f_documento:'QA123456',f_direccion:'Dirección QA',f_email:'qa@example.test'})) await page.locator('[name='+key+']').fill(value);
  await page.locator('[name=sucursal]').selectOption({index:1});
  await page.locator('#checkout-button').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#checkout-status')).toContainText('registrado');
  await expect(page.locator('#cart-count')).toHaveText('0');
  await page.goto(site + '/?vista=cuenta#pedidos');
  await expect(page.getByRole('heading',{name:'Mis pedidos'})).toBeVisible();
  await expect(page.locator('#pedidos')).toContainText('Pendiente');
  await page.getByRole('button',{name:'Ver pedido y factura'}).first().click();
  const receipt=page.getByRole('article',{name:'Factura simulada'});
  await expect(receipt).toContainText('Cliente QA');
  await expect(receipt).toContainText('Total facturado USD');
  expect(errors).toEqual([]);
});

test('Administración de productos desde el formulario', async ({page}) => {
  test.skip(!process.env.QA_ADMIN_PASSWORD, 'Requiere el administrador de la base de prueba');
  test.setTimeout(90000);
  await page.goto(site + '/?vista=cuenta');
  await page.getByLabel('Usuario o correo').fill('admin_qa');
  await page.getByLabel('Contraseña', {exact:true}).fill(process.env.QA_ADMIN_PASSWORD);
  await page.getByRole('button',{name:'Iniciar sesión'}).click();
  await page.getByRole('button',{name:'Facturas',exact:true}).click();
  await page.getByRole('button',{name:'Ver factura',exact:true}).first().click();
  await expect(page.getByRole('article',{name:'Factura simulada'})).toContainText('Total facturado USD');
  const sku = 'TEST-' + randomUUID().slice(0,8);
  const auth = {Authorization:'Bearer '+await page.evaluate(()=>sessionStorage.getItem('michoks.session'))};
  const term = await page.request.post(site+'/api/v1/admin/condicion_pago',{headers:auth,data:{nombre:'Contado '+sku}});
  expect(term.ok()).toBeTruthy();
  const provider = await page.request.post(site+'/api/v1/admin/proveedor',{headers:auth,data:{id_condicion_pago:(await term.json()).data.id_condicion_pago,razon_social:'Proveedor inicial',identificacion_fiscal:'P-'+sku}});
  expect(provider.ok()).toBeTruthy();
  await page.getByRole('button',{name:'Productos y precios'}).click();
  await expect(page.getByRole('heading',{name:'Nuevo producto'})).toBeVisible();
  await expect(page.getByLabel(/Ingredientes|Rotación del inventario/)).toHaveCount(0);
  await page.getByLabel('Nombre',{exact:true}).fill('Producto de prueba');
  await page.getByLabel('Precio en USD').fill('12.50');
  await page.getByLabel('Proveedor',{exact:true}).selectOption((await provider.json()).data.id_proveedor);
  await page.getByLabel('Costo del proveedor por botella (USD)').fill('7.50');
  await page.getByLabel('Stock inicial (botellas)').fill('0');
  await page.getByLabel('Código SKU').fill(sku);
  await page.getByLabel('Presentación',{exact:true}).selectOption({index:1});
  await page.getByLabel('Marca',{exact:true}).selectOption({index:1});
  await page.getByRole('button',{name:'Guardar',exact:true}).click();
  await expect(page.getByRole('status').first()).toContainText('guardado');
  await expect(page.getByRole('navigation',{name:'Paginación de registros'})).toContainText('Página 1 de');
  const row = page.getByRole('row').filter({hasText:sku});
  while (!await row.count()) {
    const next = page.getByRole('button',{name:'Siguiente'});
    await expect(next).toBeEnabled();
    const first = await page.locator('tbody tr').first().innerText();
    await next.click();
    await expect(page.locator('tbody tr').first()).not.toHaveText(first);
    await expect(next).not.toHaveAttribute('aria-busy','true');
    await expect(page.getByRole('button',{name:'Editar',exact:true}).first()).toBeEnabled();
  }
  await row.getByRole('button',{name:'Editar'}).click();
  await page.getByLabel('Precio en USD').fill('15.75');
  await page.getByRole('button',{name:'Guardar',exact:true}).click();
  await expect(row).toContainText('15.75');
  page.once('dialog', dialog=>dialog.accept());
  await row.getByRole('button',{name:'Eliminar'}).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByRole('status').first()).toContainText('eliminado');
  await page.getByRole('button',{name:'Compras a proveedores'}).click();
  await page.getByText('Agregar proveedor',{exact:true}).click();
  await page.getByLabel('Razón social',{exact:true}).fill('Distribuidora '+sku);
  await page.getByLabel('Identificación fiscal').fill(sku);
  await page.getByLabel('Condición de pago').selectOption({label:'Contado '+sku});
  await page.getByRole('button',{name:'Guardar proveedor'}).click();
  await expect(page.getByText('Proveedor guardado y seleccionado para esta compra.')).toBeVisible();
  await page.getByLabel('Ubicación de recepción').selectOption({index:1});
  const productSelect = page.getByLabel('Producto recibido');
  await productSelect.selectOption({index:1});
  const productPath = site+'/api/v1/productos/'+await productSelect.inputValue();
  const stock = async () => (await (await page.request.get(productPath)).json()).data.stock;
  const before = await stock();
  await page.getByLabel('Botellas recibidas').fill('3');
  await page.getByLabel('Costo por botella (USD)').fill('5.50');
  await page.getByRole('button',{name:'Registrar compra y recibir botellas'}).click();
  await expect(page.getByText(/Compra #.*recibida/)).toBeVisible();
  expect(await stock()).toBe(before+3);
  await page.getByRole('button',{name:'Tablas',exact:true}).click();
  await page.getByLabel('Tabla',{exact:true}).selectOption('proveedor');
  await page.getByLabel('Condición de pago',{exact:true}).selectOption({label:'Contado '+sku});
  await expect(page.getByRole('columnheader',{name:'Condición de pago'})).toBeVisible();
  await expect(page.getByRole('row').filter({hasText:'Distribuidora '+sku})).toContainText('Contado '+sku);

});
