<script setup>
// Diálogo nativo: atrapa el foco, Escape cierra y el foco vuelve al control que lo abrió.
import { ref, watch, onBeforeUnmount, nextTick } from 'vue';
const props = defineProps({ open: Boolean, title: { type: String, required: true }, wide: Boolean });
const emit = defineEmits(['close']);
const dialog = ref(null);
let opener = null;
watch(() => props.open, async open => {
  await nextTick();
  if (!dialog.value) return;
  if (open && !dialog.value.open) {
    opener = document.activeElement;
    dialog.value.showModal();
    dialog.value.querySelector('[autofocus], input, select, textarea, button:not(.modal-close)')?.focus();
  } else if (!open && dialog.value.open) {
    dialog.value.close();
    opener?.focus?.();
  }
}, { immediate: true });
onBeforeUnmount(() => dialog.value?.open && dialog.value.close());
</script>

<template>
  <dialog ref="dialog" class="app-dialog" :class="{ wide }" :aria-label="title" @cancel.prevent="emit('close')">
    <div class="dialog-body">
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <h2 style="margin:0">{{ title }}</h2>
        <button class="btn btn-ghost btn-sm modal-close" type="button" aria-label="Cerrar" @click="emit('close')">×</button>
      </div>
      <slot />
    </div>
  </dialog>
</template>
