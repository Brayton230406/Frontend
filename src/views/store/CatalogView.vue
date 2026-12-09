<script setup>
import ProductCard from '../../components/ProductCard.vue';
import DataState from '../../components/DataState.vue';
import PagerNav from '../../components/PagerNav.vue';
import { api } from '../../services/api.js';
import { useAsync } from '../../composables/useAsync.js';
import { useListQuery } from '../../composables/useListQuery.js';
import { useCart } from '../../composables/useCart.js';
import { notify } from '../../composables/useFeedback.js';
import { assetUrl } from '../../lib/assets.js';

const cart = useCart();
const categories = useAsync(async () => (await api.get('/productos/categorias')).data, { initial: [] });
const list = useListQuery(params => api.get('/productos', params), { defaults: { q: '', category: '', sort: 'featured', budget: '' }, pageSize: 12 });
function pick(name) { list.filters.category = list.filters.category === name ? '' : name; list.apply(); }
function add(product) { cart.add(product, 1); notify(`${product.name} se agregó al carrito.`); }
</script>

<template>
  <section class="hero" aria-labelledby="hero-title">
    <img :src="assetUrl('assets/michoks-bar.jpg')" alt="" fetchpriority="high">
    <div class="container">
      <p class="eyebrow" style="color:#d7ef71">Tu licorería, a un clic</p>
      <h1 id="hero-title">Elige tu próximo <em>brindis.</em></h1>
      <p>Los clásicos de siempre y tu próxima botella favorita. Consulta precio y disponibilidad real antes de pedir.</p>
      <a class="btn btn-lime" href="#catalogo">Ver el catálogo ↓</a>
    </div>
  </section>
  <section id="catalogo" class="container" aria-labelledby="catalog-title" style="padding-top:40px">
    <p class="eyebrow">La selección MICHOKS</p>
    <h2 id="catalog-title">Tu gusto. <em>Tu botella.</em></h2>
    <div class="catalog-tools">
      <div class="field wide" style="flex:2 1 260px">
        <label for="q">Buscar</label>
        <input id="q" v-model="list.filters.q" class="form-control" type="search" placeholder="Nombre, marca o tipo…" @input="list.search()">
      </div>
      <div class="field" style="flex:1 1 160px">
        <label for="sort">Ordenar por</label>
        <select id="sort" v-model="list.filters.sort" class="form-select" @change="list.apply()">
          <option value="featured">Selección MICHOKS</option><option value="price-asc">Menor precio</option>
          <option value="price-desc">Mayor precio</option><option value="name">Nombre A–Z</option>
        </select>
      </div>
      <div class="field" style="flex:1 1 160px">
        <label for="budget">Presupuesto</label>
        <select id="budget" v-model="list.filters.budget" class="form-select" @change="list.apply()">
          <option value="">Todos los precios</option><option value="20">Hasta $20</option><option value="40">Hasta $40</option><option value="70">Hasta $70</option>
        </select>
      </div>
      <div class="chips" role="group" aria-label="Filtrar por categoría" style="flex-basis:100%">
        <button class="chip" type="button" :aria-pressed="!list.filters.category" @click="pick('')">Todas</button>
        <button v-for="c in categories.data.value" :key="c.name" class="chip" type="button" :aria-pressed="list.filters.category === c.name" @click="pick(c.name)">
          {{ c.name }} <span class="text-body-secondary">({{ c.count }})</span>
        </button>
      </div>
    </div>
    <p class="text-body-secondary" role="status">{{ list.loading.value ? 'Cargando catálogo…' : `${list.total.value} productos` }}</p>
    <DataState
      :loading="list.loading.value" :error="list.error.value" :empty="!list.data.value?.length" :rows="6"
      empty-title="No encontramos esa botella." empty-text="Prueba otra palabra o quita los filtros." @retry="list.retry()"
    >
      <template #empty-action><button class="btn btn-primary" type="button" @click="list.reset()">Ver todos los productos</button></template>
      <div class="product-grid">
        <ProductCard v-for="p in list.data.value" :key="p.id" :product="p" @add="add" />
      </div>
      <PagerNav :page="list.page.value" :pages="list.pages.value" :total="list.total.value" label="productos" @go="list.goTo" />
    </DataState>
  </section>
</template>
