<script setup>
// Inventario por lote: política efectiva, orden de salida, ajustes trazables (baja por caducidad, rotura, conteo…) y armado de cajas.
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SearchSelect from '../../components/SearchSelect.vue';
import DataState from '../../components/DataState.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import ModalDialog from '../../components/ModalDialog.vue';
import AdjustmentForm from '../../components/AdjustmentForm.vue';
import AssemblyForm from '../../components/AssemblyForm.vue';
import { api } from '../../services/api.js';
import { useAsync } from '../../composables/useAsync.js';
import { useOptions } from '../../composables/useOptions.js';
import { businessToday, formatDate, formatNumber } from '../../lib/format.js';
import { exitOrder, lotStatus } from '../../lib/inventory.js';
import { policyHelp } from '../../lib/catalog.js';

const route = useRoute();
const router = useRouter();
const today = businessToday();
const products = useOptions('productos');
const productId = ref(route.query.producto || null);
const product = useAsync(async () => productId.value ? (await api.get('/admin/productos/' + productId.value)).data : null);
const expired = useAsync(async () => (await api.get('/admin/productos', { estado: 'vencidos', limit: 50 })).data, { initial: [] });
watch(productId, id => { router.replace({ query: { ...route.query, producto: id || undefined } }); product.run(); });
const order = computed(() => product.data.value ? exitOrder(product.data.value.lotes, product.data.value.politica, today) : []);
const nextOut = computed(() => order.value[0]?.id_existencia);
const adjusting = ref(null);
const assembling = ref(false);
function openAdjust(lot = null) { adjusting.value = { lot }; }
async function done() { adjusting.value = null; assembling.value = false; await Promise.all([product.run(), expired.run()]); }
</script>

