<script setup>
import { useCart } from '../../composables/useCart.js';
import { confirmAction } from '../../composables/useFeedback.js';
import { formatMoney } from '../../lib/format.js';
import { assetUrl } from '../../lib/assets.js';
const cart = useCart();
async function clear() {
  if (await confirmAction({ title: 'Vaciar carrito', message: 'Se quitarán todos los productos del carrito.', confirmLabel: 'Vaciar' })) cart.clear();
}
</script>

<template>
  <section class="shell" style="padding-top:32px">
    <h1>Mi carrito</h1>
    <div v-if="!cart.state.items.length" class="card state">
      <strong>Tu carrito está vacío.</strong>
      <RouterLink class="btn btn-primary" to="/">Explorar el catálogo</RouterLink>
    </div>
    <div v-else class="grid-2" style="grid-template-columns:2fr 1fr;align-items:start">
      <div class="table-wrap">
        <table class="data responsive">
          <caption class="sr-only">Productos en el carrito</caption>
          <thead><tr><th>Producto</th><th class="num">Precio</th><th>Cantidad</th><th class="num">Subtotal</th><th><span class="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            <tr v-for="i in cart.state.items" :key="i.id">
              <td data-label="Producto"><div class="row"><img :src="assetUrl(i.image)" alt="" width="44" height="54" style="object-fit:contain;background:#fff;border-radius:8px"><span><strong>{{ i.name }}</strong><br><span class="muted small">{{ i.size }}</span></span></div></td>
              <td class="num" data-label="Precio">{{ formatMoney(i.price) }}</td>
              <td data-label="Cantidad">
                <label :for="'q' + i.id" class="sr-only">Cantidad de {{ i.name }}</label>
                <input :id="'q' + i.id" class="input" style="width:90px" type="number" min="1" :max="Math.min(99, i.stock)" :value="i.qty" inputmode="numeric" @change="cart.setQty(i.id, $event.target.value)">
              </td>
              <td class="num" data-label="Subtotal">{{ formatMoney(i.price * i.qty) }}</td>
              <td><button class="btn btn-ghost btn-sm" type="button" @click="cart.remove(i.id)">Quitar<span class="sr-only"> {{ i.name }}</span></button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <aside class="card stack" aria-labelledby="summary">
        <h2 id="summary">Resumen</h2>
        <div class="spread"><span>{{ cart.totals.value.units }} productos</span><strong>{{ formatMoney(cart.totals.value.subtotal) }}</strong></div>
        <p class="muted small">El IVA y el costo de entrega se calculan al confirmar. La disponibilidad se reserva al registrar el pedido.</p>
        <p v-if="cart.state.error" class="alert alert-warn" role="alert">{{ cart.state.error }}</p>
        <RouterLink class="btn btn-primary" :to="{ name: 'checkout' }">Continuar con el pedido</RouterLink>
        <button class="btn btn-ghost" type="button" @click="clear">Vaciar carrito</button>
      </aside>
    </div>
  </section>
</template>
