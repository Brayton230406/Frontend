<script setup>
import { ref, inject } from 'vue';
import { useRoute } from 'vue-router';
import DataState from '../../components/DataState.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import ModalDialog from '../../components/ModalDialog.vue';
import TransitionForm from '../../components/TransitionForm.vue';
import { getOrder } from '../../services/admin-orders.service.js';
import { useAsync } from '../../composables/useAsync.js';
import { notify } from '../../composables/useFeedback.js';
import { formatMoney, formatDate, formatDateTime, formatNumber } from '../../lib/format.js';
import { orderTone, actionCopy } from '../../lib/workflow.js';

const route = useRoute();
const refreshSummary = inject('refreshSummary', () => {});
const order = useAsync(async () => await getOrder(route.params.id));
const action = ref(null);
async function done(r) { action.value = null; notify(`Pedido #${r.id_pedido}: ${r.estado_anterior} → ${r.estado}.`); refreshSummary(); await order.run(); }
</script>

<template>
  <nav aria-label="Ruta"><ol class="breadcrumb"><li class="breadcrumb-item"><RouterLink to="/admin/pedidos">Pedidos</RouterLink></li><li class="breadcrumb-item active" aria-current="page">#{{ route.params.id }}</li></ol></nav>
  <DataState :loading="order.loading.value" :error="order.error.value" @retry="order.retry()">
    <template v-if="order.data.value">
      <div class="page-head">
        <div><h1>Pedido #{{ order.data.value.id_pedido }} <StatusBadge :tone="orderTone(order.data.value.estado)" :label="order.data.value.estado" /></h1>
          <p>{{ order.data.value.cliente }} · {{ order.data.value.cliente_correo }} · {{ formatDateTime(order.data.value.fecha) }} · {{ order.data.value.modalidad_entrega }}</p></div>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <button v-for="a in order.data.value.acciones" :key="a.destino" class="btn" :class="a.destino === 'Anulado' ? 'btn-danger' : 'btn-primary'" type="button" @click="action = a">{{ actionCopy[a.destino]?.label || a.accion }}</button>
          <span v-if="!order.data.value.acciones.length" class="text-body-secondary">Estado final: no hay acciones disponibles.</span>
        </div>
      </div>
      <div class="grid-2" style="align-items:start">
        <section class="card card-body">
          <h2>Productos y lotes reservados</h2>
          <div v-for="d in order.data.value.detalles" :key="d.id_detalle_pedido" style="border-bottom:1px solid var(--edge);padding:8px 0">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-3"><strong>{{ formatNumber(d.cantidad) }} × {{ d.nombre }}</strong><span>{{ formatMoney(d.cantidad * d.precio_unitario) }}</span></div>
            <ul class="small text-body-secondary" style="margin:4px 0 0">
              <li v-for="(r, i) in d.reservas" :key="i">{{ r.producto }} · lote {{ r.lote || 'sin lote' }} (caduca {{ formatDate(r.caducidad) }}) · {{ formatNumber(r.cantidad) }} u. · {{ r.activa ? 'reservado' : 'liberado/consumido' }}</li>
              <li v-if="!d.reservas.length">Sin reservas activas.</li>
            </ul>
          </div>
          <dl class="kv" style="margin-top:12px">
            <dt>Factura</dt><dd>{{ order.data.value.factura || '—' }} <span v-if="order.data.value.estado_factura" class="text-body-secondary">({{ order.data.value.estado_factura }})</span></dd>
            <template v-if="order.data.value.entrega"><dt>Entrega</dt><dd>{{ formatMoney(order.data.value.entrega) }} <span class="text-body-secondary">(incluida en el total)</span></dd></template>
            <dt>Total</dt><dd>{{ formatMoney(order.data.value.total_factura || order.data.value.subtotal) }}</dd>
            <dt>Pagado</dt><dd>{{ formatMoney(order.data.value.pagado) }} <RouterLink v-if="order.data.value.id_factura && Number(order.data.value.pagado) >= Number(order.data.value.total_factura)" :to="{ name: 'admin-factura', params: { id: order.data.value.id_factura } }">Ver factura</RouterLink></dd>
            <dt v-if="order.data.value.envio">Envío</dt><dd v-if="order.data.value.envio">{{ order.data.value.envio.transportista }} · {{ order.data.value.envio.estado }} <span v-if="order.data.value.envio.guia">· guía {{ order.data.value.envio.guia }}</span></dd>
          </dl>
        </section>
        <section class="card card-body">
          <h2>Historial y auditoría</h2>
          <ol class="timeline">
            <li v-for="h in order.data.value.historial" :key="h.id_historial_pedido"><strong>{{ h.estado }}</strong> · <span class="text-body-secondary small">{{ formatDateTime(h.fecha) }}</span><br><span class="small">{{ h.observacion }}</span></li>
          </ol>
          <h3 style="margin-top:16px">Quién hizo qué</h3>
          <ul class="small" style="padding-left:18px">
            <li v-for="(a, i) in order.data.value.auditoria" :key="i">{{ formatDateTime(a.fecha) }} · <strong>{{ a.responsable || 'Sistema' }}</strong> · {{ a.accion }}<template v-if="a.motivo"> · “{{ a.motivo }}”</template></li>
          </ul>
        </section>
      </div>
    </template>
  </DataState>
  <ModalDialog :open="!!action" :title="action ? (actionCopy[action.destino]?.label || action.accion) + ' · pedido #' + route.params.id : ''" @close="action = null">
    <TransitionForm v-if="action && order.data.value" :order="order.data.value" :action="action" @done="done" @cancel="action = null" />
  </ModalDialog>
</template>
