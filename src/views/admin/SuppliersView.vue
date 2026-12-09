<script setup>
// Proveedores reales: alta, edición, contactos y baja segura (si tiene productos o compras se desactiva y conserva su historial).
import { ref } from 'vue';
import DataState from '../../components/DataState.vue';
import PagerNav from '../../components/PagerNav.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import ModalDialog from '../../components/ModalDialog.vue';
import FormField from '../../components/FormField.vue';
import { api } from '../../services/api.js';
import { useListQuery } from '../../composables/useListQuery.js';
import { useForm } from '../../composables/useForm.js';
import { useOptions, invalidateOptions } from '../../composables/useOptions.js';
import { confirmAction, notify } from '../../composables/useFeedback.js';

const list = useListQuery(params => api.get('/admin/proveedores', params), { defaults: { q: '', estado: '' }, pageSize: 20 });
const terms = useOptions('condiciones_pago');
const editing = ref(null);
const blank = { razon_social: '', identificacion_fiscal: '', id_condicion_pago: '', activo: true };
const form = useForm(blank, {
  validate: v => ({
    ...(v.razon_social.trim().length < 3 ? { razon_social: 'Escribe la razón social (3 a 180 caracteres).' } : {}),
    ...(!/^[A-Za-z0-9-]{5,30}$/.test(v.identificacion_fiscal.trim()) ? { identificacion_fiscal: 'RUC o identificación de 5 a 30 caracteres, sin espacios.' } : {}),
    ...(!v.id_condicion_pago ? { id_condicion_pago: 'Elige la condición de pago.' } : {}),
  }),
});
const contact = useForm({ nombre: '', telefono: '', correo: '' }, {
  validate: v => ({ ...(v.nombre.trim().length < 3 ? { nombre: 'Escribe el nombre del contacto.' } : {}), ...(v.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.correo) ? { correo: 'Correo inválido.' } : {}) }),
});
function open(row = null) {
  editing.value = row || {};
  form.reset(row ? { razon_social: row.razon_social, identificacion_fiscal: row.identificacion_fiscal, id_condicion_pago: row.id_condicion_pago, activo: row.activo } : blank);
  contact.reset({ nombre: '', telefono: '', correo: '' });
}
async function save() {
  const r = await form.submit(async v => {
    const data = { razon_social: v.razon_social.trim(), identificacion_fiscal: v.identificacion_fiscal.trim(), id_condicion_pago: v.id_condicion_pago, activo: v.activo };
    return editing.value.id_proveedor
      ? (await api.patch('/admin/proveedor', { key: { id_proveedor: editing.value.id_proveedor }, data })).data
      : (await api.post('/admin/proveedor', data)).data;
  });
  if (!r) return;
  invalidateOptions('proveedores');
  notify(`Proveedor ${r.razon_social} guardado. Ya aparece en los selectores de productos y compras.`);
  editing.value = null; list.retry();
}
async function addContact() {
  const r = await contact.submit(async v => (await api.post('/admin/contacto_proveedor', { id_proveedor: editing.value.id_proveedor, nombre: v.nombre.trim(), telefono: v.telefono || null, correo: v.correo || null })).data);
  if (!r) return;
  editing.value.contactos = [...(editing.value.contactos || []), { ...r, id_contacto_proveedor: String(r.id_contacto_proveedor) }];
  contact.reset({ nombre: '', telefono: '', correo: '' }); list.retry();
}
async function remove(row) {
  const ok = await confirmAction({ title: `Eliminar ${row.razon_social}`, message: row.productos || row.compras ? `Tiene ${row.productos} productos y ${row.compras} compras: se desactivará para conservar el historial y dejará de ofrecerse en selectores nuevos.` : 'No tiene productos ni compras: se eliminará definitivamente.', confirmLabel: row.productos || row.compras ? 'Desactivar' : 'Eliminar' });
  if (!ok) return;
  try { const { data } = await api.del('/admin/proveedores/' + row.id_proveedor); invalidateOptions('proveedores'); notify(data.mensaje, data.accion === 'desactivado' ? 'warn' : 'ok'); list.retry(); }
  catch (e) { notify(e.message, 'danger'); }
}
</script>

