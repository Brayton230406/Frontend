<script setup>
// Tarjeta comercial: solo nombre, presentación, precio y disponibilidad (sin costos, proveedores ni componentes).
import { computed } from 'vue';
import { formatMoney } from '../lib/format.js';
import { assetUrl } from '../lib/assets.js';
import { availabilityLabel } from '../lib/catalog.js';
const props = defineProps({ product: { type: Object, required: true } });
defineEmits(['add']);
const availability = computed(() => availabilityLabel(props.product.stock));
</script>

<template>
  <article class="product-card">
    <div class="media"><img :src="assetUrl(product.image)" :alt="''" loading="lazy" width="220" height="275"></div>
    <div class="body">
      <p class="eyebrow" style="margin:0">{{ product.category }}</p>
      <h3><RouterLink :to="{ name: 'producto', params: { id: product.id } }">{{ product.name }}</RouterLink></h3>
      <p class="muted small" style="margin:0">{{ product.size }}</p>
      <div class="spread actions">
        <span class="price">{{ formatMoney(product.price) }}</span>
        <span class="badge" :class="'badge-' + availability.tone">{{ availability.label }}</span>
      </div>
      <button class="btn btn-primary actions" type="button" :disabled="product.stock < 1" @click="$emit('add', product)">
        {{ product.stock < 1 ? 'Agotado' : 'Agregar al carrito' }}<span class="sr-only">: {{ product.name }}</span>
      </button>
    </div>
  </article>
</template>
