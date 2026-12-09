<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import ThemeToggle from '../../components/ThemeToggle.vue';
import { useSession } from '../../composables/useSession.js';
import { useCart, mergeServerCart, enableServerCart } from '../../composables/useCart.js';
import { notify } from '../../composables/useFeedback.js';
import { assetUrl } from '../../lib/assets.js';

const AGE_KEY = 'michoks-age-confirmed';
const session = useSession();
const cart = useCart();
const router = useRouter();
const adult = ref(read());
function read() { try { return localStorage.getItem(AGE_KEY) === '1' || sessionStorage.getItem(AGE_KEY) === '1'; } catch { return false; } }
function accept() { try { localStorage.setItem(AGE_KEY, '1'); } catch { try { sessionStorage.setItem(AGE_KEY, '1'); } catch { /* volver a confirmar en otra visita */ } } adult.value = true; }
const count = computed(() => cart.totals.value.units);
if (session.isCustomer.value) mergeServerCart().catch(() => {});
async function logout() {
  await session.logout(); enableServerCart(false);
  notify('Cerraste sesión.'); router.push({ name: 'catalogo' });
}
</script>

<template>
  <section v-if="!adult" class="age-gate" aria-labelledby="age-title">
    <div class="age-card">
      <img :src="assetUrl('assets/michoks-logo.svg')" width="64" height="64" alt="MICHOKS">
      <p class="eyebrow" style="color:#d7dfcb">Bienvenido a MICHOKS</p>
      <h1 id="age-title">¿Tienes 18 años o más?</h1>
      <p>Nuestro catálogo de licores está dirigido exclusivamente a personas adultas.</p>
      <div class="d-flex flex-wrap align-items-center gap-2">
        <button class="btn btn-lime" type="button" autofocus @click="accept">Sí, tengo 18 años o más</button>
        <a class="btn btn-outline-secondary" style="background:transparent;color:#f7f7ef" href="https://www.vita.com.ec/">No, soy menor de edad</a>
      </div>
    </div>
  </section>
  <template v-else>
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <div class="notice-bar">BUENAS BOTELLAS. BUENOS MOMENTOS · DISFRUTA CON RESPONSABILIDAD · +18</div>
    <header class="site-header">
      <div class="container">
        <RouterLink class="brand" to="/" aria-label="MICHOKS, ir al catálogo">
          <img :src="assetUrl('assets/michoks-logo.svg')" alt="" width="46" height="46">
          <span><b>MICHOKS</b><small>LICORERÍA · BUENOS MOMENTOS</small></span>
        </RouterLink>
        <nav class="site-nav" aria-label="Navegación principal">
          <RouterLink to="/">Catálogo</RouterLink>
          <RouterLink v-if="session.isCustomer.value" :to="{ name: 'cuenta' }">Mis pedidos</RouterLink>
          <RouterLink v-if="session.isAdmin.value" :to="{ name: 'admin' }">Panel administrativo</RouterLink>
          <RouterLink v-if="!session.user.value" :to="{ name: 'ingresar' }">Ingresar</RouterLink>
          <button v-else type="button" @click="logout">Salir ({{ session.user.value.nombre_usuario }})</button>
          <RouterLink class="cart-pill" :to="{ name: 'carrito' }">Carrito <span class="count" aria-label="productos">{{ count }}</span></RouterLink>
          <ThemeToggle />
        </nav>
      </div>
    </header>
    <main id="contenido" tabindex="-1">
      <RouterView />
    </main>
    <footer class="site-footer">
      <div class="container d-flex flex-wrap align-items-center justify-content-between gap-3">
        <span>MICHOKS · Licorería. Venta exclusiva a mayores de 18 años.</span>
        <span>Precios en USD con IVA. La disponibilidad se confirma al registrar el pedido.</span>
      </div>
    </footer>
  </template>
</template>
