<script setup>
import { useRoute } from 'vue-router';
import { useSession } from '../composables/useSession.js';
const route = useRoute();
const session = useSession();
</script>
<template>
  <section class="container state" style="padding:64px 0">
    <h1>No tienes permiso para esta sección</h1>
    <p class="text-body-secondary">Se requiere el rol <strong>{{ route.query.requiere || 'adecuado' }}</strong>. Ingresaste como {{ session.user.value?.nombre_usuario || 'visitante' }}.</p>
    <RouterLink class="btn btn-primary" to="/">Volver al catálogo</RouterLink>
  </section>
</template>
