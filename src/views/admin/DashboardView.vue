<script setup>
import DataState from '../../components/DataState.vue';
import { api } from '../../services/api.js';
import { useAsync } from '../../composables/useAsync.js';
import { stockPoints } from '../../lib/workflow.js';
const summary = useAsync(async () => (await api.get('/admin/resumen')).data);
const cards = [
  { key: 'en_venta', label: 'Productos en venta', to: '/admin/productos?estado=en_venta' },
  { key: 'agotados', label: 'Publicados sin stock', to: '/admin/productos?estado=agotado', attention: true },
  { key: 'ocultos', label: 'Ocultos de la tienda', to: '/admin/productos?estado=oculto', attention: true },
  { key: 'inactivos', label: 'Inactivos', to: '/admin/productos?estado=inactivo' },
  { key: 'lotes_vencidos', label: 'Lotes vencidos con stock', to: '/admin/inventario?vista=vencidos', attention: true },
  { key: 'lotes_por_vencer', label: 'Lotes que vencen en 30 días', to: '/admin/inventario?vista=por_vencer' },
  { key: 'pedidos_por_atender', label: 'Pedidos por atender', to: '/admin/pedidos?estado=Pendiente', attention: true },
  { key: 'facturas_vigentes', label: 'Facturas vigentes', to: '/admin/facturas?estado=Emitida' },
];
</script>

<template>
  <div class="page-head"><div><h1>Resumen</h1><p>Lo que requiere atención hoy. Cada tarjeta abre la lista ya filtrada.</p></div></div>
  <DataState :loading="summary.loading.value" :error="summary.error.value" @retry="summary.retry()">
    <div class="grid-3">
      <RouterLink v-for="c in cards" :key="c.key" :to="c.to" class="stat" :class="{ attention: c.attention && summary.data.value?.[c.key] > 0 }">
        <b>{{ summary.data.value?.[c.key] ?? 0 }}</b><span>{{ c.label }}</span>
      </RouterLink>
    </div>
  </DataState>
  <section class="card card-body" style="margin-top:20px">
    <h2>Cómo se mueve el inventario con un pedido</h2>
    <ol class="timeline">
      <li v-for="p in stockPoints" :key="p.estado"><strong>{{ p.estado }}</strong> — {{ p.efecto }}</li>
    </ol>
  </section>
</template>
