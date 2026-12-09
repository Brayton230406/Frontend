<script setup>
// Flujo del proveedor: orden de compra → recepción por lote → entrada en el Kardex con costo → inventario disponible.
// El proveedor vende por empaques (six pack, jaba); el inventario guarda siempre la unidad mínima (botella).
import { ref, computed } from 'vue';
import DataState from '../../components/DataState.vue';
import PagerNav from '../../components/PagerNav.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import SearchSelect from '../../components/SearchSelect.vue';
import FormField from '../../components/FormField.vue';
import ModalDialog from '../../components/ModalDialog.vue';
import { api } from '../../services/api.js';
import { useListQuery } from '../../composables/useListQuery.js';
import { useForm } from '../../composables/useForm.js';
import { useOptions } from '../../composables/useOptions.js';
import { notify } from '../../composables/useFeedback.js';
import { uuid } from '../../lib/ids.js';
import { businessToday, formatMoney, formatNumber, formatDateTime } from '../../lib/format.js';

const today = businessToday();
const tab = ref('nueva');
const suppliers = useOptions('proveedores');
const products = useOptions('productos_simples');
const packs = useOptions('empaques');
const locations = useOptions('ubicaciones');
const list = useListQuery(params => api.get('/admin/compras', params), { defaults: { q: '', estado: '' }, pageSize: 10 });
const line = () => ({ id_producto: '', id_empaque: '', cantidad: 1, costo: '', lote: { codigo_lote: '', fecha_ingreso: today, fecha_caducidad: '' } });
let requestKey = uuid();
const form = useForm({ id_proveedor: '', modo: 'recibida', id_ubicacion: '', items: [line()] }, { validate });
const unitsOf = l => (packs.items.value.find(p => p.value === l.id_empaque)?.unidades || 1) * (Number(l.cantidad) || 0);
const total = computed(() => form.values.items.reduce((s, l) => s + Math.round(Number(l.costo || 0) * 100) * (Number(l.cantidad) || 0), 0) / 100);

function validate(v) {
  const e = {};
  if (!v.id_proveedor) e.id_proveedor = 'Elige el proveedor.';
  if (v.modo === 'recibida' && !v.id_ubicacion) e.id_ubicacion = 'Elige dónde se guarda la mercadería.';
  const seen = new Set();
  v.items.forEach((l, i) => {
    if (!l.id_producto) e[`items.${i}.id_producto`] = 'Elige el producto.';
    else if (seen.has(l.id_producto)) e[`items.${i}.id_producto`] = 'Agrupa el mismo producto en una línea.';
    seen.add(l.id_producto);
    if (!Number.isInteger(Number(l.cantidad)) || Number(l.cantidad) < 1) e[`items.${i}.cantidad`] = 'Empaques enteros mayores que cero.';
    if (!/^\d{1,14}(\.\d{1,2})?$/.test(String(l.costo))) e[`items.${i}.costo`] = 'Costo en USD con hasta 2 decimales.';
    if (v.modo === 'recibida') {
      if (!l.lote.codigo_lote.trim()) e[`items.${i}.lote`] = 'Escribe el código de lote del proveedor.';
      if (l.lote.fecha_ingreso > today) e[`items.${i}.ingreso`] = 'El ingreso no puede ser futuro.';
      if (l.lote.fecha_caducidad && l.lote.fecha_caducidad <= today) e[`items.${i}.caducidad`] = 'No se recibe mercadería vencida.';
    }
  });
  return e;
}
async function submit() {
  const v = form.values;
  const r = await form.submit(async () => (await api.post('/admin/operaciones/compra-recibida', {
    solicitud: requestKey, id_proveedor: v.id_proveedor, solo_orden: v.modo === 'orden', id_ubicacion: v.modo === 'recibida' ? v.id_ubicacion : undefined,
    items: v.items.map(l => ({
      id_producto: l.id_producto, cantidad: Number(l.cantidad), costo: String(l.costo), unidades_por_compra: packs.items.value.find(p => p.value === l.id_empaque)?.unidades || 1,
      lote: v.modo === 'recibida' ? { codigo_lote: l.lote.codigo_lote.trim(), fecha_ingreso: l.lote.fecha_ingreso, fecha_caducidad: l.lote.fecha_caducidad || null } : undefined,
    })),
  })).data);
  if (!r) return;
  notify(v.modo === 'orden' ? `Orden de compra #${r.id_compra} registrada. Recíbela cuando llegue la mercadería.` : 'Compra recibida: el stock y el Kardex ya se actualizaron.');
  requestKey = uuid();
  form.reset({ id_proveedor: v.id_proveedor, modo: v.modo, id_ubicacion: v.id_ubicacion, items: [line()] });
  tab.value = 'ordenes'; list.retry();
}

