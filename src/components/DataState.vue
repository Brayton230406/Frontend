<script setup>
// Estados uniformes: cargando, error con reintento, vacío con acción y contenido.
defineProps({
  loading: Boolean, error: { type: [Object, Error, null], default: null }, empty: Boolean,
  emptyTitle: { type: String, default: 'No hay registros' }, emptyText: { type: String, default: '' }, rows: { type: Number, default: 4 },
});
defineEmits(['retry']);
</script>

<template>
  <div v-if="loading" class="state" aria-busy="true" aria-live="polite">
    <span class="sr-only">Cargando…</span>
    <div v-for="n in rows" :key="n" class="skeleton" :style="{ width: (90 - n * 8) + '%' }"></div>
  </div>
  <div v-else-if="error" class="state" role="alert">
    <span class="icon" aria-hidden="true">⚠️</span>
    <strong>No se pudo cargar la información.</strong>
    <p class="muted" style="margin:0">{{ error.message }}<template v-if="error.requestId"> · Código {{ error.requestId }}</template></p>
    <button class="btn btn-primary" type="button" @click="$emit('retry')">Reintentar</button>
  </div>
  <div v-else-if="empty" class="state">
    <span class="icon" aria-hidden="true">🍾</span>
    <strong>{{ emptyTitle }}</strong>
    <p v-if="emptyText" class="muted" style="margin:0">{{ emptyText }}</p>
    <slot name="empty-action" />
  </div>
  <slot v-else />
</template>
