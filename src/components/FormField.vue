<script setup>
// Etiqueta, ayuda y error asociados al control mediante aria-describedby / aria-invalid.
import { computed } from 'vue';
const props = defineProps({ id: { type: String, required: true }, label: { type: String, required: true }, error: { type: String, default: '' }, hint: { type: String, default: '' }, required: Boolean });
const describedby = computed(() => [props.hint && props.id + '-hint', props.error && props.id + '-error'].filter(Boolean).join(' ') || undefined);
const attrs = computed(() => ({ id: props.id, 'aria-describedby': describedby.value, 'aria-invalid': props.error ? 'true' : 'false', required: props.required || undefined }));
</script>

<template>
  <div class="field">
    <label class="form-label mb-0" :for="id">{{ label }} <span v-if="required" class="req" aria-hidden="true">*</span></label>
    <slot :attrs="attrs" />
    <span v-if="hint" :id="id + '-hint'" class="form-text hint">{{ hint }}</span>
    <span v-if="error" :id="id + '-error'" class="invalid-feedback field-error">{{ error }}</span>
  </div>
</template>
