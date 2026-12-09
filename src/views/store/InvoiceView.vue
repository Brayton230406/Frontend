<script setup>
// Factura del pedido del cliente: visible cuando el pedido está pagado.
import { useRoute } from 'vue-router';
import DataState from '../../components/DataState.vue';
import InvoiceDocument from '../../components/InvoiceDocument.vue';
import { getMyInvoice } from '../../services/orders.service.js';
import { useAsync } from '../../composables/useAsync.js';

const route = useRoute();
const invoice = useAsync(async () => await getMyInvoice(route.params.id));
</script>

<template>
  <section class="container" style="padding-top:32px;padding-bottom:32px">
    <nav aria-label="Ruta" class="no-print"><ol class="breadcrumb"><li class="breadcrumb-item"><RouterLink :to="{ name: 'cuenta' }">Mis pedidos</RouterLink></li><li class="breadcrumb-item"><RouterLink :to="{ name: 'mi-pedido', params: { id: route.params.id } }">Pedido #{{ route.params.id }}</RouterLink></li><li class="breadcrumb-item active" aria-current="page">Factura</li></ol></nav>
    <DataState :loading="invoice.loading.value" :error="invoice.error.value" @retry="invoice.retry()">
      <InvoiceDocument v-if="invoice.data.value" :invoice="invoice.data.value" />
    </DataState>
  </section>
</template>