// Recepción de una orden confirmada o parcial.
const receiving = ref(null);
let receiveKey = null;
const receipt = useForm({ id_ubicacion: '', referencia: '', items: [] });
function openReceipt(p) {
  receiving.value = p; receiveKey = uuid();
  receipt.reset({ id_ubicacion: '', referencia: '', items: p.lineas.filter(l => l.cantidad > l.recibido).map(l => ({ ...l, recibir: l.cantidad - l.recibido, lote: { codigo_lote: '', fecha_ingreso: today, fecha_caducidad: '' } })) });
}
async function receive() {
  const v = receipt.values;
  const missing = {};
  if (!v.id_ubicacion) missing.id_ubicacion = 'Elige la ubicación.';
  v.items.forEach((l, i) => { if (Number(l.recibir) > 0 && !l.lote.codigo_lote.trim()) missing[`items.${i}.lote`] = 'Código de lote obligatorio.'; if (l.requiere_caducidad && Number(l.recibir) > 0 && !l.lote.fecha_caducidad) missing[`items.${i}.caducidad`] = 'Este producto exige caducidad.'; });
  if (Object.keys(missing).length) { receipt.setErrors(missing); receipt.formError.value = 'Revisa los campos marcados.'; return; }
  const r = await receipt.submit(async () => (await api.post('/admin/operaciones/recibir', {
    id_compra: receiving.value.id_compra, id_ubicacion: v.id_ubicacion, referencia: v.referencia || `Recepción orden ${receiving.value.id_compra} · ${receiveKey.slice(0, 8)}`,
    items: v.items.filter(l => Number(l.recibir) > 0).map(l => ({ id_detalle_compra: l.id_detalle_compra, cantidad: String(l.recibir), lote: { codigo_lote: l.lote.codigo_lote.trim(), fecha_ingreso: l.lote.fecha_ingreso, fecha_caducidad: l.lote.fecha_caducidad || null } })),
  })).data);
  if (!r) return;
  notify(`Orden #${receiving.value.id_compra} recibida. Revisa la entrada con costo en el Kardex.`);
  receiving.value = null; list.retry();
}
const stateTone = s => ({ confirmada: 'warn', parcial: 'info', recibida: 'ok', anulada: 'muted', borrador: 'muted' }[s] || 'muted');
</script>

