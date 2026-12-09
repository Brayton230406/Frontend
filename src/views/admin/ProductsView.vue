<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import DataState from '../../components/DataState.vue';
import PagerNav from '../../components/PagerNav.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import SearchSelect from '../../components/SearchSelect.vue';
import { listProducts, deleteProduct, reactivateProduct } from '../../services/products.service.js';
import { useListQuery } from '../../composables/useListQuery.js';
import { useOptions, invalidateOptions } from '../../composables/useOptions.js';
import { confirmAction, notify } from '../../composables/useFeedback.js';
import { formatMoney, formatNumber } from '../../lib/format.js';
import { publicationTone } from '../../lib/catalog.js';

const router = useRouter();
const categories = useOptions('categorias');
const suppliers = useOptions('proveedores');
const list = useListQuery(listProducts, { defaults: { q: '', estado: '', categoria: '', proveedor: '' }, pageSize: 20 });
const filtered = computed(() => Object.values(list.filters).some(v => v !== '' && v !== null && v !== undefined));
const estados = [['', 'Todos'], ['en_venta', 'En venta'], ['agotado', 'Publicados sin stock'], ['oculto', 'Ocultos'], ['inactivo', 'Inactivos'], ['vencidos', 'Con lotes vencidos'], ['compuestos', 'Compuestos']];

async function remove(p) {
  const ok = await confirmAction({
    title: `Eliminar ${p.nombre}`,
    message: 'Si el producto tiene pedidos, compras, movimientos o forma parte de una caja, se desactivará y se ocultará de la tienda para conservar el historial. Si no tiene dependencias, se eliminará definitivamente.',
    confirmLabel: 'Continuar',
  });
  if (!ok) return;
  try {
    const data = await deleteProduct(p.id_producto);
    ['productos', 'productos_simples'].forEach(invalidateOptions);
    notify(data.accion === 'desactivado' ? data.mensaje : `${p.nombre} se eliminó.`, data.accion === 'desactivado' ? 'warn' : 'ok', 9000);
    list.retry();
  } catch (e) { notify(e.message, 'danger'); }
}
async function reactivate(p) {
  try { await reactivateProduct(p.id_producto); ['productos', 'productos_simples'].forEach(invalidateOptions); notify(`${p.nombre} se reactivó. Revisa si debe mostrarse en la tienda.`); list.retry(); }
  catch (e) { notify(e.message, 'danger'); }
}
</script>

