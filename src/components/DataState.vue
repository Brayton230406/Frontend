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
    <span class="visually-hidden">Cargando…</span>
    <p class="placeholder-glow w-100 vstack gap-2 m-0"><span v-for="n in rows" :key="n" class="placeholder rounded" :style="{ width: (90 - n * 8) + '%' }"></span></p>
  </div>
  <div v-else-if="error" class="state" role="alert">
    <span class="icon" aria-hidden="true">⚠️</span>
    <strong>No se pudo cargar la información.</strong>
    <p class="text-body-secondary" style="margin:0">{{ error.message }}<template v-if="error.requestId"> · Código {{ error.requestId }}</template></p>
    <button class="btn btn-primary" type="button" @click="$emit('retry')">Reintentar</button>
  </div>
  <div v-else-if="empty" class="state">
    <span class="icon" aria-hidden="true">🍾</span>
    <strong>{{ emptyTitle }}</strong>
    <p v-if="emptyText" class="text-body-secondary" style="margin:0">{{ emptyText }}</p>
    <slot name="empty-action" />
  </div>
  <slot v-else />
</template>
