<script setup>
// Flujo del proveedor: orden de compra → recepción por lote → entrada en el Kardex con costo → inventario disponible.
// El proveedor vende por empaques (six pack, jaba); el inventario guarda siempre la unidad mínima (botella).
// Al elegir proveedor y producto se proponen solos el empaque y el precio registrados; el lote nuevo recibe código automático.
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import DataState from '../../components/DataState.vue';
import PagerNav from '../../components/PagerNav.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import SearchSelect from '../../components/SearchSelect.vue';
import FormField from '../../components/FormField.vue';
import ModalDialog from '../../components/ModalDialog.vue';
import { listPurchases, registerPurchase, receivePurchase } from '../../services/purchases.service.js';
import { listSupplierProducts } from '../../services/suppliers.service.js';
import { listLots } from '../../services/products.service.js';
import { useListQuery } from '../../composables/useListQuery.js';
import { useForm } from '../../composables/useForm.js';
import { useOptions } from '../../composables/useOptions.js';
import { notify } from '../../composables/useFeedback.js';
import { uuid } from '../../lib/ids.js';
import { businessToday, formatMoney, formatNumber, formatDate, formatDateTime } from '../../lib/format.js';

const route = useRoute();
const today = businessToday();
const tab = ref('nueva');
const suppliers = useOptions('proveedores');
const products = useOptions('productos_simples');
const packs = useOptions('empaques');
const locations = useOptions('ubicaciones');
const list = useListQuery(listPurchases, { defaults: { q: '', estado: '' }, pageSize: 10 });
const line = (id_producto = '') => ({ id_producto, id_empaque: '', cantidad: 1, costo: '', origen: '', id_lote: '', lote: { fecha_ingreso: today, fecha_caducidad: '' } });
let requestKey = uuid();
const form = useForm({ id_proveedor: route.query.proveedor || '', modo: 'recibida', id_ubicacion: '', items: [line(route.query.producto || '')] }, { validate });

const packOf = id => packs.items.value.find(p => p.value === id);
const unitsPer = l => packOf(l.id_empaque)?.unidades || 1;
const unitsOf = l => unitsPer(l) * (Number(l.cantidad) || 0);
const total = computed(() => form.values.items.reduce((s, l) => s + Math.round(Number(l.costo || 0) * 100) * (Number(l.cantidad) || 0), 0) / 100);
const unitPackId = () => packs.items.value.find(p => Number(p.unidades) === 1)?.value || '';

// Productos que vende el proveedor elegido, con su empaque y último precio.
const catalog = ref([]);
const catalogLoading = ref(false);
const showAll = ref(false);
const relation = id => catalog.value.find(r => r.id_producto === id);
const productOptions = computed(() => {
  const all = products.items.value.filter(p => p.activo);
  if (showAll.value || !catalog.value.length) return all;
  const mine = new Set(catalog.value.map(r => r.id_producto));
  return all.filter(p => mine.has(p.value));
});
// Mientras llega la respuesta no se afirma que el proveedor no tenga productos; si el usuario cambia de proveedor
// antes de que responda la consulta anterior, esa respuesta vieja se descarta.
let catalogRequest = 0;
watch(() => form.values.id_proveedor, async id => {
  const request = ++catalogRequest;
  catalog.value = []; showAll.value = false;
  if (!id) { catalogLoading.value = false; return; }
  catalogLoading.value = true;
  let rows = [];
  try { rows = await listSupplierProducts(id); } catch { rows = []; }
  if (request !== catalogRequest) return;
  catalog.value = rows;
  catalogLoading.value = false;
  form.values.items.forEach(proposePrice);
}, { immediate: true });