<template>
  <div class="page-head">
    <div><h1>Productos</h1><p>El estado explica si el producto se ve en la tienda y si se puede comprar. Abre uno para ver qué falta.</p></div>
    <RouterLink class="btn btn-primary" :to="{ name: 'admin-producto-nuevo' }">+ Nuevo producto</RouterLink>
  </div>
  <form class="toolbar" role="search" @submit.prevent="list.apply()">
    <div class="field wide"><label for="pq">Buscar</label><input id="pq" v-model="list.filters.q" class="form-control" type="search" placeholder="Nombre, SKU o marca" @input="list.search()"></div>
    <div class="field"><label for="pe">Estado</label><select id="pe" v-model="list.filters.estado" class="form-select" @change="list.apply()"><option v-for="[v, l] in estados" :key="v" :value="v">{{ l }}</option></select></div>
    <div class="field"><label for="pc">Categoría</label><SearchSelect id="pc" v-model="list.filters.categoria" :options="categories.items.value" placeholder="Todas" @update:model-value="list.apply()" /></div>
    <div class="field"><label for="pp">Proveedor</label><SearchSelect id="pp" v-model="list.filters.proveedor" :options="suppliers.items.value" placeholder="Todos" @update:model-value="list.apply()" /></div>
    <button class="btn btn-ghost" type="button" @click="list.reset()">Limpiar</button>
  </form>
  <DataState :loading="list.loading.value" :error="list.error.value" :empty="!list.data.value.length"
    :empty-title="filtered ? 'Ningún producto coincide.' : 'Todavía no hay productos.'"
    :empty-text="filtered ? 'Cambia los filtros o crea un producto nuevo.' : 'Orden sugerido: 1) en Configuración crea la unidad de medida, el almacén y su ubicación; 2) registra el proveedor; 3) crea el producto (marca, presentación y categoría se pueden crear desde el mismo formulario); 4) registra la compra recibida para tener stock.'"
    @retry="list.retry()">
    <template #empty-action>
      <div v-if="!filtered" class="d-flex flex-wrap align-items-center gap-2" style="justify-content:center">
        <RouterLink class="btn btn-sm btn-outline-secondary" to="/admin/configuracion">Ir a Configuración</RouterLink>
        <RouterLink class="btn btn-sm btn-outline-secondary" to="/admin/proveedores">Registrar proveedor</RouterLink>
        <RouterLink class="btn btn-sm btn-primary" to="/admin/productos/nuevo">Crear el primer producto</RouterLink>
      </div>
    </template>
    <div class="table-responsive table-wrap">
      <table class="table table-hover align-middle data responsive">
        <caption class="visually-hidden">Productos</caption>
        <thead><tr><th>Producto</th><th>Presentación</th><th>Categoría · Proveedor</th><th class="num">Precio</th><th class="num">Disponible</th><th>Política</th><th>Estado</th><th><span class="visually-hidden">Acciones</span></th></tr></thead>
        <tbody>
          <tr v-for="p in list.data.value" :key="p.id_producto" :class="{ 'is-muted': !p.activo }">
            <td data-label="Producto"><strong>{{ p.nombre }}</strong><br><span class="text-body-secondary small">{{ p.sku }} · {{ p.marca }}<template v-if="p.tipo === 'compuesto'"> · compuesto ({{ p.modo_compuesto === 'armar_al_vender' ? 'se arma al vender' : 'stock propio' }})</template></span></td>
            <td data-label="Presentación">{{ p.presentacion }}<span v-if="p.unidades_pack > 1" class="text-body-secondary small"> · {{ p.unidades_pack }} u.</span></td>
            <td data-label="Categoría · Proveedor" class="small">{{ p.categorias.join(', ') || '—' }}<br><span class="text-body-secondary">{{ p.proveedores.map(s => s.razon_social + (s.activo ? '' : ' (inactivo)')).join(', ') || 'Sin proveedor' }}</span></td>
            <td class="num" data-label="Precio">{{ formatMoney(p.precio_base) }}</td>
            <td class="num" data-label="Disponible">{{ formatNumber(p.disponible) }}<span v-if="p.vencido" class="badge rounded-pill bg-danger-subtle text-danger-emphasis" style="margin-left:6px">{{ formatNumber(p.vencido) }} vencidas</span><br><span v-if="p.reservado" class="text-body-secondary small">{{ formatNumber(p.reservado) }} reservadas</span></td>
            <td data-label="Política"><span class="badge rounded-pill bg-info-subtle text-info-emphasis">{{ p.politica }}</span></td>
            <td data-label="Estado">
              <StatusBadge :tone="publicationTone[p.estado_catalogo.etiqueta]" :label="p.estado_catalogo.etiqueta" />
              <p v-if="p.estado_catalogo.faltantes[0]" class="small text-body-secondary" style="margin:4px 0 0">{{ p.estado_catalogo.faltantes[0].mensaje }}</p>
            </td>
            <td>
              <div class="d-flex flex-wrap align-items-center gap-2" style="flex-wrap:nowrap">
                <button class="btn btn-sm btn-outline-secondary" type="button" @click="router.push({ name: 'admin-producto', params: { id: p.id_producto } })">Editar<span class="visually-hidden"> {{ p.nombre }}</span></button>
                <button v-if="p.activo" class="btn btn-sm btn-ghost" type="button" @click="remove(p)">Eliminar<span class="visually-hidden"> {{ p.nombre }}</span></button>
                <button v-else class="btn btn-sm btn-ghost" type="button" @click="reactivate(p)">Reactivar<span class="visually-hidden"> {{ p.nombre }}</span></button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :page="list.page.value" :pages="list.pages.value" :total="list.total.value" label="productos" @go="list.goTo" />
  </DataState>
</template>
