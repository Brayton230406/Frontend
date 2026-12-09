<script setup>
// Kardex: cada movimiento con fecha/hora, lote, tipo, cantidad, saldo resultante, referencia, responsable, motivo y observación.
// No se edita: los errores se corrigen con un movimiento compensatorio enlazado al original.
import { ref, watch } from 'vue';
import DataState from '../../components/DataState.vue';
import PagerNav from '../../components/PagerNav.vue';
import SearchSelect from '../../components/SearchSelect.vue';
import ModalDialog from '../../components/ModalDialog.vue';
import FormField from '../../components/FormField.vue';
import { api } from '../../services/api.js';
import { useListQuery } from '../../composables/useListQuery.js';
import { useOptions } from '../../composables/useOptions.js';
import { useAsync } from '../../composables/useAsync.js';
import { useForm } from '../../composables/useForm.js';
import { notify } from '../../composables/useFeedback.js';
import { uuid } from '../../lib/ids.js';
import { businessToday, formatDate, formatDateTime, formatMoney, formatNumber } from '../../lib/format.js';

const today = businessToday();
const products = useOptions('productos');
const types = useOptions('tipos_movimiento');
const reasons = useOptions('motivos');
const list = useListQuery(params => api.get('/admin/kardex', params), { defaults: { producto: '', lote: '', desde: '', hasta: '', tipo: '', motivo: '' }, pageSize: 25 });
const lots = useAsync(async () => list.filters.producto ? (await api.get(`/admin/productos/${list.filters.producto}/lotes`)).data : [], { initial: [] });
watch(() => list.filters.producto, () => lots.run());
function setProduct(value) { list.filters.producto = value || ''; list.filters.lote = ''; list.apply(); }

const correcting = ref(null);
let key = null;
const form = useForm({ cantidad: '', observacion: '' }, {
  validate: v => ({
    ...(v.cantidad !== '' && !(Number(v.cantidad) > 0) ? { cantidad: 'Indica una cantidad mayor que cero o déjalo vacío para corregir todo.' } : {}),
    ...(String(v.observacion).trim().length < 5 ? { observacion: 'Explica la corrección (5 a 500 caracteres).' } : {}),
  }),
});
function openCorrection(row) { correcting.value = row; key = uuid(); form.reset({ cantidad: '', observacion: '' }); }
async function correct() {
  const r = await form.submit(async v => (await api.post(`/admin/kardex/${correcting.value.id}/correccion`, { cantidad: v.cantidad === '' ? null : String(v.cantidad), observacion: v.observacion }, { idempotencyKey: key })).data);
  if (!r) return;
  notify(`Corrección registrada como movimiento #${r.id_movimiento}.`);
  correcting.value = null; list.retry();
}
</script>