/** Propone empaque y precio según lo registrado para ese proveedor; el usuario puede cambiarlos. */
function proposePrice(l) {
  const r = relation(l.id_producto);
  if (!l.id_producto) { l.origen = ''; return; }
  if (r?.id_empaque) { l.id_empaque = r.id_empaque; l.costo = r.costo_empaque; l.origen = 'registrado'; }
  else if (r?.costo_unitario) { l.id_empaque = l.id_empaque || unitPackId(); l.costo = (Number(r.costo_unitario) * unitsPer(l)).toFixed(2); l.origen = 'registrado'; }
  else { l.origen = 'nuevo'; }
}
/** Al cambiar el empaque a mano, recalcula el precio desde el costo por botella conocido. */
function packChanged(l) {
  const r = relation(l.id_producto);
  if (r?.id_empaque === l.id_empaque) l.costo = r.costo_empaque;
  else if (r?.costo_unitario) l.costo = (Number(r.costo_unitario) * unitsPer(l)).toFixed(2);
}

// Lotes existentes de cada producto (para sumar mercadería a un lote que ya está en bodega).
const lotsByProduct = ref({});
async function loadLots(productId) {
  if (!productId || lotsByProduct.value[productId]) return;
  try { lotsByProduct.value = { ...lotsByProduct.value, [productId]: await listLots(productId) }; } catch { /* sin lotes: solo lote nuevo */ }
}
const lotsFor = productId => (lotsByProduct.value[productId] || []).filter(l => !l.vencido);
const lotLabel = l => `${l.codigo_lote} · ${l.fecha_caducidad ? 'vence ' + formatDate(l.fecha_caducidad) : 'sin caducidad'} · ${formatNumber(l.cantidad)} en bodega`;
function productChanged(l) { l.id_lote = ''; proposePrice(l); loadLots(l.id_producto); }
const requiresExpiry = l => relation(l.id_producto)?.requiere_caducidad === true;
if (route.query.producto) loadLots(route.query.producto);

function validate(v) {
  const e = {};
  if (!v.id_proveedor) e.id_proveedor = 'Elige el proveedor.';
  if (v.modo === 'recibida' && !v.id_ubicacion) e.id_ubicacion = 'Elige dónde se guarda la mercadería.';
  const seen = new Set();
  v.items.forEach((l, i) => {
    if (!l.id_producto) e[`items.${i}.id_producto`] = 'Elige el producto.';
    else if (seen.has(l.id_producto)) e[`items.${i}.id_producto`] = 'Agrupa el mismo producto en una línea.';
    seen.add(l.id_producto);
    if (!l.id_empaque) e[`items.${i}.id_empaque`] = 'Elige cómo viene (unidad, six pack, jaba…).';
    if (!Number.isInteger(Number(l.cantidad)) || Number(l.cantidad) < 1) e[`items.${i}.cantidad`] = 'Empaques enteros mayores que cero.';
    if (!/^\d{1,14}(\.\d{1,2})?$/.test(String(l.costo))) e[`items.${i}.costo`] = 'Costo en USD con hasta 2 decimales.';
    if (v.modo === 'recibida' && !l.id_lote) {
      if (l.lote.fecha_ingreso > today) e[`items.${i}.ingreso`] = 'El ingreso no puede ser futuro.';
      if (l.lote.fecha_caducidad && l.lote.fecha_caducidad <= today) e[`items.${i}.caducidad`] = 'No se recibe mercadería vencida.';
      if (requiresExpiry(l) && !l.lote.fecha_caducidad) e[`items.${i}.caducidad`] = 'Este producto exige fecha de caducidad.';
    }
  });
  return e;
}
const lotPayload = l => l.id_lote ? { id_lote: l.id_lote } : { lote: { codigo_lote: null, fecha_ingreso: l.lote.fecha_ingreso, fecha_caducidad: l.lote.fecha_caducidad || null } };
async function submit() {
  const v = form.values;
  const r = await form.submit(async () => registerPurchase({
    solicitud: requestKey, id_proveedor: v.id_proveedor, solo_orden: v.modo === 'orden', id_ubicacion: v.modo === 'recibida' ? v.id_ubicacion : undefined,
    items: v.items.map(l => ({
      id_producto: l.id_producto, cantidad: Number(l.cantidad), costo: String(l.costo), unidades_por_compra: unitsPer(l), id_empaque: l.id_empaque,
      ...(v.modo === 'recibida' ? lotPayload(l) : {}),
    })),
  }));
  if (!r) return;
  notify(v.modo === 'orden' ? `Orden de compra #${r.id_compra} registrada. Recíbela cuando llegue la mercadería.` : 'Compra recibida: el lote, el stock y el Kardex ya se actualizaron.');
  requestKey = uuid();
  lotsByProduct.value = {};
  form.reset({ id_proveedor: v.id_proveedor, modo: v.modo, id_ubicacion: v.id_ubicacion, items: [line()] });
  catalog.value = await listSupplierProducts(v.id_proveedor).catch(() => catalog.value);
  tab.value = 'ordenes'; list.retry();
}

