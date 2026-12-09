<script setup>
// Ajuste trazable: el servidor descuenta del lote elegido, actualiza la disponibilidad y escribe el Kardex en una transacción.
// La clave de idempotencia se crea al abrir el formulario y se reutiliza en reintentos: un doble clic no duplica la baja.
import { ref, computed, watch } from 'vue';
import FormField from './FormField.vue';
import { api } from '../services/api.js';
import { useForm } from '../composables/useForm.js';
import { useOptions } from '../composables/useOptions.js';
import { uuid } from '../lib/ids.js';
import { businessToday, formatDate, formatNumber } from '../lib/format.js';
import { validateAdjustment } from '../lib/validation.js';

const props = defineProps({ product: { type: Object, required: true }, lot: { type: Object, default: null } });
const emit = defineEmits(['done', 'cancel']);
const today = businessToday();
const reasons = useOptions('motivos');
const locations = useOptions('ubicaciones');
const key = uuid();
const result = ref(null);
const root = ref(null);
const newLot = ref(false);
const form = useForm({
  id_producto: props.product.id_producto, id_existencia: props.lot?.id_existencia || '', id_motivo_ajuste: '', cantidad: props.lot?.vencido ? String(props.lot.cantidad) : '',
  direccion: '', fecha_efectiva: today, observacion: '', id_ubicacion: '', lote: { codigo_lote: '', fecha_caducidad: '' },
}, { validate });
const reason = computed(() => reasons.items.value.find(r => r.value === form.values.id_motivo_ajuste));
const inflow = computed(() => reason.value && (reason.value.signo === 1 || (reason.value.signo === 0 && form.values.direccion === 'entrada')));
const lot = computed(() => props.product.lotes.find(l => l.id_existencia === form.values.id_existencia));
const activeReasons = computed(() => reasons.items.value.filter(r => r.activo));
watch(() => reasons.items.value, list => {
  if (props.lot?.vencido && !form.values.id_motivo_ajuste) form.values.id_motivo_ajuste = list.find(r => r.codigo === 'CADUCIDAD')?.value || '';
}, { immediate: true });
watch(inflow, value => { if (!value) newLot.value = false; });

function validate(v) {
  const errors = validateAdjustment({ ...v, id_existencia: newLot.value ? 'nuevo' : v.id_existencia }, { today, lot: lot.value, reason: reason.value });
  if (newLot.value) {
    if (!v.id_ubicacion) errors.id_ubicacion = 'Elige la ubicación.';
    if (!v.lote.codigo_lote) errors['lote.codigo_lote'] = 'Escribe el código del lote.';
    if (props.product.requiere_caducidad && !v.lote.fecha_caducidad) errors['lote.fecha_caducidad'] = 'Este producto exige caducidad.';
  }
  return errors;
}
async function submit() {
  const response = await form.submit(async v => {
    const body = { id_producto: v.id_producto, id_motivo_ajuste: v.id_motivo_ajuste, cantidad: String(v.cantidad), fecha_efectiva: v.fecha_efectiva, observacion: v.observacion, direccion: reason.value?.signo === 0 ? v.direccion : undefined };
    if (newLot.value) Object.assign(body, { id_ubicacion: v.id_ubicacion, lote: { codigo_lote: v.lote.codigo_lote, fecha_caducidad: v.lote.fecha_caducidad || null } });
    else body.id_existencia = v.id_existencia;
    return (await api.post('/admin/inventario/ajustes', body, { idempotencyKey: key })).data;
  }, { root: root.value });
  if (response) result.value = response;
}
</script>

