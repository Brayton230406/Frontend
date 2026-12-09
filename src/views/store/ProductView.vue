<script setup>
import { badgeClass } from '../../lib/ui.js';
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import DataState from '../../components/DataState.vue';
import { api } from '../../services/api.js';
import { useAsync } from '../../composables/useAsync.js';
import { useCart } from '../../composables/useCart.js';
import { notify } from '../../composables/useFeedback.js';
import { formatMoney } from '../../lib/format.js';
import { assetUrl } from '../../lib/assets.js';
import { availabilityLabel } from '../../lib/catalog.js';
import { clampQuantity } from '../../lib/cart.js';

const route = useRoute();
const cart = useCart();
const product = useAsync(async () => (await api.get('/productos/' + route.params.id)).data);
const qty = ref(1);
const availability = computed(() => availabilityLabel(product.data.value?.stock));
function add() { const p = product.data.value; cart.add(p, clampQuantity(qty.value, p.stock)); notify(`${p.name} × ${qty.value} se agregó al carrito.`); }
</script>

<template>
  <section class="container" style="padding-top:32px">
    <nav aria-label="Ruta"><ol class="breadcrumb"><li class="breadcrumb-item"><RouterLink to="/">Catálogo</RouterLink></li><li class="breadcrumb-item active" aria-current="page">Producto</li></ol></nav>
    <DataState :loading="product.loading.value" :error="product.error.value" @retry="product.retry()">
      <div v-if="product.data.value" class="grid-2" style="align-items:start">
        <div class="card card-body" style="background:#fff"><img :src="assetUrl(product.data.value.image)" :alt="product.data.value.name" style="max-height:480px;margin:auto"></div>
        <div class="vstack gap-3">
          <p class="eyebrow">{{ product.data.value.category }}</p>
          <h1>{{ product.data.value.name }}</h1>
          <p class="text-body-secondary">{{ product.data.value.size }}<template v-if="product.data.value.packUnits > 1"> · contiene {{ product.data.value.packUnits }} unidades</template></p>
          <div class="d-flex flex-wrap align-items-center gap-2"><span class="price">{{ formatMoney(product.data.value.price) }}</span><span class="badge" :class="badgeClass(availability.tone)">{{ availability.label }}</span></div>
          <p>{{ product.data.value.description }}</p>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <label for="qty" class="visually-hidden">Cantidad</label>
            <div class="qty">
              <button type="button" aria-label="Quitar una" @click="qty = clampQuantity(qty - 1, product.data.value.stock)">−</button>
              <input id="qty" v-model.number="qty" type="number" min="1" :max="Math.min(99, product.data.value.stock)" inputmode="numeric" @change="qty = clampQuantity(qty, product.data.value.stock)">
              <button type="button" aria-label="Agregar una" @click="qty = clampQuantity(qty + 1, product.data.value.stock)">+</button>
            </div>
            <button class="btn btn-primary" type="button" :disabled="product.data.value.stock < 1" @click="add">Agregar al carrito</button>
          </div>
        </div>
      </div>
    </DataState>
  </section>
</template>
