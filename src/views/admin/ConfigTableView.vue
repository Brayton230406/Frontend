<script setup>
// Editor genérico de catálogos secundarios: nombres de negocio en lugar de IDs, búsqueda, paginación,
// errores por campo y confirmación antes de eliminar. Las sesiones solo se revocan (operación trazable).
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import DataState from '../../components/DataState.vue';
import PagerNav from '../../components/PagerNav.vue';
import ModalDialog from '../../components/ModalDialog.vue';
import FormField from '../../components/FormField.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import { listConfig, listTable, listUsers, createConfig, updateConfig, createRow, updateRow, deleteRow, revokeSession } from '../../services/config.service.js';
import { useAsync } from '../../composables/useAsync.js';
import { useForm } from '../../composables/useForm.js';
import { useOptions, invalidateOptions } from '../../composables/useOptions.js';
import { confirmAction, notify } from '../../composables/useFeedback.js';
import { configTables, toPayload, validateConfig, codeFromName, nextSequence } from '../../lib/config-tables.js';
import { formatDateTime } from '../../lib/format.js';

const route = useRoute();
const spec = computed(() => configTables[route.params.tabla]);
const page = ref(1);
const size = 50;
const query = ref('');
const rows = useAsync(async () => {
  if (!spec.value) return [];
  if (spec.value.source === 'ext') return await listConfig(route.params.tabla);
  return listTable(route.params.tabla, { limit: size, offset: (page.value - 1) * size });
}, { initial: [] });
watch(() => route.params.tabla, () => { page.value = 1; query.value = ''; rows.run(); });
watch(page, () => rows.run());
const total = computed(() => rows.meta.value?.total ?? rows.data.value.length);

// Nombres de negocio para claves foráneas.
const refLists = {};
const users = useAsync(async () => (spec.value?.columns.some(c => c.options === 'usuarios') ? (await listUsers()).map(u => ({ value: String(u.id_usuario), label: `${u.nombre_usuario} · ${u.nombre}` })) : []), { initial: [] });
function refOptions(name) {
  if (name === 'usuarios') return users.data.value;
  refLists[name] ||= useOptions(name);
  return refLists[name].items.value;
}
const label = (c, value) => {
  if (value === null || value === undefined || value === '') return '—';
  if (c.type === 'ref') return refOptions(c.options).find(o => String(o.value) === String(value))?.label || `#${value}`;
  if (c.type === 'bool') return value ? 'Sí' : 'No';
  if (c.type === 'datetime') return formatDateTime(value);
  if (c.choices) return c.choices.find(([v]) => String(v) === String(value))?.[1] || value;
  return value;
};
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return rows.data.value;
  return rows.data.value.filter(r => spec.value.columns.some(c => String(label(c, r[c.name])).toLowerCase().includes(q)));
});

// Códigos que el usuario no tiene que inventar: se generan solos al crear y no cambian al editar.
const creating = computed(() => editing.value && !editing.value[spec.value?.key]);
function autoValue(c) {
  if (c.auto === 'nombre') return codeFromName(form.values.nombre, rows.data.value.map(r => r[c.name]));
  if (c.auto === 'secuencia') return nextSequence('UB-', refOptions('ubicaciones').map(o => o.codigo || o.label));
  return '';
}
const editing = ref(null);
const form = useForm({}, { validate: v => validateConfig(spec.value, v) });
function open(row = null) {
  editing.value = row || {};
  form.reset(Object.fromEntries(spec.value.columns.map(c => [c.name, row ? (c.type === 'bool' ? Boolean(row[c.name]) : row[c.name] ?? '') : (c.type === 'bool' ? c.name === 'activo' : '')]).map(([k, v]) => [k, typeof v === 'number' && !['cantidad', 'unidades', 'unidades_pack', 'dias_credito'].includes(k) ? String(v) : v])));
}
async function save() {
  const s = spec.value;
  const id = editing.value[s.key];
  if (!id) s.columns.filter(c => c.auto).forEach(c => { form.values[c.name] = autoValue(c); });
  const r = await form.submit(async v => {
    const data = toPayload(s, v);
    if (id) s.columns.filter(c => c.auto).forEach(c => delete data[c.name]);
    if (s.source === 'ext') {
      if (s.key === 'id_categoria') return await createConfig('categoria_config', { ...data, id_categoria: String(id) });
      return id ? await updateConfig(route.params.tabla, id, data) : await createConfig(route.params.tabla, data);
    }
    return id ? await updateRow(route.params.tabla, { [s.key]: String(id) }, data) : await createRow(route.params.tabla, data);
  });
  if (!r) return;
  invalidateOptions(s.option); invalidateOptions(route.params.tabla === 'motivo_ajuste' ? 'motivos' : route.params.tabla === 'empaque' ? 'empaques' : route.params.tabla === 'categoria_config' ? 'categorias' : undefined);
  notify('Guardado. Los selectores ya muestran el cambio.');
  editing.value = null; rows.run();
}
async function remove(row) {
  const s = spec.value;
  const name = row.nombre || row.codigo || '#' + row[s.key];
  if (!await confirmAction({ title: `Eliminar ${name}`, message: 'Si el registro está en uso por productos, compras o pedidos, el servidor rechazará la eliminación para no romper el historial; en ese caso desactívalo o reemplázalo.', confirmLabel: 'Eliminar' })) return;
  try { await deleteRow(route.params.tabla, { [s.key]: String(row[s.key]) }); invalidateOptions(s.option); notify(`${name} eliminado.`); rows.run(); }
  catch (e) { notify(e.message, 'danger', 9000); }
}
async function revoke(row) {
  if (!await confirmAction({ title: 'Revocar sesión', message: `La sesión de ${label(spec.value.columns[0], row.id_usuario)} dejará de funcionar de inmediato.`, confirmLabel: 'Revocar' })) return;
  try { await revokeSession(row.id_sesion); notify('Sesión revocada.'); rows.run(); } catch (e) { notify(e.message, 'danger'); }
}
const active = row => !row.revocada_en && new Date(row.expiracion) > new Date();
</script>

