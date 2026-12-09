<script setup>
import { ref, watch, provide } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ThemeToggle from '../../components/ThemeToggle.vue';
import { api } from '../../services/api.js';
import { useAsync } from '../../composables/useAsync.js';
import { useSession } from '../../composables/useSession.js';
import { notify } from '../../composables/useFeedback.js';
import { assetUrl } from '../../lib/assets.js';

const route = useRoute();
const router = useRouter();
const session = useSession();
const open = ref(false);
const summary = useAsync(async () => (await api.get('/admin/resumen')).data);
provide('refreshSummary', () => summary.run());
watch(() => route.fullPath, () => { open.value = false; });
const menu = [
  { group: 'Operación', items: [
    { to: '/admin', label: 'Resumen', exact: true },
    { to: '/admin/productos', label: 'Productos', count: s => s?.ocultos ? `${s.ocultos} ocultos` : null },
    { to: '/admin/proveedores', label: 'Proveedores' },
    { to: '/admin/compras', label: 'Compras' },
    { to: '/admin/inventario', label: 'Inventario', count: s => s?.lotes_vencidos || null },
    { to: '/admin/kardex', label: 'Kardex' },
    { to: '/admin/pedidos', label: 'Pedidos', count: s => s?.pedidos_por_atender || null },
    { to: '/admin/facturas', label: 'Facturas' },
  ] },
  { group: 'Configuración', items: [{ to: '/admin/configuracion', label: 'Catálogos secundarios' }] },
];
async function logout() { await session.logout(); notify('Cerraste sesión.'); router.push('/'); }
</script>

<template>
  <a class="skip-link" href="#admin-main">Saltar al contenido</a>
  <div class="admin">
    <aside id="admin-menu" class="admin-side" :class="{ open }" aria-label="Menú administrativo">
      <RouterLink class="brand" to="/admin"><img :src="assetUrl('assets/michoks-logo.svg')" alt="" width="40" height="40"><span><b style="font-size:1.5rem">MICHOKS</b><small>PANEL ADMINISTRATIVO</small></span></RouterLink>
      <nav>
        <template v-for="g in menu" :key="g.group">
          <p class="group">{{ g.group.toUpperCase() }}</p>
          <RouterLink v-for="i in g.items" :key="i.to" :to="i.to" :exact-active-class="i.exact ? 'router-link-active' : ''" :active-class="i.exact ? '' : 'router-link-active'">
            <span>{{ i.label }}</span><span v-if="i.count && i.count(summary.data.value)" class="count">{{ i.count(summary.data.value) }}</span>
          </RouterLink>
        </template>
        <p class="group">TIENDA</p>
        <RouterLink to="/">Ver tienda pública</RouterLink>
      </nav>
    </aside>
    <div class="admin-main">
      <header class="admin-top">
        <button class="btn btn-sm menu-toggle btn-outline-secondary" type="button" aria-controls="admin-menu" :aria-expanded="open" @click="open = !open">☰ Menú</button>
        <strong>{{ route.meta.title }}</strong>
        <div class="d-flex flex-wrap align-items-center gap-2"><span class="text-body-secondary small">{{ session.user.value?.nombre }} · administrador</span><ThemeToggle /><button class="btn btn-sm btn-outline-secondary" type="button" @click="logout">Salir</button></div>
      </header>
      <main id="admin-main" class="admin-content" tabindex="-1">
        <RouterView />
      </main>
    </div>
  </div>
</template>
