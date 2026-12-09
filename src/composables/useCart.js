// Carrito: se guarda en el navegador y, con sesión de cliente, se sincroniza con PostgreSQL (PUT /carrito).
import { reactive, computed, watch } from 'vue';
import { getCart, saveCart } from '../services/cart.service.js';
import { getProduct } from '../services/catalog.service.js';
import { cartTotals, clampQuantity } from '../lib/cart.js';

const KEY = 'michoks.cart';
const state = reactive({ items: read(), syncing: false, error: '' });
let timer;

function read() {
  try { const rows = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(rows) ? rows.filter(r => r && r.id && r.qty > 0) : []; }
  catch { return []; }
}
watch(() => state.items, items => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* sin almacenamiento */ } }, { deep: true });

let serverSync = false;
export function enableServerCart(enabled) { serverSync = enabled; }

function scheduleSync() {
  if (!serverSync) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    state.syncing = true; state.error = '';
    try { await saveCart(state.items.map(i => ({ id_producto: i.id, cantidad: i.qty }))); }
    catch (e) { state.error = e.message; }
    finally { state.syncing = false; }
  }, 400);
}

/** Al iniciar sesión une el carrito del navegador con el guardado en la cuenta. */
export async function mergeServerCart() {
  const data = await getCart();
  for (const row of data || []) {
    if (state.items.some(i => i.id === String(row.id_producto))) continue;
    try {
      const p = await getProduct(row.id_producto);
      state.items.push({ id: p.id, name: p.name, price: p.price, image: p.image, size: p.size, stock: p.stock, qty: clampQuantity(Number(row.cantidad), p.stock) });
    } catch { /* el producto ya no está a la venta */ }
  }
  enableServerCart(true); scheduleSync();
}

export function useCart() {
  const totals = computed(() => cartTotals(state.items));
  return {
    state, totals,
    add(product, qty = 1) {
      const line = state.items.find(i => i.id === product.id);
      if (line) line.qty = clampQuantity(line.qty + qty, product.stock);
      else state.items.push({ id: product.id, name: product.name, price: product.price, image: product.image, size: product.size, stock: product.stock, qty: clampQuantity(qty, product.stock) });
      scheduleSync();
    },
    setQty(id, qty) {
      const line = state.items.find(i => i.id === id);
      if (!line) return;
      line.qty = clampQuantity(qty, line.stock);
      scheduleSync();
    },
    remove(id) { const i = state.items.findIndex(x => x.id === id); if (i >= 0) state.items.splice(i, 1); scheduleSync(); },
    clear() { state.items.splice(0); scheduleSync(); },
  };
}
