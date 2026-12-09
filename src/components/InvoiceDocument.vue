<script setup>
// Factura lista para ver e imprimir (o guardar como PDF desde el navegador). Misma presentación para el
// cliente y para administración; los datos fiscales son los congelados al emitirla.
import { computed } from 'vue';
import StatusBadge from './StatusBadge.vue';
import { formatMoney, formatDateTime, formatNumber } from '../lib/format.js';
import { invoiceTone } from '../lib/workflow.js';

const props = defineProps({ invoice: { type: Object, required: true } });
const f = computed(() => props.invoice);
const products = computed(() => Number(f.value.subtotal) - Number(f.value.entrega || 0));
const balance = computed(() => Math.max(0, Number(f.value.total) - Number(f.value.pagado)));
const rate = computed(() => {
  const r = f.value.lineas.find(l => l.tasa)?.tasa;
  return r ? `${formatNumber(Number(r) * 100)} %` : '';
});
const delivery = computed(() => f.value.modalidad_entrega === 'delivery'
  ? `Entrega a domicilio${f.value.direccion_entrega ? ' · ' + f.value.direccion_entrega + ', ' + f.value.ciudad_entrega : ''}`
  : 'Retiro en tienda');
const methodLabel = p => (p.metodo === 'Simulación' ? 'Tarjeta (pago simulado)' : p.metodo);
const print = () => window.print();
</script>

<template>
  <article class="invoice-sheet card card-body" :aria-label="`Factura ${f.numero}`">
    <div class="d-flex flex-wrap justify-content-between align-items-start gap-3">
      <div>
        <p class="invoice-brand">MICHOKS</p>
        <p class="small text-body-secondary mb-0">Licorería · Buenos momentos<br>Venta exclusiva a mayores de 18 años</p>
      </div>
      <div class="text-end">
        <h1 class="h3 mb-1">Factura {{ f.numero }}</h1>
        <p class="small mb-1">Emitida el {{ formatDateTime(f.fecha_emision) }}</p>
        <StatusBadge :tone="invoiceTone(f.estado)" :label="f.estado" />
        <StatusBadge v-if="!balance && !f.es_anulado" tone="ok" label="Pagada" />
      </div>
    </div>

    <p v-if="f.es_anulado" class="alert alert-danger mt-3 mb-0" role="note">
      Factura anulada<span v-if="f.nota_credito"> con la nota de crédito {{ f.nota_credito.numero }} del {{ formatDateTime(f.nota_credito.fecha) }}: {{ f.nota_credito.motivo }}</span>.
    </p>

    <div class="row g-3 mt-1">
      <section class="col-sm-6">
        <h2 class="h6 text-uppercase text-body-secondary">Cliente</h2>
        <p class="mb-0"><strong>{{ f.razon_social }}</strong><br>
          {{ f.tipo_identificacion }} {{ f.identificacion }}<br>
          {{ f.direccion_fiscal }}<br>
          <span v-if="f.email">{{ f.email }}</span></p>
      </section>
      <section class="col-sm-6">
        <h2 class="h6 text-uppercase text-body-secondary">Pedido</h2>
        <p class="mb-0">Pedido #{{ f.id_pedido }} · {{ formatDateTime(f.fecha_pedido) }}<br>
          {{ delivery }}<br>
          Estado: {{ f.estado_pedido }}</p>
      </section>
    </div>

    <div class="table-responsive mt-3">
      <table class="table table-sm align-middle invoice-lines">
        <caption class="visually-hidden">Productos facturados</caption>
        <thead><tr><th scope="col" class="num">Cant.</th><th scope="col">Descripción</th><th scope="col" class="num">P. unitario</th><th scope="col" class="num">Base</th><th scope="col" class="num">IVA {{ rate }}</th><th scope="col" class="num">Total</th></tr></thead>
        <tbody>
          <tr v-for="l in f.lineas" :key="l.id_detalle_factura">
            <td class="num">{{ formatNumber(l.cantidad) }}</td>
            <td>{{ l.descripcion }} <span v-if="l.sku" class="small text-body-secondary">· {{ l.sku }}</span>
              <span v-if="l.componentes.length" class="d-block small text-body-secondary">Incluye: {{ l.componentes.map(c => `${formatNumber(c.cantidad)} ${c.nombre}`).join(', ') }}</span></td>
            <td class="num">{{ formatMoney(l.precio_unitario) }}</td>
            <td class="num">{{ formatMoney(l.base_imponible) }}</td>
            <td class="num">{{ formatMoney(l.impuesto) }}</td>
            <td class="num">{{ formatMoney(l.total_linea) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="row g-3">
      <section class="col-md-7">
        <h2 class="h6 text-uppercase text-body-secondary">Pagos aplicados</h2>
        <ul class="list-unstyled small mb-0">
          <li v-for="(p, i) in f.pagos" :key="i">{{ formatDateTime(p.fecha) }} · {{ methodLabel(p) }} · <strong>{{ formatMoney(p.importe) }}</strong><span v-if="p.referencia"> · ref. {{ p.referencia }}</span></li>
        </ul>
      </section>
      <section class="col-md-5">
        <dl class="kv invoice-totals mb-0">
          <dt>Subtotal productos</dt><dd>{{ formatMoney(products) }}</dd>
          <dt>IVA {{ rate }}</dt><dd>{{ formatMoney(f.impuesto) }}</dd>
          <template v-if="f.entrega"><dt>Entrega a domicilio</dt><dd>{{ formatMoney(f.entrega) }}</dd></template>
          <dt class="fs-5">Total</dt><dd class="fs-5"><strong>{{ formatMoney(f.total) }}</strong></dd>
          <dt>Pagado</dt><dd>{{ formatMoney(f.pagado) }}</dd>
          <dt>Saldo</dt><dd>{{ formatMoney(balance) }}</dd>
        </dl>
      </section>
    </div>

    <p class="small text-body-secondary mt-3 mb-0">
      Precios en {{ f.moneda }}. Comprobante de demostración académica: no reemplaza un comprobante electrónico autorizado por el SRI.
    </p>
    <div class="d-flex flex-wrap gap-2 mt-3 no-print">
      <button class="btn btn-primary" type="button" @click="print">Imprimir o guardar PDF</button>
      <slot name="actions" />
    </div>
  </article>
</template>

<style>
.invoice-brand { font-family: var(--font-display, inherit); font-size: 2rem; font-weight: 800; letter-spacing: .04em; margin: 0; }
.invoice-lines .num, .invoice-totals dd { text-align: right; }
@media print {
  body * { visibility: hidden; }
  .invoice-sheet, .invoice-sheet * { visibility: visible; }
  .invoice-sheet { position: absolute; inset: 0 auto auto 0; width: 100%; border: 0; box-shadow: none; }
  .invoice-sheet .no-print { display: none !important; }
}
</style>
