export default {
  props: { order: { type: Object, required: true } },
  template: `
    <section aria-label="Detalle del pedido">
      <h3>Pedido #{{ order.id_pedido }}</h3>
      <ul><li v-for="line in order.detalles" :key="line.id_detalle_pedido">
        {{ line.nombre }} · {{ Number(line.cantidad) }} unidades · USD {{ line.precio_unitario }} c/u
      </li></ul>
      <article v-if="order.factura" aria-label="Factura simulada">
        <h3>Factura simulada {{ order.factura.numero }}</h3>
        <p>{{ new Date(order.factura.fecha_emision).toLocaleDateString('es-EC') }} · {{ order.factura.estado }}</p>
        <p>{{ order.factura.razon_social_snapshot }} · {{ order.factura.identificacion_snapshot }}<br>{{ order.factura.direccion_fiscal_snapshot }}</p>
        <ul><li v-for="line in order.factura.lineas" :key="line.id_detalle_factura">{{ Number(line.cantidad) }} × {{ line.descripcion }} · USD {{ line.precio_unitario }} c/u · USD {{ line.total_linea }} con impuestos</li></ul>
        <p>Subtotal USD {{ order.factura.subtotal }} · Descuento USD {{ order.factura.descuento }} · Impuestos USD {{ order.factura.impuesto }}</p>
        <strong>Total facturado USD {{ order.factura.total }}</strong>
        <p v-if="order.modalidad_entrega==='delivery'">La entrega se cobra por separado.</p>
      </article>
      <ul><li v-for="event in order.historial" :key="event.id_historial_pedido">
        {{ event.estado }} · {{ new Date(event.fecha).toLocaleString() }}
      </li></ul>
    </section>
  `,
};