<template>
  <nav aria-label="Ruta"><ol class="breadcrumb"><li class="breadcrumb-item"><RouterLink to="/admin/configuracion">Configuración</RouterLink></li><li class="breadcrumb-item active" aria-current="page">{{ spec?.title || 'Desconocido' }}</li></ol></nav>
  <div v-if="!spec" class="card card-body state"><strong>Catálogo desconocido.</strong><RouterLink class="btn btn-outline-secondary" to="/admin/configuracion">Volver</RouterLink></div>
  <template v-else>
    <div class="page-head">
      <div><h1>{{ spec.title }}</h1><p v-if="spec.help">{{ spec.help }}</p></div>
      <button v-if="!spec.readonly && !spec.noCreate" class="btn btn-primary" type="button" @click="open()">+ Nuevo</button>
    </div>
    <div class="toolbar"><div class="field wide"><label for="cfg-q">Buscar en esta página</label><input id="cfg-q" v-model="query" class="form-control" type="search"></div></div>
    <DataState :loading="rows.loading.value" :error="rows.error.value" :empty="!filtered.length" empty-title="Sin registros." @retry="rows.retry()">
      <div class="table-responsive table-wrap">
        <table class="table table-hover align-middle data responsive">
          <caption class="visually-hidden">{{ spec.title }}</caption>
          <thead><tr><th v-for="c in spec.columns" :key="c.name">{{ c.label }}</th><th><span class="visually-hidden">Acciones</span></th></tr></thead>
          <tbody>
            <tr v-for="r in filtered" :key="r[spec.key]" :class="{ 'is-muted': r.activo === false || (route.params.tabla === 'sesion' && !active(r)) }">
              <td v-for="c in spec.columns" :key="c.name" :data-label="c.label">
                <StatusBadge v-if="c.type === 'bool'" :tone="r[c.name] ? 'ok' : 'muted'" :label="label(c, r[c.name])" />
                <template v-else>{{ label(c, r[c.name]) }}</template>
              </td>
              <td>
                <div class="d-flex flex-wrap align-items-center gap-2" style="flex-wrap:nowrap">
                  <button v-if="!spec.readonly" class="btn btn-sm btn-outline-secondary" type="button" @click="open(r)">Editar</button>
                  <button v-if="spec.source === 'generic' && !spec.readonly && !spec.noDelete" class="btn btn-sm btn-ghost" type="button" @click="remove(r)">Eliminar</button>
                  <button v-if="route.params.tabla === 'sesion' && active(r)" class="btn btn-sm btn-danger" type="button" @click="revoke(r)">Revocar</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PagerNav v-if="spec.source === 'generic'" :page="page" :pages="Math.max(1, Math.ceil(total / size))" :total="total" @go="n => page = n" />
    </DataState>
  </template>

  <ModalDialog :open="!!editing" :title="(editing && editing[spec?.key] ? 'Editar · ' : 'Nuevo · ') + (spec?.title || '')" @close="editing = null">
    <form v-if="editing" class="vstack gap-3" novalidate @submit.prevent="save">
      <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
      <template v-for="c in spec.columns" :key="c.name">
        <p v-if="c.readonly" class="small"><strong>{{ c.label }}:</strong> {{ label(c, editing[c.name]) }}</p>
        <p v-else-if="c.auto" class="small" style="margin:0"><strong>{{ c.label }}:</strong> {{ creating ? (autoValue(c) || 'se genera al escribir el nombre') : editing[c.name] }} <span class="text-body-secondary">· automático{{ creating ? '' : ', no cambia' }}</span>
          <span v-if="form.errors[c.name]" class="invalid-feedback field-error d-block">{{ form.errors[c.name] }}</span></p>
        <label v-else-if="c.type === 'bool'" class="check"><input v-model="form.values[c.name]" class="form-check-input" type="checkbox"> {{ c.label }}</label>
        <FormField v-else :id="'cfg-' + c.name" v-slot="{ attrs }" :label="c.label" :hint="c.hint" :error="form.errors[c.name]" :required="c.required">
          <select v-if="c.choices" v-bind="attrs" v-model="form.values[c.name]" class="form-select"><option v-for="[v, l] in c.choices" :key="v" :value="v">{{ l }}</option></select>
          <select v-else-if="c.type === 'ref'" v-bind="attrs" v-model="form.values[c.name]" class="form-select"><option value="">Selecciona…</option><option v-for="o in refOptions(c.options)" :key="o.value" :value="o.value">{{ o.label }}</option></select>
          <input v-else v-bind="attrs" v-model="form.values[c.name]" class="form-control" :type="c.type === 'number' ? 'number' : 'text'" :step="c.type === 'number' ? 'any' : undefined" :min="c.type === 'number' ? 0 : undefined">
        </FormField>
      </template>
      <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end"><button class="btn btn-outline-secondary" type="button" @click="editing = null">Cancelar</button><button class="btn btn-primary" type="submit" :disabled="form.submitting.value">Guardar</button></div>
    </form>
  </ModalDialog>
</template>