<template>
  <div class="page-head"><div><h1>Proveedores</h1><p>Quién nos vende cada producto. Un proveedor con historial no se borra: se desactiva.</p></div><button class="btn btn-primary" type="button" @click="open()">+ Nuevo proveedor</button></div>
  <form class="toolbar" role="search" @submit.prevent="list.apply()">
    <div class="field wide"><label for="s-q">Buscar</label><input id="s-q" v-model="list.filters.q" class="form-control" type="search" placeholder="Razón social o RUC" @input="list.search()"></div>
    <div class="field"><label for="s-e">Estado</label><select id="s-e" v-model="list.filters.estado" class="form-select" @change="list.apply()"><option value="">Todos</option><option value="activos">Activos</option><option value="inactivos">Inactivos</option></select></div>
  </form>
  <DataState :loading="list.loading.value" :error="list.error.value" :empty="!list.data.value.length" empty-title="Sin proveedores." @retry="list.retry()">
    <div class="table-responsive table-wrap">
      <table class="table table-hover align-middle data responsive">
        <caption class="visually-hidden">Proveedores</caption>
        <thead><tr><th>Proveedor</th><th>Condición de pago</th><th>Contactos</th><th class="num">Productos</th><th class="num">Compras</th><th>Estado</th><th><span class="visually-hidden">Acciones</span></th></tr></thead>
        <tbody>
          <tr v-for="s in list.data.value" :key="s.id_proveedor" :class="{ 'is-muted': !s.activo }">
            <td data-label="Proveedor"><strong>{{ s.razon_social }}</strong><br><span class="text-body-secondary small">{{ s.identificacion_fiscal }}</span></td>
            <td data-label="Condición">{{ s.condicion_pago }}</td>
            <td data-label="Contactos" class="small">{{ s.contactos.map(c => c.nombre + (c.telefono ? ' · ' + c.telefono : '')).join(', ') || '—' }}</td>
            <td class="num" data-label="Productos"><RouterLink :to="{ path: '/admin/productos', query: { proveedor: s.id_proveedor } }">{{ s.productos }}</RouterLink></td>
            <td class="num" data-label="Compras">{{ s.compras }}</td>
            <td data-label="Estado"><StatusBadge :tone="s.activo ? 'ok' : 'muted'" :label="s.activo ? 'Activo' : 'Inactivo'" /></td>
            <td><div class="d-flex flex-wrap align-items-center gap-2" style="flex-wrap:nowrap"><button class="btn btn-sm btn-outline-secondary" type="button" @click="open(s)">Editar<span class="visually-hidden"> {{ s.razon_social }}</span></button><button v-if="s.activo" class="btn btn-sm btn-ghost" type="button" @click="remove(s)">Eliminar<span class="visually-hidden"> {{ s.razon_social }}</span></button></div></td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :page="list.page.value" :pages="list.pages.value" :total="list.total.value" label="proveedores" @go="list.goTo" />
  </DataState>

  <ModalDialog :open="!!editing" :title="editing?.id_proveedor ? 'Editar proveedor' : 'Nuevo proveedor'" wide @close="editing = null">
    <form v-if="editing" class="vstack gap-3" novalidate @submit.prevent="save">
      <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
      <div class="grid-2">
        <FormField id="s-rs" v-slot="{ attrs }" label="Razón social" :error="form.errors.razon_social" required><input v-bind="attrs" v-model="form.values.razon_social" class="form-control" maxlength="180"></FormField>
        <FormField id="s-ruc" v-slot="{ attrs }" label="RUC / identificación fiscal" :error="form.errors.identificacion_fiscal" required><input v-bind="attrs" v-model="form.values.identificacion_fiscal" class="form-control" maxlength="30"></FormField>
        <FormField id="s-cp" v-slot="{ attrs }" label="Condición de pago" :error="form.errors.id_condicion_pago" required>
          <select v-bind="attrs" v-model="form.values.id_condicion_pago" class="form-select"><option value="">Selecciona…</option><option v-for="t in terms.items.value" :key="t.value" :value="t.value">{{ t.label }}</option></select>
        </FormField>
        <label class="check" style="align-self:end"><input v-model="form.values.activo" class="form-check-input" type="checkbox"> Proveedor activo</label>
      </div>
      <p v-if="!editing.id_proveedor" class="text-body-secondary small" style="margin:0">Después de guardarlo podrás agregar sus contactos con «Editar».</p>
      <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end"><button class="btn btn-outline-secondary" type="button" @click="editing = null">Cancelar</button><button class="btn btn-primary" type="submit" :disabled="form.submitting.value">Guardar proveedor</button></div>
    </form>
    <section v-if="editing?.id_proveedor" class="vstack gap-3" style="border-top:1.5px solid var(--edge);padding-top:12px">
      <h3>Contactos</h3>
      <ul class="small"><li v-for="c in editing.contactos" :key="c.id_contacto_proveedor">{{ c.nombre }} · {{ c.telefono || 'sin teléfono' }} · {{ c.correo || 'sin correo' }}</li><li v-if="!editing.contactos?.length" class="text-body-secondary">Sin contactos.</li></ul>
      <form class="grid-3" style="align-items:end" novalidate @submit.prevent="addContact">
        <FormField id="c-n" v-slot="{ attrs }" label="Nombre" :error="contact.errors.nombre" required><input v-bind="attrs" v-model="contact.values.nombre" class="form-control" maxlength="160"></FormField>
        <FormField id="c-t" v-slot="{ attrs }" label="Teléfono" :error="contact.errors.telefono"><input v-bind="attrs" v-model="contact.values.telefono" class="form-control" type="tel" maxlength="30"></FormField>
        <FormField id="c-c" v-slot="{ attrs }" label="Correo" :error="contact.errors.correo"><input v-bind="attrs" v-model="contact.values.correo" class="form-control" type="email" maxlength="254"></FormField>
        <p v-if="contact.formError.value" class="invalid-feedback field-error">{{ contact.formError.value }}</p>
        <button class="btn btn-sm btn-outline-secondary" type="submit" :disabled="contact.submitting.value">+ Agregar contacto</button>
      </form>
    </section>
  </ModalDialog>
</template>
