<script setup>
// Factura vista por administración: la misma que recibe el cliente, disponible cuando está pagada.
import { useRoute } from 'vue-router';
import DataState from '../../components/DataState.vue';
import InvoiceDocument from '../../components/InvoiceDocument.vue';
import { getInvoice } from '../../services/admin-orders.service.js';
import { useAsync } from '../../composables/useAsync.js';

const route = useRoute();
const invoice = useAsync(async () => await getInvoice(route.params.id));
</script>

<template>
  <nav aria-label="Ruta" class="no-print"><ol class="breadcrumb"><li class="breadcrumb-item"><RouterLink :to="{ name: 'admin-facturas' }">Facturas</RouterLink></li><li class="breadcrumb-item active" aria-current="page">{{ invoice.data.value?.numero || 'Factura' }}</li></ol></nav>
  <DataState :loading="invoice.loading.value" :error="invoice.error.value" @retry="invoice.retry()">
    <InvoiceDocument v-if="invoice.data.value" :invoice="invoice.data.value">
      <template #actions><RouterLink class="btn btn-ghost" :to="{ name: 'admin-pedido', params: { id: invoice.data.value.id_pedido } }">Ver pedido #{{ invoice.data.value.id_pedido }}</RouterLink></template>
    </InvoiceDocument>
  </DataState>
</template>
