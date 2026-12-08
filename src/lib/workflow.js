// Estados de pedido y factura. Las transiciones válidas las decide el backend (michoks_ext.transicion_estado);
// la interfaz solo muestra las acciones que el servidor devuelve en `acciones`.
export const orderStates = ['Pendiente', 'Pagado', 'Despachado', 'Entregado', 'Anulado'];
export const orderTone = estado => ({ Pendiente: 'warn', Pagado: 'info', Despachado: 'info', Entregado: 'ok', Anulado: 'muted' }[estado] || 'muted');
export const invoiceTone = estado => (estado === 'Emitida' ? 'ok' : 'muted');

export const actionCopy = {
  Pagado: { label: 'Registrar pago', help: 'Registra el saldo pendiente de la factura y deja el pedido listo para despachar.', tone: 'primary' },
  Despachado: { label: 'Despachar', help: 'Descuenta del inventario los lotes reservados (FEFO/FIFO) y crea el envío.', tone: 'primary' },
  Entregado: { label: 'Marcar entregado', help: 'Cierra el envío con el nombre de quien recibió.', tone: 'primary' },
  Anulado: { label: 'Anular pedido', help: 'Libera las reservas, anula la factura con nota de crédito y reembolsa pagos confirmados.', tone: 'danger' },
};

/** Línea de tiempo del flujo documentada para la persona usuaria. */
export const stockPoints = [
  { estado: 'Pendiente', efecto: 'Reserva: los lotes quedan apartados según FEFO/FIFO; la disponibilidad pública baja.' },
  { estado: 'Pagado', efecto: 'Sin movimiento de inventario: se registra el pago contra la factura.' },
  { estado: 'Despachado', efecto: 'Salida: se descuentan los lotes reservados y se escribe el Kardex.' },
  { estado: 'Entregado', efecto: 'Sin movimiento: se cierra el envío.' },
  { estado: 'Anulado', efecto: 'Liberación: las reservas vuelven a estar disponibles; la factura se anula con nota de crédito.' },
];
