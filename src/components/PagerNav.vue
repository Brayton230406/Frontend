<script setup>
defineProps({ page: { type: Number, required: true }, pages: { type: Number, required: true }, total: { type: Number, default: 0 }, label: { type: String, default: 'registros' } });
defineEmits(['go']);
</script>

<template>
  <nav class="pager" aria-label="Paginación">
    <span class="muted small" aria-live="polite">{{ total }} {{ label }} · página {{ page }} de {{ pages }}</span>
    <div class="row">
      <button class="btn btn-sm" type="button" :disabled="page <= 1" @click="$emit('go', page - 1)">← Anterior</button>
      <button class="btn btn-sm" type="button" :disabled="page >= pages" @click="$emit('go', page + 1)">Siguiente →</button>
    </div>
  </nav>
</template>
