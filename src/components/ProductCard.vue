<script setup>
import { badgeClass } from '../lib/ui.js';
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
      <p class="text-body-secondary small" style="margin:0">{{ product.size }}</p>
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 actions">
        <span class="price">{{ formatMoney(product.price) }}</span>
        <span class="badge" :class="badgeClass(availability.tone)">{{ availability.label }}</span>
      </div>
      <button class="btn btn-primary actions" type="button" :disabled="product.stock < 1" @click="$emit('add', product)">
        {{ product.stock < 1 ? 'Agotado' : 'Agregar al carrito' }}<span class="visually-hidden">: {{ product.name }}</span>
      </button>
    </div>
  </article>
</template>
