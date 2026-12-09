<script setup>
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import DataState from '../../components/DataState.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import { getMyOrder, cancelMyOrder } from '../../services/orders.service.js';
import { useAsync } from '../../composables/useAsync.js';
import { confirmAction, notify } from '../../composables/useFeedback.js';
import { formatMoney, formatDateTime } from '../../lib/format.js';
import { orderTone, invoiceTone } from '../../lib/workflow.js';

const route = useRoute();
const order = useAsync(async () => await getMyOrder(route.params.id));
const busy = ref(false);
const state = computed(() => order.data.value?.historial?.at(-1)?.estado || 'Pendiente');
const canCancel = computed(() => state.value === 'Pendiente');
const paid = computed(() => { const f = order.data.value?.factura; return !!f && Number(f.pagado) >= Number(f.total); });
async function cancel() {
  if (busy.value) return;
  const ok = await confirmAction({ title: 'Cancelar pedido', message: 'Se liberarán los productos reservados y la factura quedará anulada con nota de crédito. Esta acción no se puede deshacer.', confirmLabel: 'Cancelar pedido' });
  if (!ok) return;
  busy.value = true;
  try { await cancelMyOrder(route.params.id, 'Cancelado por el cliente desde la tienda'); notify('Pedido cancelado.'); await order.run(); }
  catch (e) { notify(e.message, 'danger'); }
  finally { busy.value = false; }
}
</script>

<template>
  <section class="container" style="padding-top:32px">
    <nav aria-label="Ruta"><ol class="breadcrumb"><li class="breadcrumb-item"><RouterLink :to="{ name: 'cuenta' }">Mis pedidos</RouterLink></li><li class="breadcrumb-item active" aria-current="page">Pedido #{{ route.params.id }}</li></ol></nav>
    <DataState :loading="order.loading.value" :error="order.error.value" @retry="order.retry()">
      <template v-if="order.data.value">
        <div class="page-head">
          <h1>Pedido #{{ order.data.value.id_pedido }} <StatusBadge :tone="orderTone(state)" :label="state" /></h1>
          <button v-if="canCancel" class="btn btn-danger" type="button" :disabled="busy" @click="cancel">Cancelar pedido</button>
        </div>
        <div class="grid-2" style="align-items:start">
          <div class="card card-body">
            <h2>Productos</h2>
            <ul class="vstack gap-3" style="list-style:none;padding:0">
              <li v-for="d in order.data.value.detalles" :key="d.id_detalle_pedido" class="d-flex flex-wrap align-items-center justify-content-between gap-3"><span>{{ Number(d.cantidad) }} × {{ d.nombre }}</span><span>{{ formatMoney(d.cantidad * d.precio_unitario) }}</span></li>
            </ul>
            <template v-if="order.data.value.factura">
              <h3>Factura {{ order.data.value.factura.numero }} <StatusBadge :tone="invoiceTone(order.data.value.factura.estado)" :label="order.data.value.factura.estado" /></h3>
              <dl class="kv">
                <dt>Productos</dt><dd>{{ formatMoney(order.data.value.factura.subtotal - (order.data.value.factura.entrega || 0)) }}</dd>
                <dt>IVA (15 %)</dt><dd>{{ formatMoney(order.data.value.factura.impuesto) }}</dd>
                <template v-if="order.data.value.factura.entrega"><dt>Entrega a domicilio</dt><dd>{{ formatMoney(order.data.value.factura.entrega) }}</dd></template>
                <dt>Total</dt><dd><strong>{{ formatMoney(order.data.value.factura.total) }}</strong></dd>
                <dt>Pagado</dt><dd>{{ formatMoney(order.data.value.factura.pagado) }}</dd>
              </dl>
              <RouterLink v-if="paid" class="btn btn-primary" :to="{ name: 'mi-factura', params: { id: order.data.value.id_pedido } }">Ver factura</RouterLink>
              <p v-else class="small text-body-secondary">La factura completa estará disponible cuando el pedido esté pagado.</p>
            </template>
          </div>
          <div class="card card-body">
            <h2>Seguimiento</h2>
            <ol class="timeline">
              <li v-for="h in order.data.value.historial" :key="h.id_historial_pedido"><strong>{{ h.estado }}</strong> · <span class="text-body-secondary small">{{ formatDateTime(h.fecha) }}</span><br><span class="small">{{ h.observacion }}</span></li>
            </ol>
          </div>
        </div>
      </template>
    </DataState>
  </section>
</template>