<template>
  <div v-if="result" class="vstack gap-3" role="status">
    <p class="alert alert-success"><strong>Ajuste #{{ result.id_ajuste }} registrado.</strong> Movimiento #{{ result.id_movimiento }} en el Kardex con fecha efectiva {{ formatDate(result.fecha_efectiva) }}.</p>
    <dl class="kv">
      <dt>Saldo del lote</dt><dd>{{ formatNumber(result.saldo_existencia) }}</dd>
      <dt>Saldo del producto</dt><dd>{{ formatNumber(result.saldo_producto) }}</dd>
      <dt v-if="result.reservas_reasignadas">Reservas reasignadas</dt><dd v-if="result.reservas_reasignadas">{{ result.reservas_reasignadas }} a otros lotes vigentes</dd>
    </dl>
    <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end">
      <RouterLink class="btn btn-outline-secondary" :to="{ path: '/admin/kardex', query: { producto: product.id_producto, lote: lot?.id_lote } }">Ver en el Kardex</RouterLink>
      <button class="btn btn-primary" type="button" @click="emit('done')">Listo</button>
    </div>
  </div>
  <form v-else ref="root" class="vstack gap-3" novalidate @submit.prevent="submit">
    <p class="text-body-secondary small" style="margin:0">{{ product.nombre }} · política {{ product.politica }}</p>
    <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
    <div class="grid-2">
      <FormField id="adj-motivo" v-slot="{ attrs }" label="Motivo" :error="form.errors.id_motivo_ajuste" required>
        <select v-bind="attrs" v-model="form.values.id_motivo_ajuste" class="form-select">
          <option value="">Selecciona…</option>
          <option v-for="r in activeReasons" :key="r.value" :value="r.value">{{ r.label }} · {{ r.signo === -1 ? 'resta' : r.signo === 1 ? 'suma' : 'según conteo' }}</option>
        </select>
      </FormField>
      <FormField v-if="reason?.signo === 0" id="adj-dir" v-slot="{ attrs }" label="¿Suma o resta?" :error="form.errors.direccion" required>
        <select v-bind="attrs" v-model="form.values.direccion" class="form-select"><option value="">Selecciona…</option><option value="entrada">Suma (entrada)</option><option value="salida">Resta (salida)</option></select>
      </FormField>
    </div>
    <label v-if="inflow" class="check"><input v-model="newLot" class="form-check-input" type="checkbox"> Las unidades corresponden a un lote o ubicación nuevos</label>
    <FormField v-if="!newLot" id="adj-lote" v-slot="{ attrs }" label="Lote y ubicación" :error="form.errors.id_existencia" required>
      <select v-bind="attrs" v-model="form.values.id_existencia" class="form-select">
        <option value="">Selecciona…</option>
        <option v-for="l in product.lotes" :key="l.id_existencia" :value="l.id_existencia">
          {{ l.codigo_lote || 'Sin lote' }} · {{ l.ubicacion }} · {{ formatNumber(l.cantidad) }} u. · caduca {{ formatDate(l.fecha_caducidad) }}{{ l.vencido ? ' · VENCIDO' : '' }}
        </option>
      </select>
    </FormField>
    <div v-else class="grid-3">
      <FormField id="adj-ubi" v-slot="{ attrs }" label="Ubicación" :error="form.errors.id_ubicacion" required>
        <select v-bind="attrs" v-model="form.values.id_ubicacion" class="form-select"><option value="">Selecciona…</option><option v-for="o in locations.items.value" :key="o.value" :value="o.value">{{ o.label }}</option></select>
      </FormField>
      <FormField id="adj-cod" v-slot="{ attrs }" label="Código de lote" :error="form.errors['lote.codigo_lote']" required><input v-bind="attrs" v-model="form.values.lote.codigo_lote" class="form-control" maxlength="80"></FormField>
      <FormField id="adj-cad" v-slot="{ attrs }" label="Caducidad" :error="form.errors['lote.fecha_caducidad']" :required="product.requiere_caducidad"><input v-bind="attrs" v-model="form.values.lote.fecha_caducidad" class="form-control" type="date"></FormField>
    </div>
    <p v-if="reason?.requiere_lote_vencido" class="alert alert-info small" style="margin:0">La baja por caducidad solo acepta lotes vencidos a la fecha efectiva. Si el lote tiene reservas, se reasignan a otro lote vigente según {{ product.politica }}.</p>
    <div class="grid-2">
      <FormField id="adj-cant" v-slot="{ attrs }" label="Cantidad (unidades mínimas)" :hint="lot ? `Hay ${formatNumber(lot.cantidad)} en este lote (${formatNumber(lot.reservado)} reservadas).` : ''" :error="form.errors.cantidad" required>
        <input v-bind="attrs" v-model="form.values.cantidad" class="form-control" type="number" min="0.001" step="any" inputmode="decimal">
      </FormField>
      <FormField id="adj-fecha" v-slot="{ attrs }" label="Fecha efectiva" hint="Día en que ocurrió el hecho; no puede ser futura." :error="form.errors.fecha_efectiva" required>
        <input v-bind="attrs" v-model="form.values.fecha_efectiva" class="form-control" type="date" :max="today" :min="lot?.fecha_ingreso || undefined">
      </FormField>
    </div>
    <FormField id="adj-obs" v-slot="{ attrs }" label="Observación" hint="Queda en el Kardex junto con tu usuario." :error="form.errors.observacion" required>
      <textarea v-bind="attrs" v-model="form.values.observacion" class="form-control" maxlength="500" placeholder="Ej.: 6 botellas vencidas retiradas de la percha A1"></textarea>
    </FormField>
    <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end">
      <button class="btn btn-outline-secondary" type="button" @click="emit('cancel')">Cancelar</button>
      <button class="btn btn-primary" type="submit" :disabled="form.submitting.value" :aria-busy="form.submitting.value">{{ form.submitting.value ? 'Registrando…' : 'Registrar ajuste' }}</button>
    </div>
  </form>
</template>
