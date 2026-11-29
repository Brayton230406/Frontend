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
  await page.locator('#checkout-button').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#checkout-status')).toContainText('registrado');
  await expect(page.locator('#cart-count')).toHaveText('0');
  await page.goto(site + '/?vista=cuenta#pedidos');
  await expect(page.getByRole('heading',{name:'Mis pedidos'})).toBeVisible();
  await expect(page.locator('#pedidos')).toContainText('Pendiente');
  expect(errors).toEqual([]);
});
