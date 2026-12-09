<script setup>
import DataState from '../../components/DataState.vue';
import PagerNav from '../../components/PagerNav.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import { api } from '../../services/api.js';
import { useListQuery } from '../../composables/useListQuery.js';
import { formatMoney, formatDateTime } from '../../lib/format.js';
import { orderStates, orderTone, stockPoints } from '../../lib/workflow.js';
const list = useListQuery(params => api.get('/admin/pedidos', params), { defaults: { q: '', estado: '' }, pageSize: 20 });
</script>

<template>
  <div class="page-head"><div><h1>Pedidos</h1><p>Abre un pedido para ver sus lotes reservados, historial y las acciones que permite su estado.</p></div></div>
  <details class="card card-body small" style="margin-bottom:12px"><summary><strong>¿Cuándo se reserva, descuenta o libera el stock?</strong></summary>
    <ul><li v-for="p in stockPoints" :key="p.estado"><strong>{{ p.estado }}:</strong> {{ p.efecto }}</li></ul>
  </details>
  <form class="toolbar" role="search" @submit.prevent="list.apply()">
    <div class="field wide"><label for="o-q">Buscar</label><input id="o-q" v-model="list.filters.q" class="form-control" type="search" placeholder="Número, cliente, correo o factura" @input="list.search()"></div>
    <div class="field"><label for="o-e">Estado</label><select id="o-e" v-model="list.filters.estado" class="form-select" @change="list.apply()"><option value="">Todos</option><option v-for="s in orderStates" :key="s">{{ s }}</option></select></div>
  </form>
  <DataState :loading="list.loading.value" :error="list.error.value" :empty="!list.data.value.length" empty-title="Sin pedidos para estos filtros." @retry="list.retry()">
    <div class="table-responsive table-wrap">
      <table class="table table-hover align-middle data responsive">
        <caption class="visually-hidden">Pedidos</caption>
        <thead><tr><th>Pedido</th><th>Cliente</th><th>Estado</th><th>Factura</th><th class="num">Total</th><th class="num">Pagado</th><th>Siguiente paso</th></tr></thead>
        <tbody>
          <tr v-for="o in list.data.value" :key="o.id_pedido">
            <td data-label="Pedido"><RouterLink :to="{ name: 'admin-pedido', params: { id: o.id_pedido } }"><strong>#{{ o.id_pedido }}</strong></RouterLink><br><span class="text-body-secondary small">{{ formatDateTime(o.fecha) }} · {{ o.modalidad_entrega }}</span></td>
            <td data-label="Cliente">{{ o.cliente }}<br><span class="text-body-secondary small">{{ o.cliente_correo }}</span></td>
            <td data-label="Estado"><StatusBadge :tone="orderTone(o.estado)" :label="o.estado" /></td>
            <td data-label="Factura">{{ o.factura || '—' }}<br><span v-if="o.estado_factura" class="text-body-secondary small">{{ o.estado_factura }}</span></td>
            <td class="num" data-label="Total">{{ formatMoney(o.total_factura || o.subtotal) }}</td>
            <td class="num" data-label="Pagado">{{ formatMoney(o.pagado) }}</td>
            <td data-label="Siguiente paso" class="small">{{ o.acciones.map(a => a.accion).join(' · ') || 'Sin acciones' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :page="list.page.value" :pages="list.pages.value" :total="list.total.value" label="pedidos" @go="list.goTo" />
  </DataState>
</template>
