<script setup>
import { feedback, dismiss } from '../composables/useFeedback.js';
</script>

<template>
  <div class="toasts" role="status" aria-live="polite" aria-atomic="false">
    <div v-for="t in feedback.toasts" :key="t.id" class="toast show" :class="t.tone">
      <div class="d-flex align-items-start gap-2">
        <div class="toast-body flex-grow-1">{{ t.message }}</div>
        <button class="btn-close m-2" type="button" aria-label="Cerrar aviso" @click="dismiss(t.id)"></button>
      </div>
    </div>
  </div>
</template>
