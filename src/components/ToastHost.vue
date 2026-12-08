<script setup>
import { feedback, dismiss } from '../composables/useFeedback.js';
</script>

<template>
  <div class="toasts" role="status" aria-live="polite" aria-atomic="false">
    <div v-for="t in feedback.toasts" :key="t.id" class="toast" :class="t.tone">
      <span>{{ t.message }}</span>
      <button class="btn btn-ghost btn-sm" type="button" aria-label="Cerrar aviso" @click="dismiss(t.id)">×</button>
    </div>
  </div>
</template>
