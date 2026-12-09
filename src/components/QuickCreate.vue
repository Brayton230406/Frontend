<script setup>
// Alta rápida de un catálogo relacionado (marca, categoría, presentación, ubicación) sin salir del formulario.
// Al guardar se recarga el selector desde la API y se elige el registro nuevo.
import { ref } from 'vue';
import ModalDialog from './ModalDialog.vue';
import FormField from './FormField.vue';
import { api } from '../services/api.js';
import { countries } from '../lib/countries.js';
import { useForm } from '../composables/useForm.js';
import { useOptions, invalidateOptions } from '../composables/useOptions.js';
import { notify } from '../composables/useFeedback.js';

const props = defineProps({ table: { type: String, required: true }, label: { type: String, required: true }, optionName: { type: String, required: true } });
const emit = defineEmits(['created']);
const specs = {
  marca: { key: 'id_marca', fields: [{ name: 'nombre', label: 'Nombre de la marca', required: true }, { name: 'pais_origen', label: 'País de origen', choices: countries }] },
  categoria: { key: 'id_categoria', fields: [{ name: 'nombre', label: 'Nombre de la categoría', required: true }, { name: 'descripcion', label: 'Descripción' }] },
  presentacion: { key: 'id_presentacion', fields: [
    { name: 'nombre', label: 'Nombre (ej. Botella 750 ml)', required: true },
    { name: 'id_unidad_medida', label: 'Unidad de medida', required: true, options: 'unidades' },
    { name: 'cantidad', label: 'Contenido por unidad', required: true, type: 'number', hint: 'En la unidad elegida, ej. 750.' },
    { name: 'unidades_pack', label: 'Unidades por empaque', required: true, type: 'number', hint: '1 si se vende suelta; 6 para un six pack.' },
  ] },
  ubicacion: { key: 'id_ubicacion', fields: [{ name: 'id_almacen', label: 'Almacén', required: true, options: 'almacenes' }, { name: 'codigo', label: 'Código (ej. PERCHA-A1)', required: true }, { name: 'descripcion', label: 'Descripción' }] },
};
const spec = specs[props.table];
const open = ref(false);
// Solo se consultan los selectores que usa este catálogo.
const lists = Object.fromEntries(spec.fields.filter(f => f.options).map(f => [f.options, useOptions(f.options)]));
const initial = Object.fromEntries(spec.fields.map(f => [f.name, f.name === 'unidades_pack' ? 1 : '']));
const form = useForm(initial, {
  validate: v => Object.fromEntries(spec.fields.filter(f => f.required && (v[f.name] === '' || v[f.name] === null)).map(f => [f.name, 'Completa este campo.'])),
});
async function save() {
  const row = await form.submit(async v => {
    const data = Object.fromEntries(Object.entries(v).filter(([, value]) => value !== '').map(([k, value]) => [k, ['cantidad', 'unidades_pack'].includes(k) ? Number(value) : value]));
    return (await api.post('/admin/' + props.table, data)).data;
  });
  if (!row) return;
  invalidateOptions(props.optionName);
  notify(`${props.label} “${row.nombre || row.codigo}” creada y seleccionada.`);
  emit('created', String(row[spec.key]));
  form.reset(initial); open.value = false;
}
</script>

<template>
  <button class="btn btn-link small" type="button" @click="open = true">+ Crear {{ label.toLowerCase() }}</button>
  <ModalDialog :open="open" :title="'Nueva ' + label.toLowerCase()" @close="open = false">
    <form class="vstack gap-3" novalidate @submit.prevent="save">
      <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
      <FormField v-for="f in spec.fields" :id="'qc-' + table + '-' + f.name" :key="f.name" v-slot="{ attrs }" :label="f.label" :hint="f.hint" :error="form.errors[f.name]" :required="f.required">
        <select v-if="f.options" v-bind="attrs" v-model="form.values[f.name]" class="form-select">
          <option value="">Selecciona…</option>
          <option v-for="o in lists[f.options].items.value" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <select v-else-if="f.choices" v-bind="attrs" v-model="form.values[f.name]" class="form-select">
          <option value="">Sin especificar</option>
          <option v-for="[v, l] in f.choices" :key="v" :value="v">{{ l }}</option>
        </select>
        <input v-else v-bind="attrs" v-model="form.values[f.name]" class="form-control" :type="f.type || 'text'" :min="f.type === 'number' ? 0 : undefined" step="any">
      </FormField>
      <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end">
        <button class="btn btn-outline-secondary" type="button" @click="open = false">Cancelar</button>
        <button class="btn btn-primary" type="submit" :disabled="form.submitting.value">Guardar</button>
      </div>
    </form>
  </ModalDialog>
</template>