<template>
  <div class="page-head"><div><h1>Kardex</h1><p>Historial inmutable de movimientos. Filtra por producto, lote, fechas, tipo de movimiento o motivo.</p></div></div>
  <form class="toolbar" @submit.prevent="list.apply()">
    <div class="field wide"><label for="k-prod">Producto</label><SearchSelect id="k-prod" :model-value="list.filters.producto" :options="products.items.value" placeholder="Todos" @update:model-value="setProduct" /></div>
    <div class="field"><label for="k-lote">Lote</label>
      <select id="k-lote" v-model="list.filters.lote" class="form-select" :disabled="!list.filters.producto" @change="list.apply()">
        <option value="">{{ list.filters.producto ? 'Todos los lotes' : 'Elige un producto' }}</option>
        <option v-for="l in lots.data.value" :key="l.id_lote" :value="l.id_lote">{{ l.codigo_lote }} · caduca {{ formatDate(l.fecha_caducidad) }}{{ l.vencido ? ' · vencido' : '' }}</option>
      </select>
    </div>
    <div class="field"><label for="k-desde">Desde</label><input id="k-desde" v-model="list.filters.desde" class="form-control" type="date" :max="list.filters.hasta || today" @change="list.apply()"></div>
    <div class="field"><label for="k-hasta">Hasta</label><input id="k-hasta" v-model="list.filters.hasta" class="form-control" type="date" :min="list.filters.desde || undefined" :max="today" @change="list.apply()"></div>
    <div class="field"><label for="k-tipo">Movimiento</label><select id="k-tipo" v-model="list.filters.tipo" class="form-select" @change="list.apply()"><option value="">Todos</option><option v-for="t in types.items.value" :key="t.value" :value="t.value">{{ t.label }}</option></select></div>
    <div class="field"><label for="k-motivo">Motivo</label><select id="k-motivo" v-model="list.filters.motivo" class="form-select" @change="list.apply()"><option value="">Todos</option><option v-for="r in reasons.items.value" :key="r.value" :value="r.codigo">{{ r.label }}</option><option value="CORRECCION">Corrección</option><option value="ARMADO">Armado</option></select></div>
    <button class="btn btn-ghost" type="button" @click="list.reset()">Limpiar</button>
  </form>
  <DataState :loading="list.loading.value" :error="list.error.value" :empty="!list.data.value.length" empty-title="Sin movimientos para estos filtros." @retry="list.retry()">
    <div class="table-responsive table-wrap">
      <table class="table table-hover align-middle data responsive">
        <caption class="visually-hidden">Movimientos de inventario</caption>
        <thead><tr><th>Fecha y hora</th><th>Producto · lote</th><th>Movimiento</th><th class="num">Cantidad</th><th class="num">Costo unitario · total</th><th class="num">Saldo</th><th>Referencia</th><th>Responsable · motivo</th><th><span class="visually-hidden">Acciones</span></th></tr></thead>
        <tbody>
          <tr v-for="m in list.data.value" :key="m.id">
            <td data-label="Fecha y hora">{{ formatDateTime(m.fecha) }}<br><span v-if="m.fecha_efectiva && m.fecha_efectiva !== String(m.fecha).slice(0, 10)" class="text-body-secondary small">Efectiva {{ formatDate(m.fecha_efectiva) }}</span><span class="text-body-secondary small"> · #{{ m.id }}</span></td>
            <td data-label="Producto · lote"><strong>{{ m.producto }}</strong><br><span class="text-body-secondary small">{{ m.codigo_lote || 'Sin lote' }}<template v-if="m.fecha_caducidad"> · caduca {{ formatDate(m.fecha_caducidad) }}</template> · {{ m.ubicacion }}</span></td>
            <td data-label="Movimiento">{{ m.movimiento }}
              <br v-if="m.id_movimiento_corregido || m.corregido_por"><span v-if="m.id_movimiento_corregido" class="badge rounded-pill bg-info-subtle text-info-emphasis">Corrige #{{ m.id_movimiento_corregido }}</span>
              <span v-if="m.corregido_por" class="badge rounded-pill bg-warning-subtle text-warning-emphasis">Corregido por #{{ m.corregido_por }}</span></td>
            <td class="num" data-label="Cantidad" :style="{ color: m.unidades < 0 ? 'var(--danger)' : 'var(--ok)', fontWeight: 800 }">{{ m.unidades > 0 ? '+' : '' }}{{ formatNumber(m.unidades) }}</td>
            <td class="num" data-label="Costo unitario · total"><template v-if="m.costo_unitario != null">{{ formatMoney(m.costo_unitario) }}<br><span class="text-body-secondary small">{{ formatMoney(m.costo_total) }}</span></template><span v-else class="text-body-secondary">—</span></td>
            <td class="num" data-label="Saldo">{{ formatNumber(m.saldo) }}<br><span class="text-body-secondary small">lote {{ formatNumber(m.saldo_lote) }}</span></td>
            <td data-label="Referencia" class="small">{{ m.referencia }}<br><span v-if="m.documento_tipo" class="text-body-secondary">{{ m.documento_tipo }} #{{ m.documento_id }}</span></td>
            <td data-label="Responsable · motivo" class="small">{{ m.responsable || 'Sistema' }}<br><span class="text-body-secondary">{{ m.motivo || '—' }}</span><br v-if="m.observacion"><span v-if="m.observacion">{{ m.observacion }}</span></td>
            <td><button v-if="!m.id_movimiento_corregido" class="btn btn-sm btn-ghost" type="button" @click="openCorrection(m)">Corregir<span class="visually-hidden"> movimiento {{ m.id }}</span></button></td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :page="list.page.value" :pages="list.pages.value" :total="list.total.value" label="movimientos" @go="list.goTo" />
  </DataState>

  <ModalDialog :open="!!correcting" title="Corregir movimiento" @close="correcting = null">
    <form v-if="correcting" class="vstack gap-3" novalidate @submit.prevent="correct">
      <p class="small">Se registrará un movimiento compensatorio de sentido contrario sobre <strong>{{ correcting.producto }} · {{ correcting.codigo_lote || 'sin lote' }}</strong> ({{ correcting.movimiento }}, {{ formatNumber(correcting.unidades) }}). El original no se borra.</p>
      <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
      <FormField id="c-cant" v-slot="{ attrs }" label="Cantidad a corregir" :hint="`Vacío = toda la cantidad pendiente (${formatNumber(Math.abs(correcting.unidades))}).`" :error="form.errors.cantidad">
        <input v-bind="attrs" v-model="form.values.cantidad" class="form-control" type="number" min="0.001" step="any">
      </FormField>
      <FormField id="c-obs" v-slot="{ attrs }" label="Motivo de la corrección" :error="form.errors.observacion" required><textarea v-bind="attrs" v-model="form.values.observacion" class="form-control" maxlength="500"></textarea></FormField>
      <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end"><button class="btn btn-outline-secondary" type="button" @click="correcting = null">Cancelar</button><button class="btn btn-primary" type="submit" :disabled="form.submitting.value">Registrar corrección</button></div>
    </form>
  </ModalDialog>
</template>