<template>
  <div class="page-head">
    <div><h1>Inventario por lote</h1><p>Elige un producto para ver sus lotes, la política de salida y registrar ajustes. Cada ajuste crea su movimiento en el Kardex en la misma transacción.</p></div>
  </div>

  <section v-if="expired.data.value.length" class="alert alert-warning" style="margin-bottom:16px" aria-labelledby="exp-title">
    <strong id="exp-title">Lotes vencidos con stock ({{ expired.data.value.length }} {{ expired.data.value.length === 1 ? 'producto' : 'productos' }})</strong>
    <span>Dalos de baja con el motivo “Caducidad” para que no cuenten como disponibles:</span>
    <div class="d-flex flex-wrap align-items-center gap-2">
      <button v-for="p in expired.data.value" :key="p.id_producto" class="btn btn-sm btn-outline-secondary" type="button" @click="productId = p.id_producto">{{ p.nombre }} · {{ formatNumber(p.vencido) }} u.</button>
    </div>
  </section>

  <div class="toolbar">
    <div class="field wide"><label for="inv-product">Producto</label><SearchSelect id="inv-product" v-model="productId" :options="products.items.value" placeholder="Busca por nombre o SKU…" /></div>
  </div>

  <DataState v-if="productId" :loading="product.loading.value" :error="product.error.value" @retry="product.retry()">
    <template v-if="product.data.value">
      <div class="grid-3" style="margin-bottom:16px">
        <div class="stat"><b>{{ formatNumber(product.data.value.disponible) }}</b><span>Disponible para vender</span></div>
        <div class="stat"><b>{{ formatNumber(product.data.value.reservado) }}</b><span>Reservado por pedidos</span></div>
        <div class="stat" :class="{ attention: product.data.value.vencido > 0 }"><b>{{ formatNumber(product.data.value.vencido) }}</b><span>Vencido en bodega</span></div>
        <div class="stat"><b>{{ product.data.value.politica }}</b><span>Política ({{ product.data.value.politica_origen === 'producto' ? 'propia del producto' : product.data.value.politica_origen === 'categoria' ? 'de la categoría ' + (product.data.value.politica_categoria || '') : 'regla general' }})</span></div>
      </div>
      <p class="alert alert-info small">{{ policyHelp[product.data.value.politica] }} <RouterLink :to="{ name: 'admin-producto', params: { id: productId } }">Cambiar en el producto</RouterLink></p>

      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3" style="margin:16px 0 8px">
        <h2 style="margin:0">{{ product.data.value.nombre }}</h2>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <button v-if="product.data.value.modo_compuesto !== 'armar_al_vender'" class="btn btn-primary" type="button" @click="openAdjust()">Registrar ajuste</button>
          <button v-if="product.data.value.modo_compuesto === 'stock_propio'" class="btn btn-lime" type="button" @click="assembling = true">Armar cajas</button>
          <RouterLink class="btn btn-outline-secondary" :to="{ path: '/admin/kardex', query: { producto: productId } }">Ver Kardex</RouterLink>
        </div>
      </div>

      <p v-if="product.data.value.modo_compuesto === 'armar_al_vender'" class="alert alert-info">
        Este producto se arma al vender: no tiene lotes propios. Su disponibilidad ({{ product.data.value.armables ?? 0 }}) la limita el componente con menos unidades.
      </p>
      <div v-if="product.data.value.componentes_detalle.length" class="table-responsive table-wrap" style="margin-bottom:16px">
        <table class="table table-hover align-middle data"><caption>Componentes</caption>
          <thead><tr><th>Componente</th><th class="num">Por caja</th><th class="num">Disponible</th><th class="num">Alcanza para</th></tr></thead>
          <tbody><tr v-for="c in product.data.value.componentes_detalle" :key="c.id_componente" :class="{ 'is-muted': c.alcanza_para === product.data.value.armables }">
            <td>{{ c.nombre }} <span v-if="c.alcanza_para === product.data.value.armables" class="badge rounded-pill bg-warning-subtle text-warning-emphasis">Limita</span></td>
            <td class="num">{{ c.cantidad }}</td><td class="num">{{ formatNumber(c.disponible) }}</td><td class="num">{{ c.alcanza_para }}</td></tr></tbody>
        </table>
      </div>

      <DataState :empty="!product.data.value.lotes.length" empty-title="Sin lotes registrados" empty-text="Registra una compra recibida o un ajuste de sobrante para crear el primer lote.">
        <div class="table-responsive table-wrap">
          <table class="table table-hover align-middle data responsive">
            <caption>Lotes en orden de salida {{ product.data.value.politica === 'FEFO' ? 'por caducidad más próxima' : 'por fecha de ingreso' }} · el resaltado sale primero con {{ product.data.value.politica }}</caption>
            <thead><tr><th>Lote</th><th>Ingreso</th><th>Caducidad</th><th>Ubicación</th><th class="num">Cantidad</th><th class="num">Reservado</th><th>Estado</th><th><span class="visually-hidden">Acciones</span></th></tr></thead>
            <tbody>
              <tr v-for="l in product.data.value.lotes" :key="l.id_existencia" :style="l.id_existencia === nextOut ? 'background:color-mix(in srgb,var(--lime) 30%,transparent)' : ''">
                <td data-label="Lote"><strong>{{ l.codigo_lote || 'Sin lote' }}</strong><span v-if="l.id_existencia === nextOut" class="badge rounded-pill bg-success-subtle text-success-emphasis" style="margin-left:6px">Sale primero</span>
                  <span v-else-if="order.findIndex(o => o.id_existencia === l.id_existencia) > 0" class="text-body-secondary small"> · {{ order.findIndex(o => o.id_existencia === l.id_existencia) + 1 }}º en salir</span></td>
                <td data-label="Ingreso">{{ formatDate(l.fecha_ingreso) }}</td>
                <td data-label="Caducidad">{{ formatDate(l.fecha_caducidad) }}</td>
                <td data-label="Ubicación">{{ l.almacen }} · {{ l.ubicacion }}</td>
                <td class="num" data-label="Cantidad">{{ formatNumber(l.cantidad) }}</td>
                <td class="num" data-label="Reservado">{{ formatNumber(l.reservado) }}</td>
                <td data-label="Estado"><StatusBadge v-bind="lotStatus(l, today)" /></td>
                <td>
                  <div class="d-flex flex-wrap align-items-center gap-2" style="flex-wrap:nowrap">
                    <button class="btn btn-sm" :class="l.vencido && l.cantidad > 0 ? 'btn-danger' : ''" type="button" :disabled="l.cantidad <= 0 && !l.vencido" @click="openAdjust(l)">{{ l.vencido && l.cantidad > 0 ? 'Dar de baja' : 'Ajustar' }}<span class="visually-hidden"> lote {{ l.codigo_lote }}</span></button>
                    <RouterLink v-if="l.id_lote" class="btn btn-sm btn-ghost" :to="{ path: '/admin/kardex', query: { producto: productId, lote: l.id_lote } }">Kardex</RouterLink>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </DataState>
    </template>
  </DataState>
  <div v-else class="card card-body state"><strong>Elige un producto</strong><span class="text-body-secondary">Escribe su nombre o SKU en el buscador.</span></div>

  <ModalDialog :open="!!adjusting" title="Registrar ajuste de inventario" wide @close="adjusting = null">
    <AdjustmentForm v-if="adjusting && product.data.value" :product="product.data.value" :lot="adjusting.lot" @done="done" @cancel="adjusting = null" />
  </ModalDialog>
  <ModalDialog :open="assembling" title="Armar cajas en tienda" wide @close="assembling = false">
    <AssemblyForm v-if="assembling && product.data.value" :product="product.data.value" @done="done" @cancel="assembling = false" />
  </ModalDialog>
</template>
