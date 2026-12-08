<script setup>
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import DataState from '../../components/DataState.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import { api } from '../../services/api.js';
import { useAsync } from '../../composables/useAsync.js';
import { confirmAction, notify } from '../../composables/useFeedback.js';
import { formatMoney, formatDateTime } from '../../lib/format.js';
import { orderTone, invoiceTone } from '../../lib/workflow.js';

const route = useRoute();
const order = useAsync(async () => (await api.get('/pedidos/' + route.params.id)).data);
const busy = ref(false);
const state = computed(() => order.data.value?.historial?.at(-1)?.estado || 'Pendiente');
const canCancel = computed(() => state.value === 'Pendiente');
async function cancel() {
  if (busy.value) return;
  const ok = await confirmAction({ title: 'Cancelar pedido', message: 'Se liberarán los productos reservados y la factura quedará anulada con nota de crédito. Esta acción no se puede deshacer.', confirmLabel: 'Cancelar pedido' });
  if (!ok) return;
  busy.value = true;
  try { await api.post(`/pedidos/${route.params.id}/cancelacion`, { motivo: 'Cancelado por el cliente desde la tienda' }); notify('Pedido cancelado.'); await order.run(); }
  catch (e) { notify(e.message, 'danger'); }
  finally { busy.value = false; }
}
</script>

<template>
  <section class="shell" style="padding-top:32px">
    <nav class="breadcrumb" aria-label="Ruta"><RouterLink :to="{ name: 'cuenta' }">Mis pedidos</RouterLink> / Pedido #{{ route.params.id }}</nav>
    <DataState :loading="order.loading.value" :error="order.error.value" @retry="order.retry()">
      <template v-if="order.data.value">
        <div class="page-head">
          <h1>Pedido #{{ order.data.value.id_pedido }} <StatusBadge :tone="orderTone(state)" :label="state" /></h1>
          <button v-if="canCancel" class="btn btn-danger" type="button" :disabled="busy" @click="cancel">Cancelar pedido</button>
        </div>
        <div class="grid-2" style="align-items:start">
          <div class="card">
            <h2>Productos</h2>
            <ul class="stack" style="list-style:none;padding:0">
              <li v-for="d in order.data.value.detalles" :key="d.id_detalle_pedido" class="spread"><span>{{ Number(d.cantidad) }} × {{ d.nombre }}</span><span>{{ formatMoney(d.cantidad * d.precio_unitario) }}</span></li>
            </ul>
            <template v-if="order.data.value.factura">
              <h3>Factura {{ order.data.value.factura.numero }} <StatusBadge :tone="invoiceTone(order.data.value.factura.estado)" :label="order.data.value.factura.estado" /></h3>
              <dl class="kv">
                <dt>Subtotal</dt><dd>{{ formatMoney(order.data.value.factura.subtotal) }}</dd>
                <dt>IVA</dt><dd>{{ formatMoney(order.data.value.factura.impuesto) }}</dd>
                <dt>Total</dt><dd><strong>{{ formatMoney(order.data.value.factura.total) }}</strong></dd>
              </dl>
            </template>
          </div>
          <div class="card">
            <h2>Seguimiento</h2>
            <ol class="timeline">
              <li v-for="h in order.data.value.historial" :key="h.id_historial_pedido"><strong>{{ h.estado }}</strong> · <span class="muted small">{{ formatDateTime(h.fecha) }}</span><br><span class="small">{{ h.observacion }}</span></li>
            </ol>
          </div>
        </div>
      </template>
    </DataState>
  </section>
</template>