<template>
  <div class="page-head"><div><h1>Compras</h1><p>Orden de compra al proveedor → recepción por lote → entrada con costo en el Kardex → stock disponible.</p></div></div>
  <div class="nav nav-tabs" role="tablist" aria-label="Compras">
    <button id="tab-nueva" class="nav-link" :class="{ active: tab === 'nueva' }" role="tab" type="button" :aria-selected="tab === 'nueva'" aria-controls="panel-nueva" @click="tab = 'nueva'">Registrar compra</button>
    <button id="tab-ordenes" class="nav-link" :class="{ active: tab === 'ordenes' }" role="tab" type="button" :aria-selected="tab === 'ordenes'" aria-controls="panel-ordenes" @click="tab = 'ordenes'">Órdenes y recepciones</button>
  </div>

  <form v-show="tab === 'nueva'" id="panel-nueva" role="tabpanel" aria-labelledby="tab-nueva" class="vstack gap-3" novalidate @submit.prevent="submit">
    <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
    <fieldset class="grid-3">
      <legend>Proveedor y destino</legend>
      <FormField id="pu-prov" v-slot="{ attrs }" label="Proveedor" :error="form.errors.id_proveedor" required>
        <SearchSelect :id="attrs.id" v-model="form.values.id_proveedor" :options="suppliers.items.value.filter(s => s.activo)" :invalid="!!form.errors.id_proveedor" />
      </FormField>
      <div class="field"><span class="label">¿Qué registras?</span>
        <label class="check"><input v-model="form.values.modo" class="form-check-input" type="radio" value="recibida"> Mercadería recibida ahora</label>
        <label class="check"><input v-model="form.values.modo" class="form-check-input" type="radio" value="orden"> Solo la orden (se recibe después)</label>
      </div>
      <FormField v-if="form.values.modo === 'recibida'" id="pu-ubi" v-slot="{ attrs }" label="Ubicación de destino" :error="form.errors.id_ubicacion" required>
        <select v-bind="attrs" v-model="form.values.id_ubicacion" class="form-select"><option value="">Selecciona…</option><option v-for="o in locations.items.value" :key="o.value" :value="o.value">{{ o.label }}</option></select>
      </FormField>
    </fieldset>
    <fieldset class="vstack gap-3">
      <legend>Productos</legend>
      <div v-for="(l, i) in form.values.items" :key="i" class="card card-body vstack gap-3" style="box-shadow:none">
        <div class="grid-3" style="align-items:end">
          <FormField :id="'pu-p' + i" v-slot="{ attrs }" label="Producto (unidad mínima)" :error="form.errors[`items.${i}.id_producto`]" required>
            <SearchSelect :id="attrs.id" v-model="l.id_producto" :options="products.items.value.filter(p => p.activo)" :invalid="!!form.errors[`items.${i}.id_producto`]" />
          </FormField>
          <FormField :id="'pu-e' + i" v-slot="{ attrs }" label="Empaque del proveedor" hint="Six pack, jaba… se desglosa en unidades." :error="form.errors[`items.${i}.id_empaque`]">
            <select v-bind="attrs" v-model="l.id_empaque" class="form-select"><option value="">Unidad suelta (1)</option><option v-for="p in packs.items.value.filter(x => x.activo)" :key="p.value" :value="p.value">{{ p.label }}</option></select>
          </FormField>
          <FormField :id="'pu-c' + i" v-slot="{ attrs }" label="Cantidad de empaques" :error="form.errors[`items.${i}.cantidad`]" required>
            <input v-bind="attrs" v-model.number="l.cantidad" class="form-control" type="number" min="1" step="1" inputmode="numeric">
          </FormField>
          <FormField :id="'pu-k' + i" v-slot="{ attrs }" label="Costo por empaque (USD)" :error="form.errors[`items.${i}.costo`]" required>
            <input v-bind="attrs" v-model="l.costo" class="form-control" type="number" min="0" step="0.01" inputmode="decimal">
          </FormField>
          <template v-if="form.values.modo === 'recibida'">
            <FormField :id="'pu-l' + i" v-slot="{ attrs }" label="Lote" :error="form.errors[`items.${i}.lote`]" required><input v-bind="attrs" v-model="l.lote.codigo_lote" class="form-control" maxlength="80"></FormField>
            <FormField :id="'pu-i' + i" v-slot="{ attrs }" label="Fecha de ingreso" :error="form.errors[`items.${i}.ingreso`]" required><input v-bind="attrs" v-model="l.lote.fecha_ingreso" class="form-control" type="date" :max="today"></FormField>
            <FormField :id="'pu-v' + i" v-slot="{ attrs }" label="Caducidad" hint="Obligatoria en gaseosas, cervezas y cócteles." :error="form.errors[`items.${i}.caducidad`]"><input v-bind="attrs" v-model="l.lote.fecha_caducidad" class="form-control" type="date" :min="today"></FormField>
          </template>
        </div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 small"><span class="text-body-secondary">Entrarán <strong>{{ formatNumber(unitsOf(l)) }}</strong> unidades a {{ formatMoney((Number(l.costo) || 0) / ((packs.items.value.find(p => p.value === l.id_empaque)?.unidades) || 1)) }} c/u.</span>
          <button v-if="form.values.items.length > 1" class="btn btn-sm btn-ghost" type="button" @click="form.values.items.splice(i, 1)">Quitar línea</button></div>
      </div>
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3"><button class="btn btn-sm btn-outline-secondary" type="button" @click="form.values.items.push(line())">+ Agregar producto</button><strong>Total {{ formatMoney(total) }}</strong></div>
    </fieldset>
    <div class="form-actions"><button class="btn btn-primary" type="submit" :disabled="form.submitting.value">{{ form.submitting.value ? 'Registrando…' : form.values.modo === 'orden' ? 'Registrar orden de compra' : 'Registrar compra recibida' }}</button></div>
  </form>

  <section v-show="tab === 'ordenes'" id="panel-ordenes" role="tabpanel" aria-labelledby="tab-ordenes">
    <form class="toolbar" role="search" @submit.prevent="list.apply()">
      <div class="field wide"><label for="pu-q">Buscar</label><input id="pu-q" v-model="list.filters.q" class="form-control" type="search" placeholder="Proveedor o número" @input="list.search()"></div>
      <div class="field"><label for="pu-st">Estado</label><select id="pu-st" v-model="list.filters.estado" class="form-select" @change="list.apply()"><option value="">Todos</option><option value="confirmada">Por recibir</option><option value="parcial">Parcial</option><option value="recibida">Recibida</option></select></div>
    </form>
    <DataState :loading="list.loading.value" :error="list.error.value" :empty="!list.data.value.length" empty-title="Sin compras." @retry="list.retry()">
      <div class="vstack gap-3">
        <article v-for="p in list.data.value" :key="p.id_compra" class="card card-body">
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-3"><h3 style="margin:0">Compra #{{ p.id_compra }} · {{ p.proveedor }}</h3><div class="d-flex flex-wrap align-items-center gap-2"><StatusBadge :tone="stateTone(p.estado)" :label="p.estado" /><button v-if="['confirmada', 'parcial'].includes(p.estado)" class="btn btn-sm btn-primary" type="button" @click="openReceipt(p)">Recibir</button></div></div>
          <p class="text-body-secondary small">{{ formatDateTime(p.fecha) }} · total {{ formatMoney(p.total) }}</p>
          <table class="table table-hover align-middle data"><thead><tr><th>Producto</th><th class="num">Pedido</th><th class="num">Recibido</th><th class="num">Costo unitario</th></tr></thead>
            <tbody><tr v-for="l in p.lineas" :key="l.id_detalle_compra"><td>{{ l.producto }} <span class="text-body-secondary small">{{ l.sku }}</span></td><td class="num">{{ formatNumber(l.cantidad) }}</td><td class="num">{{ formatNumber(l.recibido) }}</td><td class="num">{{ formatMoney(l.costo_unitario) }}</td></tr></tbody></table>
        </article>
      </div>
      <PagerNav :page="list.page.value" :pages="list.pages.value" :total="list.total.value" label="compras" @go="list.goTo" />
    </DataState>
  </section>

  <ModalDialog :open="!!receiving" :title="receiving ? 'Recibir compra #' + receiving.id_compra : ''" wide @close="receiving = null">
    <form v-if="receiving" class="vstack gap-3" novalidate @submit.prevent="receive">
      <p v-if="receipt.formError.value" class="alert alert-danger" role="alert">{{ receipt.formError.value }}</p>
      <FormField id="rc-ubi" v-slot="{ attrs }" label="Ubicación" :error="receipt.errors.id_ubicacion" required>
        <select v-bind="attrs" v-model="receipt.values.id_ubicacion" class="form-select"><option value="">Selecciona…</option><option v-for="o in locations.items.value" :key="o.value" :value="o.value">{{ o.label }}</option></select>
      </FormField>
      <div v-for="(l, i) in receipt.values.items" :key="l.id_detalle_compra" class="grid-3" style="align-items:end;border-top:1px solid var(--edge);padding-top:8px">
        <FormField :id="'rc-q' + i" v-slot="{ attrs }" :label="`${l.producto} · pendiente ${l.cantidad - l.recibido}`" :error="receipt.errors[`items.${i}.cantidad`]"><input v-bind="attrs" v-model.number="l.recibir" class="form-control" type="number" min="0" :max="l.cantidad - l.recibido" step="any"></FormField>
        <FormField :id="'rc-l' + i" v-slot="{ attrs }" label="Lote" :error="receipt.errors[`items.${i}.lote`]" required><input v-bind="attrs" v-model="l.lote.codigo_lote" class="form-control" maxlength="80"></FormField>
        <FormField :id="'rc-v' + i" v-slot="{ attrs }" label="Caducidad" :error="receipt.errors[`items.${i}.caducidad`]" :required="l.requiere_caducidad"><input v-bind="attrs" v-model="l.lote.fecha_caducidad" class="form-control" type="date" :min="today"></FormField>
      </div>
      <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end"><button class="btn btn-outline-secondary" type="button" @click="receiving = null">Cancelar</button><button class="btn btn-primary" type="submit" :disabled="receipt.submitting.value">Registrar recepción</button></div>
    </form>
  </ModalDialog>
</template>
