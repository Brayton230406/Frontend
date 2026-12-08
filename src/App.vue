<script setup>
import { watch } from 'vue';
import { useRouter } from 'vue-router';
import ToastHost from './components/ToastHost.vue';
import ConfirmDialog from './components/ConfirmDialog.vue';
import { useSession } from './composables/useSession.js';
import { notify } from './composables/useFeedback.js';

const session = useSession();
const router = useRouter();
// Si el token caduca durante el uso, se avisa y se pide volver a ingresar sin perder la ruta.
watch(() => session.state.expired, expired => {
  if (!expired) return;
  notify('Tu sesión expiró. Ingresa nuevamente para continuar.', 'warn');
  const current = router.currentRoute.value;
  if (current.matched.some(r => r.meta.requiresAuth)) router.push({ name: 'ingresar', query: { volver: current.fullPath } });
});
</script>

<template>
  <RouterView />
  <ToastHost />
  <ConfirmDialog />
</template>
