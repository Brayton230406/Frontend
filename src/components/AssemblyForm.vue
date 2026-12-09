<script setup>
// Armado en tienda: descuenta componentes (FEFO/FIFO de cada uno) y suma cajas en un lote ARM-… en una sola transacción.
import { ref, computed } from 'vue';
import FormField from './FormField.vue';
import { api } from '../services/api.js';
import { useForm } from '../composables/useForm.js';
import { useOptions } from '../composables/useOptions.js';
import { uuid } from '../lib/ids.js';
import { formatDate, formatNumber } from '../lib/format.js';

const props = defineProps({ product: { type: Object, required: true } });
const emit = defineEmits(['done', 'cancel']);
const locations = useOptions('ubicaciones');
const key = uuid();
const result = ref(null);
const form = useForm({ cantidad: 1, id_ubicacion: props.product.lotes[0]?.id_ubicacion || '', observacion: '' }, {
  validate: v => ({
    ...(!Number.isInteger(Number(v.cantidad)) || Number(v.cantidad) < 1 ? { cantidad: 'Indica cajas enteras mayores que cero.' } : {}),
    ...(Number(v.cantidad) > (props.product.armables ?? 0) ? { cantidad: `Con el stock actual solo alcanzan ${props.product.armables ?? 0} cajas.` } : {}),
    ...(!v.id_ubicacion ? { id_ubicacion: 'Elige dónde quedan las cajas armadas.' } : {}),
  }),
});
const needs = computed(() => props.product.componentes_detalle.map(c => ({ ...c, total: c.cantidad * Number(form.values.cantidad || 0) })));
async function submit() {
  const r = await form.submit(async v => (await api.post('/admin/inventario/armado', { id_producto: props.product.id_producto, id_ubicacion: v.id_ubicacion, cantidad: Number(v.cantidad), observacion: v.observacion || undefined }, { idempotencyKey: key })).data);
  if (r) result.value = r;
}
</script>

<template>
  <div v-if="result" class="vstack gap-3" role="status">
    <p class="alert alert-success"><strong>Armado #{{ result.id_armado }} registrado.</strong> Lote {{ result.codigo_lote }} (caduca {{ formatDate(result.fecha_caducidad) }}). Saldo de cajas: {{ formatNumber(result.saldo_producto) }}.</p>
    <p class="small text-body-secondary">En el Kardex verás una salida por armado por cada componente y la entrada de las cajas. Venderlas no vuelve a descontar componentes.</p>
    <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end"><button class="btn btn-primary" type="button" @click="emit('done')">Listo</button></div>
  </div>
  <form v-else class="vstack gap-3" novalidate @submit.prevent="submit">
    <p v-if="form.formError.value" class="alert alert-danger" role="alert" style="white-space:pre-line">{{ form.formError.value }}</p>
    <div class="grid-2">
      <FormField id="arm-cant" v-slot="{ attrs }" label="Cajas a armar" :hint="`Alcanza para ${product.armables ?? 0}.`" :error="form.errors.cantidad" required>
        <input v-bind="attrs" v-model.number="form.values.cantidad" class="form-control" type="number" min="1" step="1" inputmode="numeric">
      </FormField>
      <FormField id="arm-ubi" v-slot="{ attrs }" label="Ubicación de las cajas" :error="form.errors.id_ubicacion" required>
        <select v-bind="attrs" v-model="form.values.id_ubicacion" class="form-select"><option value="">Selecciona…</option><option v-for="o in locations.items.value" :key="o.value" :value="o.value">{{ o.label }}</option></select>
      </FormField>
    </div>
    <table class="table table-hover align-middle data"><caption>Se descontará</caption>
      <thead><tr><th>Componente</th><th class="num">Necesario</th><th class="num">Disponible</th></tr></thead>
      <tbody><tr v-for="c in needs" :key="c.id_componente"><td>{{ c.nombre }}</td><td class="num">{{ c.total }}</td><td class="num" :style="c.total > c.disponible ? 'color:var(--danger);font-weight:800' : ''">{{ formatNumber(c.disponible) }}</td></tr></tbody>
    </table>
    <FormField id="arm-obs" v-slot="{ attrs }" label="Observación (opcional)" :error="form.errors.observacion"><input v-bind="attrs" v-model="form.values.observacion" class="form-control" maxlength="500"></FormField>
    <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end">
      <button class="btn btn-outline-secondary" type="button" @click="emit('cancel')">Cancelar</button>
      <button class="btn btn-primary" type="submit" :disabled="form.submitting.value">{{ form.submitting.value ? 'Armando…' : 'Armar' }}</button>
    </div>
  </form>
</template>
