// Reglas puras del carrito (probadas con Vitest).
export const MAX_PER_LINE = 99;

export function clampQuantity(qty, stock = MAX_PER_LINE) {
  const n = Math.floor(Number(qty));
  const limit = Math.max(0, Math.min(MAX_PER_LINE, Number.isFinite(Number(stock)) ? Math.floor(Number(stock)) : MAX_PER_LINE));
  if (!Number.isFinite(n) || n < 1) return limit > 0 ? 1 : 0;
  return Math.min(n, limit);
}

export function cartTotals(items) {
  const cents = items.reduce((sum, i) => sum + Math.round(Number(i.price) * 100) * i.qty, 0);
  return { units: items.reduce((s, i) => s + i.qty, 0), subtotal: cents / 100 };
}
