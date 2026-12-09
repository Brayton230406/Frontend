<script setup>
// Facturas emitidas: no se editan. Se anulan con nota de crédito y motivo; un pedido no despachado puede refacturarse.
import { ref } from 'vue';
import DataState from '../../components/DataState.vue';
import PagerNav from '../../components/PagerNav.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import ModalDialog from '../../components/ModalDialog.vue';
import FormField from '../../components/FormField.vue';
import { listInvoices, annulInvoice } from '../../services/admin-orders.service.js';
import { useListQuery } from '../../composables/useListQuery.js';
import { useForm } from '../../composables/useForm.js';
import { notify } from '../../composables/useFeedback.js';
import { uuid } from '../../lib/ids.js';
import { formatMoney, formatDateTime } from '../../lib/format.js';
import { invoiceTone } from '../../lib/workflow.js';

const list = useListQuery(listInvoices, { defaults: { q: '', estado: '' }, pageSize: 20 });
const annulling = ref(null);
let key = null;
const form = useForm({ motivo: '' }, { validate: v => (v.motivo.trim().length < 5 ? { motivo: 'Indica el motivo (5 a 500 caracteres).' } : {}) });
function open(f) { annulling.value = f; key = uuid(); form.reset({ motivo: '' }); }
async function annul() {
  const r = await form.submit(async v => await annulInvoice(annulling.value.id_factura, v.motivo, key));
  if (!r) return;
  notify(`Factura anulada con la nota de crédito ${r.nota_credito}.`); annulling.value = null; list.retry();
}
</script>

<template>
  <div class="page-head"><div><h1>Facturas</h1><p>Una factura emitida no se modifica: se anula con nota de crédito y queda el motivo y el responsable.</p></div></div>
  <form class="toolbar" role="search" @submit.prevent="list.apply()">
    <div class="field wide"><label for="f-q">Buscar</label><input id="f-q" v-model="list.filters.q" class="form-control" type="search" placeholder="Número, cliente o identificación" @input="list.search()"></div>
    <div class="field"><label for="f-e">Estado</label><select id="f-e" v-model="list.filters.estado" class="form-select" @change="list.apply()"><option value="">Todas</option><option>Emitida</option><option>Anulada</option></select></div>
  </form>
  <DataState :loading="list.loading.value" :error="list.error.value" :empty="!list.data.value.length" empty-title="Sin facturas para estos filtros." @retry="list.retry()">
    <div class="table-responsive table-wrap">
      <table class="table table-hover align-middle data responsive">
        <caption class="visually-hidden">Facturas</caption>
        <thead><tr><th>Número</th><th>Cliente</th><th>Pedido</th><th>Estado</th><th class="num">Total</th><th class="num">Pagado</th><th><span class="visually-hidden">Acciones</span></th></tr></thead>
        <tbody>
          <tr v-for="f in list.data.value" :key="f.id_factura" :class="{ 'is-muted': f.es_anulado }">
            <td data-label="Número"><strong>{{ f.numero }}</strong><br><span class="text-body-secondary small">{{ formatDateTime(f.fecha_emision) }}</span></td>
            <td data-label="Cliente">{{ f.cliente }}<br><span class="text-body-secondary small">{{ f.identificacion }}</span></td>
            <td data-label="Pedido"><RouterLink :to="{ name: 'admin-pedido', params: { id: f.id_pedido } }">#{{ f.id_pedido }}</RouterLink> <span class="text-body-secondary small">{{ f.estado_pedido }}</span></td>
            <td data-label="Estado"><StatusBadge :tone="invoiceTone(f.estado)" :label="f.estado" /><br><span v-if="f.nota_credito" class="small text-body-secondary">NC {{ f.nota_credito }}</span></td>
            <td class="num" data-label="Total">{{ formatMoney(f.total) }}</td>
            <td class="num" data-label="Pagado">{{ formatMoney(f.pagado) }}</td>
            <td><RouterLink v-if="Number(f.pagado) >= Number(f.total)" class="btn btn-sm btn-ghost" :to="{ name: 'admin-factura', params: { id: f.id_factura } }">Ver factura<span class="visually-hidden"> {{ f.numero }}</span></RouterLink>
              <button v-for="a in f.acciones" :key="a.destino" class="btn btn-sm btn-danger" type="button" @click="open(f)">{{ a.accion }}<span class="visually-hidden"> {{ f.numero }}</span></button>
              <span v-if="!f.acciones.length && !f.es_anulado" class="small text-body-secondary">Pedido {{ f.estado_pedido.toLowerCase() }}: no se anula</span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :page="list.page.value" :pages="list.pages.value" :total="list.total.value" label="facturas" @go="list.goTo" />
  </DataState>
  <ModalDialog :open="!!annulling" :title="annulling ? 'Anular factura ' + annulling.numero : ''" @close="annulling = null">
    <form v-if="annulling" class="vstack gap-3" novalidate @submit.prevent="annul">
      <p class="alert alert-warning">Se emitirá la nota de crédito NC-{{ annulling.numero }} por {{ formatMoney(annulling.total) }}. La factura quedará Anulada y no se puede revertir.</p>
      <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>
      <FormField id="an-mot" v-slot="{ attrs }" label="Motivo" :error="form.errors.motivo" required><textarea v-bind="attrs" v-model="form.values.motivo" class="form-control" maxlength="500"></textarea></FormField>
      <div class="d-flex flex-wrap align-items-center gap-2" style="justify-content:flex-end"><button class="btn btn-outline-secondary" type="button" @click="annulling = null">Cancelar</button><button class="btn btn-danger" type="submit" :disabled="form.submitting.value">Anular con nota de crédito</button></div>
    </form>
  </ModalDialog>
</template>
