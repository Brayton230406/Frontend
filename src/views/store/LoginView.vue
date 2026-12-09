<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import FormField from '../../components/FormField.vue';
import { useForm } from '../../composables/useForm.js';
import { useSession, safeRedirect } from '../../composables/useSession.js';
import { mergeServerCart } from '../../composables/useCart.js';
import { notify } from '../../composables/useFeedback.js';

const route = useRoute();
const router = useRouter();
const session = useSession();
const root = ref(null);
const show = ref(false);
const form = useForm({ identifier: '', password: '' }, {
  validate: v => ({ ...(!v.identifier.trim() && { identifier: 'Escribe tu usuario o correo.' }), ...(!v.password && { password: 'Escribe tu contraseña.' }) }),
});
async function submit() {
  const user = await form.submit(v => session.login(v.identifier.trim(), v.password), { root: root.value });
  if (!user) { form.values.password = ''; return; }
  notify(`Hola, ${user.nombre || user.nombre_usuario}.`);
  if (user.roles.includes('cliente')) mergeServerCart().catch(() => {});
  router.replace(safeRedirect(route.query.volver, user.roles.includes('administrador') ? '/admin' : '/'));
}
</script>

<template>
  <section class="container" style="padding:40px 0;max-width:460px">
    <h1>Ingresar</h1>
    <p class="text-body-secondary">Usa tu usuario o correo. Si eres administrador, entrarás al panel.</p>
    <form ref="root" class="card card-body vstack gap-3" novalidate @submit.prevent="submit">
      <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
      <FormField id="identifier" v-slot="{ attrs }" label="Usuario o correo" :error="form.errors.identifier" required>
        <input v-bind="attrs" v-model="form.values.identifier" class="form-control" autocomplete="username" maxlength="254" autofocus>
      </FormField>
      <FormField id="password" v-slot="{ attrs }" label="Contraseña" :error="form.errors.password" required>
        <div class="d-flex flex-wrap align-items-center gap-2" style="flex-wrap:nowrap">
          <input v-bind="attrs" v-model="form.values.password" class="form-control" :type="show ? 'text' : 'password'" autocomplete="current-password">
          <button class="btn btn-sm btn-outline-secondary" type="button" :aria-pressed="show" @click="show = !show">{{ show ? 'Ocultar' : 'Mostrar' }}</button>
        </div>
      </FormField>
      <button class="btn btn-primary" type="submit" :disabled="form.submitting.value">{{ form.submitting.value ? 'Ingresando…' : 'Ingresar' }}</button>
      <p class="small">¿No tienes cuenta? <RouterLink :to="{ name: 'registro', query: route.query }">Crea una</RouterLink></p>
    </form>
  </section>
</template>
