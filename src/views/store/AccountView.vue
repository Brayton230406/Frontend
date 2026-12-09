<script setup>
import DataState from '../../components/DataState.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import { api } from '../../services/api.js';
import { useAsync } from '../../composables/useAsync.js';
import { useSession } from '../../composables/useSession.js';
import { formatMoney, formatDateTime } from '../../lib/format.js';
import { orderTone } from '../../lib/workflow.js';
const session = useSession();
const orders = useAsync(async () => (await api.get('/pedidos/mis-pedidos')).data, { initial: [] });
</script>

<template>
  <section class="container" style="padding-top:32px">
    <p class="eyebrow">Mi cuenta · {{ session.user.value?.nombre_usuario }}</p>
    <h1>Mis pedidos</h1>
    <DataState :loading="orders.loading.value" :error="orders.error.value" :empty="!orders.data.value.length" empty-title="Aún no tienes pedidos." @retry="orders.retry()">
      <template #empty-action><RouterLink class="btn btn-primary" to="/">Ir al catálogo</RouterLink></template>
      <div class="table-responsive table-wrap">
        <table class="table table-hover align-middle data responsive">
          <caption class="visually-hidden">Mis pedidos</caption>
          <thead><tr><th>Pedido</th><th>Fecha</th><th>Estado</th><th>Entrega</th><th class="num">Subtotal</th><th><span class="visually-hidden">Ver</span></th></tr></thead>
          <tbody>
            <tr v-for="o in orders.data.value" :key="o.id_pedido">
              <td data-label="Pedido">#{{ o.id_pedido }}</td>
              <td data-label="Fecha">{{ formatDateTime(o.fecha) }}</td>
              <td data-label="Estado"><StatusBadge :tone="orderTone(o.estado)" :label="o.estado" /></td>
              <td data-label="Entrega">{{ o.modalidad_entrega === 'delivery' ? 'A domicilio' : 'Retiro' }}</td>
              <td class="num" data-label="Subtotal">{{ formatMoney(o.subtotal) }}</td>
              <td><RouterLink class="btn btn-sm btn-outline-secondary" :to="{ name: 'mi-pedido', params: { id: o.id_pedido } }">Ver<span class="visually-hidden"> pedido {{ o.id_pedido }}</span></RouterLink></td>
            </tr>
          </tbody>
        </table>
      </div>
    </DataState>
  </section>
</template>
