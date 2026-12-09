<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import FormField from '../../components/FormField.vue';
import { useForm } from '../../composables/useForm.js';
import { useSession, safeRedirect } from '../../composables/useSession.js';
import { mergeServerCart } from '../../composables/useCart.js';
import { notify } from '../../composables/useFeedback.js';
import { validateRegistration } from '../../lib/validation.js';

const route = useRoute();
const router = useRouter();
const session = useSession();
const root = ref(null);
const form = useForm({ nombre: '', nombre_usuario: '', correo: '', telefono: '', password: '', mayor_edad: false, acepta_terminos: false }, { validate: validateRegistration });
async function submit() {
  const user = await form.submit(v => session.register({ ...v, telefono: v.telefono || undefined }), { root: root.value });
  if (!user) return;
  notify('Cuenta creada. ¡Bienvenido a MICHOKS!');
  mergeServerCart().catch(() => {});
  router.replace(safeRedirect(route.query.volver, '/'));
}
</script>

<template>
  <section class="container" style="padding:40px 0;max-width:560px">
    <h1>Crear cuenta</h1>
    <form ref="root" class="card card-body vstack gap-3" novalidate @submit.prevent="submit">
      <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
      <FormField id="nombre" v-slot="{ attrs }" label="Nombre completo" :error="form.errors.nombre" required><input v-bind="attrs" v-model="form.values.nombre" class="form-control" autocomplete="name" maxlength="160"></FormField>
      <FormField id="usuario" v-slot="{ attrs }" label="Usuario" hint="3 a 60 letras, números, punto, guion o guion bajo." :error="form.errors.nombre_usuario" required><input v-bind="attrs" v-model="form.values.nombre_usuario" class="form-control" autocomplete="username" maxlength="60"></FormField>
      <FormField id="correo" v-slot="{ attrs }" label="Correo" :error="form.errors.correo" required><input v-bind="attrs" v-model="form.values.correo" class="form-control" type="email" autocomplete="email" maxlength="254"></FormField>
      <FormField id="telefono" v-slot="{ attrs }" label="Teléfono (opcional)" :error="form.errors.telefono"><input v-bind="attrs" v-model="form.values.telefono" class="form-control" type="tel" autocomplete="tel" maxlength="30"></FormField>
      <FormField id="clave" v-slot="{ attrs }" label="Contraseña" hint="Entre 10 y 128 caracteres." :error="form.errors.password" required><input v-bind="attrs" v-model="form.values.password" class="form-control" type="password" autocomplete="new-password"></FormField>
      <label class="check"><input v-model="form.values.mayor_edad" class="form-check-input" type="checkbox" :aria-invalid="form.errors.mayor_edad ? 'true' : 'false'"> Declaro que tengo 18 años o más.</label>
      <span v-if="form.errors.mayor_edad" class="invalid-feedback field-error">{{ form.errors.mayor_edad }}</span>
      <label class="check"><input v-model="form.values.acepta_terminos" class="form-check-input" type="checkbox" :aria-invalid="form.errors.acepta_terminos ? 'true' : 'false'"> Acepto los términos y la política de privacidad.</label>
      <span v-if="form.errors.acepta_terminos" class="invalid-feedback field-error">{{ form.errors.acepta_terminos }}</span>
      <button class="btn btn-primary" type="submit" :disabled="form.submitting.value">{{ form.submitting.value ? 'Creando cuenta…' : 'Crear cuenta' }}</button>
    </form>
  </section>
</template>
