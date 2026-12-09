<script setup>
import { ref, computed, watch } from 'vue';
import ModalDialog from './ModalDialog.vue';
import { feedback } from '../composables/useFeedback.js';
const typed = ref('');
const current = computed(() => feedback.confirm);
watch(current, () => { typed.value = ''; });
const canConfirm = computed(() => !current.value?.requireText || typed.value.trim() === current.value.requireText);
</script>

<template>
  <ModalDialog :open="!!current" :title="current?.title || ''" @close="current?.resolve(false)">
    <template v-if="current">
      <p style="white-space:pre-line">{{ current.message }}</p>
      <div v-if="current.requireText" class="field">
        <label for="confirm-text">Escribe <strong>{{ current.requireText }}</strong> para confirmar</label>
        <input id="confirm-text" v-model="typed" class="form-control" autocomplete="off">
      </div>
      <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end">
        <button class="btn btn-outline-secondary" type="button" autofocus @click="current.resolve(false)">Cancelar</button>
        <button class="btn" :class="current.tone === 'danger' ? 'btn-danger' : 'btn-primary'" type="button" :disabled="!canConfirm" @click="current.resolve(true)">{{ current.confirmLabel }}</button>
      </div>
    </template>
  </ModalDialog>
</template>
