<script setup>
// Buscador con lista (patrón combobox de WAI-ARIA): flechas, Enter para elegir, Escape para cerrar.
import { ref, computed, watch } from 'vue';
import { selectableOptions } from '../composables/useOptions.js';

const props = defineProps({
  modelValue: { type: [String, Number, null], default: null },
  options: { type: Array, default: () => [] },
  id: { type: String, required: true },
  placeholder: { type: String, default: 'Escribe para buscar…' },
  invalid: Boolean,
  describedby: { type: String, default: undefined },
  clearable: { type: Boolean, default: true },
  disabled: Boolean,
});
const emit = defineEmits(['update:modelValue', 'select']);
const query = ref('');
const open = ref(false);
const active = ref(0);
const visible = computed(() => selectableOptions(props.options, props.modelValue));
const selected = computed(() => visible.value.find(o => String(o.value) === String(props.modelValue)) || null);
const normalize = s => String(s).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
const matches = computed(() => {
  const q = normalize(query.value.trim());
  const list = q ? visible.value.filter(o => normalize(o.label).includes(q)) : visible.value;
  return list.slice(0, 50);
});
watch(selected, s => { if (!open.value) query.value = s?.label || ''; }, { immediate: true });
watch(matches, () => { active.value = 0; });

function choose(option) {
  emit('update:modelValue', option ? String(option.value) : null);
  emit('select', option || null);
  query.value = option?.label || '';
  open.value = false;
}
function onInput() { open.value = true; if (!query.value && props.clearable) choose(null); }
function onKey(event) {
  if (event.key === 'ArrowDown') { event.preventDefault(); open.value = true; active.value = Math.min(active.value + 1, matches.value.length - 1); }
  else if (event.key === 'ArrowUp') { event.preventDefault(); active.value = Math.max(active.value - 1, 0); }
  else if (event.key === 'Enter' && open.value) { event.preventDefault(); if (matches.value[active.value]) choose(matches.value[active.value]); }
  else if (event.key === 'Escape') { open.value = false; query.value = selected.value?.label || ''; }
}
function onBlur() { setTimeout(() => { open.value = false; query.value = selected.value?.label || ''; }, 150); }
</script>

<template>
  <div class="combo" style="position:relative">
    <input
      :id="id" v-model="query" class="form-control" type="text" role="combobox" autocomplete="off"
      :aria-expanded="open" :aria-controls="id + '-list'" aria-autocomplete="list"
      :aria-activedescendant="open && matches[active] ? id + '-opt-' + active : undefined"
      :aria-invalid="invalid ? 'true' : 'false'" :aria-describedby="describedby" :placeholder="placeholder" :disabled="disabled"
      @focus="open = true" @input="onInput" @keydown="onKey" @blur="onBlur"
    >
    <ul v-show="open" :id="id + '-list'" role="listbox" class="combo-list">
      <li v-if="!matches.length" class="text-body-secondary" role="option" aria-disabled="true">Sin coincidencias</li>
      <li
        v-for="(o, i) in matches" :id="id + '-opt-' + i" :key="o.value" role="option"
        :aria-selected="String(o.value) === String(modelValue)" :class="{ active: i === active }"
        @mousedown.prevent="choose(o)"
      >{{ o.label }}</li>
    </ul>
  </div>
</template>

<style scoped>
.combo-list { position: absolute; z-index: 40; left: 0; right: 0; top: calc(100% + 4px); max-height: 260px; overflow-y: auto; margin: 0; padding: 4px; list-style: none; background: var(--surface); border: 1.5px solid var(--edge); border-radius: 10px; box-shadow: var(--shadow); }
.combo-list li { padding: 8px 10px; border-radius: 8px; cursor: pointer; }
.combo-list li.active, .combo-list li:hover { background: color-mix(in srgb, var(--lime) 35%, transparent); }
.combo-list li[aria-selected='true'] { font-weight: 800; }
</style>
