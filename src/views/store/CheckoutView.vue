<script setup>
// Checkout idempotente: la clave se conserva en la pestaña hasta que el pedido se registra, así un doble clic
// o un reintento tras un corte de red devuelven el mismo pedido en lugar de duplicarlo.
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import FormField from '../../components/FormField.vue';
import { listBranches } from '../../services/catalog.service.js';
import { createOrder, paySimulated } from '../../services/orders.service.js';
import { useForm } from '../../composables/useForm.js';
import { useAsync } from '../../composables/useAsync.js';
import { useCart } from '../../composables/useCart.js';
import { useSession } from '../../composables/useSession.js';
import { notify } from '../../composables/useFeedback.js';
import { pendingKey } from '../../lib/ids.js';
import { formatMoney } from '../../lib/format.js';
import { validateCheckout } from '../../lib/validation.js';

const router = useRouter();
const cart = useCart();
const session = useSession();
const branches = useAsync(async () => await listBranches(), { initial: [] });
const root = ref(null);
const form = useForm({
  modalidad_entrega: 'retiro', sucursal: '', direccion: '', ciudad: 'Quito', metodo_pago: 'efectivo', observacion: '',
  facturacion: { nombre: session.user.value?.nombre || '', documento: '', email: session.user.value?.correo || '', direccion: '' },
}, { validate: validateCheckout });
const shipping = computed(() => form.values.modalidad_entrega === 'delivery' ? 3 : 0);

async function submit() {
  const idem = pendingKey('pedido');
  const v = form.values;
  const order = await form.submit(async () => {
    const body = {
      items: cart.state.items.map(i => ({ id_producto: i.id, cantidad: i.qty })),
      modalidad_entrega: v.modalidad_entrega, observacion: v.observacion || undefined,
      metodo_pago: v.metodo_pago, facturacion: { ...v.facturacion },
      ...(v.modalidad_entrega === 'delivery' ? { direccion: v.direccion, ciudad: v.ciudad } : {}),
      ...(v.modalidad_entrega === 'retiro' ? { sucursal: v.sucursal } : {}),
    };
    return await createOrder(body, idem.key);
  }, { root: root.value });
  if (!order) return;
  idem.done();
  cart.clear();
  // Con tarjeta (simulada) el cobro se hace al registrar: el pedido queda Pagado y su factura saldada.
  if (v.metodo_pago === 'tarjeta') {
    try {
      await paySimulated(order.id_pedido);
      notify(`Pedido #${order.id_pedido} registrado y pagado con tarjeta. Reservamos tus productos.`);
    } catch (e) {
      notify(`Pedido #${order.id_pedido} registrado, pero el pago con tarjeta no se completó: ${e.message} La tienda lo cobrará al entregarlo.`, 'warn', 9000);
    }
  } else notify(`Pedido #${order.id_pedido} registrado. Reservamos tus productos.`);
  router.push({ name: 'mi-pedido', params: { id: order.id_pedido } });
}
</script>