// Recepción de una orden confirmada o parcial.
const receiving = ref(null);
let receiveKey = null;
const receipt = useForm({ id_ubicacion: '', referencia: '', items: [] });
function openReceipt(p) {
  receiving.value = p; receiveKey = uuid();
  const pending = p.lineas.filter(l => l.cantidad > l.recibido);
  pending.forEach(l => loadLots(l.id_producto));
  receipt.reset({ id_ubicacion: '', referencia: '', items: pending.map(l => ({ ...l, recibir: l.cantidad - l.recibido, id_lote: '', lote: { fecha_ingreso: today, fecha_caducidad: '' } })) });
}
async function receive() {
  const v = receipt.values;
  const missing = {};
  if (!v.id_ubicacion) missing.id_ubicacion = 'Elige la ubicación.';
  v.items.forEach((l, i) => { if (l.requiere_caducidad && Number(l.recibir) > 0 && !l.id_lote && !l.lote.fecha_caducidad) missing[`items.${i}.caducidad`] = 'Este producto exige caducidad.'; });
  if (Object.keys(missing).length) { receipt.setErrors(missing); receipt.formError.value = 'Revisa los campos marcados.'; return; }
  const r = await receipt.submit(async () => receivePurchase({
    id_compra: receiving.value.id_compra, id_ubicacion: v.id_ubicacion, referencia: v.referencia || `Recepción orden ${receiving.value.id_compra} · ${receiveKey.slice(0, 8)}`,
    items: v.items.filter(l => Number(l.recibir) > 0).map(l => ({ id_detalle_compra: l.id_detalle_compra, cantidad: String(l.recibir), ...lotPayload(l) })),
  }));
  if (!r) return;
  notify(`Orden #${receiving.value.id_compra} recibida. Revisa la entrada con costo en el Kardex.`);
  lotsByProduct.value = {};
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
      <p v-if="form.values.id_proveedor && catalogLoading" class="small text-body-secondary" role="status" style="margin:0">Cargando los productos de este proveedor…</p>
      <p v-else-if="form.values.id_proveedor && catalog.length" class="small text-body-secondary" style="margin:0">
        Se muestran los {{ catalog.length }} productos que vende este proveedor.
        <label class="check d-inline-flex" style="margin-left:8px"><input v-model="showAll" class="form-check-input" type="checkbox"> Ver todos los productos</label>
      </p>
      <p v-else-if="form.values.id_proveedor" class="small text-body-secondary" style="margin:0">Este proveedor aún no tiene productos registrados: elige cualquiera y escribe el precio; se recordará para la próxima compra.</p>
      <div v-for="(l, i) in form.values.items" :key="i" class="card card-body vstack gap-3" style="box-shadow:none">
        <div class="grid-3" style="align-items:end">
          <FormField :id="'pu-p' + i" v-slot="{ attrs }" label="Producto (unidad mínima)" :error="form.errors[`items.${i}.id_producto`]" required>
            <SearchSelect :id="attrs.id" v-model="l.id_producto" :options="productOptions" :invalid="!!form.errors[`items.${i}.id_producto`]" @update:model-value="productChanged(l)" />
          </FormField>
          <FormField :id="'pu-e' + i" v-slot="{ attrs }" label="¿Cómo viene?" hint="Six pack, jaba… se desglosa en botellas." :error="form.errors[`items.${i}.id_empaque`]" required>
            <select v-bind="attrs" v-model="l.id_empaque" class="form-select" @change="packChanged(l)"><option value="">Elige el empaque…</option><option v-for="p in packs.items.value.filter(x => x.activo)" :key="p.value" :value="p.value">{{ p.label }}</option></select>
          </FormField>
          <FormField :id="'pu-c' + i" v-slot="{ attrs }" label="Cantidad de empaques" :error="form.errors[`items.${i}.cantidad`]" required>
            <input v-bind="attrs" v-model.number="l.cantidad" class="form-control" type="number" min="1" step="1" inputmode="numeric">
          </FormField>
          <FormField :id="'pu-k' + i" v-slot="{ attrs }" :label="`Precio por ${unitsPer(l) > 1 ? 'empaque' : 'unidad'} (USD)`" :hint="l.origen === 'registrado' ? 'Precio registrado con este proveedor; cámbialo si subió o bajó.' : l.origen === 'nuevo' ? 'Primera compra de este producto a este proveedor.' : ''" :error="form.errors[`items.${i}.costo`]" required>
            <input v-bind="attrs" v-model="l.costo" class="form-control" type="number" min="0" step="0.01" inputmode="decimal">
          </FormField>
          <template v-if="form.values.modo === 'recibida'">
            <FormField :id="'pu-l' + i" v-slot="{ attrs }" label="Lote" :hint="l.id_lote ? 'Se suma al lote que ya está en bodega.' : 'El código se genera solo (L-fecha-número).'">
              <select v-bind="attrs" v-model="l.id_lote" class="form-select">
                <option value="">Lote nuevo (automático)</option>
                <option v-for="x in lotsFor(l.id_producto)" :key="x.id_lote" :value="x.id_lote">{{ lotLabel(x) }}</option>
              </select>
            </FormField>
            <template v-if="!l.id_lote">
              <FormField :id="'pu-i' + i" v-slot="{ attrs }" label="Fecha de ingreso" :error="form.errors[`items.${i}.ingreso`]" required><input v-bind="attrs" v-model="l.lote.fecha_ingreso" class="form-control" type="date" :max="today"></FormField>
              <FormField :id="'pu-v' + i" v-slot="{ attrs }" label="Caducidad" :hint="requiresExpiry(l) ? 'Obligatoria para este producto.' : 'Opcional.'" :error="form.errors[`items.${i}.caducidad`]" :required="requiresExpiry(l)"><input v-bind="attrs" v-model="l.lote.fecha_caducidad" class="form-control" type="date" :min="today"></FormField>
            </template>
          </template>
        </div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 small"><span class="text-body-secondary">Entrarán <strong>{{ formatNumber(unitsOf(l)) }}</strong> botellas a {{ formatMoney((Number(l.costo) || 0) / unitsPer(l)) }} c/u.</span>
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
        <FormField :id="'rc-l' + i" v-slot="{ attrs }" label="Lote" :hint="l.id_lote ? 'Se suma al lote existente.' : 'Código automático.'">
          <select v-bind="attrs" v-model="l.id_lote" class="form-select">
            <option value="">Lote nuevo (automático)</option>
            <option v-for="x in lotsFor(l.id_producto)" :key="x.id_lote" :value="x.id_lote">{{ lotLabel(x) }}</option>
          </select>
        </FormField>
        <FormField v-if="!l.id_lote" :id="'rc-v' + i" v-slot="{ attrs }" label="Caducidad" :error="receipt.errors[`items.${i}.caducidad`]" :required="l.requiere_caducidad"><input v-bind="attrs" v-model="l.lote.fecha_caducidad" class="form-control" type="date" :min="today"></FormField>
      </div>
      <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end"><button class="btn btn-outline-secondary" type="button" @click="receiving = null">Cancelar</button><button class="btn btn-primary" type="submit" :disabled="receipt.submitting.value">Registrar recepción</button></div>
    </form>
  </ModalDialog>
</template>
