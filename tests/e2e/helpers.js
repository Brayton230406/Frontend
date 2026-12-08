import { expect } from '@playwright/test';

export const API = process.env.E2E_API_URL || 'http://127.0.0.1:5050/api/v1';
export const admin = { user: process.env.QA_ADMIN_USER, password: process.env.QA_ADMIN_PASSWORD };
export const client = { user: process.env.QA_CLIENT_USER, password: process.env.QA_CLIENT_PASSWORD };
export const shot = (page, name) => page.screenshot({ path: `docs/evidencias/${name}.png`, fullPage: false });

export async function passAgeGate(page) {
  await page.addInitScript(() => localStorage.setItem('michoks-age-confirmed', '1'));
}

const tokens = new Map();

/** Inicia sesión por el formulario (prueba real de la pantalla de ingreso). */
export async function loginWithForm(page, account, to = '/ingresar') {
  await passAgeGate(page);
  await page.goto(to);
  await page.locator('#identifier').fill(account.user);
  await page.locator('#password').fill(account.password);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Ingresar' })).toHaveCount(0);
}

/** Un login por rol y corrida (respeta el límite de 30 intentos/15 min del backend). */
export async function apiToken(request, account) {
  if (!tokens.has(account.user)) {
    const r = await request.post(API + '/auth/login', { data: { identifier: account.user, password: account.password } });
    expect(r.ok(), await r.text()).toBeTruthy();
    tokens.set(account.user, (await r.json()).data.token);
  }
  return tokens.get(account.user);
}

/** Sesión ya iniciada: coloca el token en sessionStorage como lo hace la SPA tras ingresar. */
export async function login(page, account, to = '/') {
  const token = await apiToken(page.request, account);
  await passAgeGate(page);
  await page.addInitScript(value => sessionStorage.setItem('michoks.session', value), token);
  await page.goto(to);
}

export function today(offset = 0) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' }).format(new Date(Date.now() + offset * 86400000));
}