<template>
  <section class="container" style="padding-top:32px">
    <nav aria-label="Ruta"><ol class="breadcrumb"><li class="breadcrumb-item"><RouterLink to="/carrito">Carrito</RouterLink></li><li class="breadcrumb-item active" aria-current="page">Confirmar pedido</li></ol></nav>
    <h1>Confirmar pedido</h1>
    <div v-if="!cart.state.items.length" class="card card-body state"><strong>No hay productos para pedir.</strong><RouterLink class="btn btn-primary" to="/">Ir al catálogo</RouterLink></div>
    <form v-else ref="root" class="grid-2" style="grid-template-columns:2fr 1fr;align-items:start" novalidate @submit.prevent="submit">
      <div class="vstack gap-3">
        <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
        <fieldset class="vstack gap-3">
          <legend>Entrega</legend>
          <div class="d-flex flex-wrap align-items-center gap-2" role="radiogroup" aria-label="Modalidad de entrega">
            <label class="check"><input v-model="form.values.modalidad_entrega" class="form-check-input" type="radio" value="retiro"> Retiro en tienda</label>
            <label class="check"><input v-model="form.values.modalidad_entrega" class="form-check-input" type="radio" value="delivery"> Entrega a domicilio (USD 3,00)</label>
          </div>
          <FormField v-if="form.values.modalidad_entrega === 'retiro'" id="sucursal" v-slot="{ attrs }" label="Sucursal de retiro" :error="form.errors.sucursal" required>
            <select v-bind="attrs" v-model="form.values.sucursal" class="form-select">
              <option value="">Elige una sucursal…</option>
              <option v-for="b in branches.data.value" :key="b.id_almacen" :value="String(b.id_almacen)">{{ b.nombre }} · {{ b.direccion }}</option>
            </select>
          </FormField>
          <template v-else>
            <FormField id="direccion" v-slot="{ attrs }" label="Dirección de entrega" hint="Calle principal, número, calle secundaria y referencia." :error="form.errors.direccion" required>
              <input v-bind="attrs" v-model="form.values.direccion" class="form-control" autocomplete="street-address" maxlength="300">
            </FormField>
            <FormField id="ciudad" v-slot="{ attrs }" label="Ciudad" :error="form.errors.ciudad" required>
              <input v-bind="attrs" v-model="form.values.ciudad" class="form-control" autocomplete="address-level2" maxlength="100">
            </FormField>
          </template>
        </fieldset>
        <fieldset class="grid-2">
          <legend>Facturación</legend>
          <FormField id="f-nombre" v-slot="{ attrs }" label="Nombre o razón social" :error="form.errors['facturacion.nombre']" required>
            <input v-bind="attrs" v-model="form.values.facturacion.nombre" class="form-control" autocomplete="name" maxlength="180">
          </FormField>
          <FormField id="f-doc" v-slot="{ attrs }" label="Cédula o RUC" hint="10 o 13 dígitos." :error="form.errors['facturacion.documento']" required>
            <input v-bind="attrs" v-model="form.values.facturacion.documento" class="form-control" inputmode="numeric" maxlength="30">
          </FormField>
          <FormField id="f-email" v-slot="{ attrs }" label="Correo para la factura" :error="form.errors['facturacion.email']" required>
            <input v-bind="attrs" v-model="form.values.facturacion.email" class="form-control" type="email" autocomplete="email" maxlength="254">
          </FormField>
          <FormField id="f-dir" v-slot="{ attrs }" label="Dirección fiscal" :error="form.errors['facturacion.direccion']" required>
            <input v-bind="attrs" v-model="form.values.facturacion.direccion" class="form-control" maxlength="300">
          </FormField>
        </fieldset>
        <fieldset class="vstack gap-3">
          <legend>Pago</legend>
          <div class="d-flex flex-wrap align-items-center gap-2" role="radiogroup" aria-label="Medio de pago">
            <label class="check"><input v-model="form.values.metodo_pago" class="form-check-input" type="radio" value="efectivo" :disabled="form.values.modalidad_entrega === 'delivery'"> Efectivo al retirar</label>
            <label class="check"><input v-model="form.values.metodo_pago" class="form-check-input" type="radio" value="tarjeta"> Tarjeta (pago simulado)</label>
          </div>
          <span v-if="form.errors.metodo_pago" class="invalid-feedback field-error">{{ form.errors.metodo_pago }}</span>
          <FormField id="obs" v-slot="{ attrs }" label="Observación (opcional)" :error="form.errors.observacion">
            <textarea v-bind="attrs" v-model="form.values.observacion" class="form-control" maxlength="1000"></textarea>
          </FormField>
        </fieldset>
      </div>
      <aside class="card card-body vstack gap-3" aria-labelledby="resumen">
        <h2 id="resumen">Resumen</h2>
        <ul class="vstack gap-3" style="list-style:none;padding:0;margin:0">
          <li v-for="i in cart.state.items" :key="i.id" class="d-flex flex-wrap align-items-center justify-content-between gap-3 small"><span>{{ i.qty }} × {{ i.name }}</span><span>{{ formatMoney(i.price * i.qty) }}</span></li>
        </ul>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3"><span>Subtotal</span><strong>{{ formatMoney(cart.totals.value.subtotal) }}</strong></div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3"><span>Entrega</span><span>{{ formatMoney(shipping) }}</span></div>
        <p class="text-body-secondary small">El IVA (15 %) se agrega en la factura.</p>
        <button class="btn btn-primary" type="submit" :disabled="form.submitting.value" :aria-busy="form.submitting.value">
          <span v-if="form.submitting.value" class="spinner-border spinner-border-sm" aria-hidden="true"></span>{{ form.submitting.value ? 'Registrando…' : 'Registrar pedido' }}
        </button>
      </aside>
    </form>
  </section>
</template>
