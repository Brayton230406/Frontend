<script setup>
// Formulario de transición: solo pide los datos que exige el destino. El servidor valida estado, rol y motivo,
// y registra actor, fecha y motivo. La clave de idempotencia evita repetir pagos o despachos por doble clic.
import { computed } from 'vue';
import FormField from './FormField.vue';
import { api } from '../services/api.js';
import { useForm } from '../composables/useForm.js';
import { useOptions } from '../composables/useOptions.js';
import { uuid } from '../lib/ids.js';
import { actionCopy } from '../lib/workflow.js';

const props = defineProps({ order: { type: Object, required: true }, action: { type: Object, required: true } });
const emit = defineEmits(['done', 'cancel']);
const key = uuid();
const destino = props.action.destino;
const methods = destino === 'Pagado' ? useOptions('metodos_pago') : null;
const carriers = destino === 'Despachado' ? useOptions('transportistas') : null;
const copy = computed(() => actionCopy[destino] || { label: props.action.accion, help: '' });
const form = useForm({ motivo: '', id_metodo_pago: '', referencia: '', id_transportista: '', guia: '', receptor: '' }, {
  validate: v => ({
    ...(props.action.requiere_motivo && v.motivo.trim().length < 5 ? { motivo: 'Indica el motivo (mínimo 5 caracteres).' } : {}),
    ...(destino === 'Entregado' && !v.receptor.trim() ? { receptor: 'Escribe quién recibió el pedido.' } : {}),
  }),
});
async function submit() {
  const r = await form.submit(async v => {
    const body = { destino, motivo: v.motivo || undefined };
    if (destino === 'Pagado') Object.assign(body, { id_metodo_pago: v.id_metodo_pago || undefined, referencia: v.referencia || undefined });
    if (destino === 'Despachado') Object.assign(body, { id_transportista: v.id_transportista || undefined, guia: v.guia || undefined });
    if (destino === 'Entregado') body.receptor = v.receptor;
    return (await api.post(`/admin/pedidos/${props.order.id_pedido}/transicion`, body, { idempotencyKey: key })).data;
  });
  if (r) emit('done', r);
}
</script>

<template>
  <form class="vstack gap-3" novalidate @submit.prevent="submit">
    <p>{{ copy.help }}</p>
    <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
    <template v-if="destino === 'Pagado'">
      <FormField id="t-met" v-slot="{ attrs }" label="Método de pago" hint="Por defecto: Efectivo." :error="form.errors.id_metodo_pago">
        <select v-bind="attrs" v-model="form.values.id_metodo_pago" class="form-select"><option value="">Efectivo</option><option v-for="m in methods.items.value.filter(o => o.activo)" :key="m.value" :value="m.value">{{ m.label }}</option></select>
      </FormField>
      <FormField id="t-ref" v-slot="{ attrs }" label="Referencia del pago (opcional)" :error="form.errors.referencia"><input v-bind="attrs" v-model="form.values.referencia" class="form-control" maxlength="160"></FormField>
    </template>
    <template v-if="destino === 'Despachado'">
      <FormField id="t-car" v-slot="{ attrs }" label="Transportista" :hint="order.modalidad_entrega === 'delivery' ? 'Obligatorio para entregas a domicilio.' : 'Por defecto: Retiro en tienda MICHOKS.'" :error="form.errors.id_transportista">
        <select v-bind="attrs" v-model="form.values.id_transportista" class="form-select"><option value="">{{ order.modalidad_entrega === 'delivery' ? 'Selecciona…' : 'Retiro en tienda MICHOKS' }}</option><option v-for="c in carriers.items.value.filter(o => o.activo)" :key="c.value" :value="c.value">{{ c.label }}</option></select>
      </FormField>
      <FormField id="t-guia" v-slot="{ attrs }" label="Guía (opcional)" :error="form.errors.guia"><input v-bind="attrs" v-model="form.values.guia" class="form-control" maxlength="100"></FormField>
    </template>
    <FormField v-if="destino === 'Entregado'" id="t-rec" v-slot="{ attrs }" label="Recibido por" :error="form.errors.receptor" required><input v-bind="attrs" v-model="form.values.receptor" class="form-control" maxlength="160"></FormField>
    <FormField id="t-mot" v-slot="{ attrs }" :label="action.requiere_motivo ? 'Motivo' : 'Observación (opcional)'" :error="form.errors.motivo" :required="action.requiere_motivo">
      <textarea v-bind="attrs" v-model="form.values.motivo" class="form-control" maxlength="500"></textarea>
    </FormField>
    <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end">
      <button class="btn btn-outline-secondary" type="button" @click="emit('cancel')">Cancelar</button>
      <button class="btn" :class="copy.tone === 'danger' ? 'btn-danger' : 'btn-primary'" type="submit" :disabled="form.submitting.value">{{ form.submitting.value ? 'Procesando…' : copy.label }}</button>
    </div>
  </form>
</template>
