const labels = {
  dias_credito: 'Días de crédito', unidades_pack: 'Unidades por empaque', sku: 'Código SKU', razon_social: 'Razón social', identificacion_fiscal: 'Identificación fiscal',
  precio_base: 'Precio de venta (USD)', costo: 'Costo (USD)', codigo_lote: 'Código de lote',
  fecha_caducidad: 'Fecha de caducidad', id_cliente: 'Cliente', id_usuario: 'Usuario',
  id_condicion_pago: 'Condición de pago', id_almacen: 'Almacén', id_ubicacion: 'Ubicación',
  id_metodo_pago: 'Método de pago', id_presentacion: 'Presentación', id_categoria: 'Categoría',
  id_direccion: 'Dirección', id_vehiculo: 'Vehículo', id_resena: 'Reseña',
  resena: 'Reseñas', datos_facturacion: 'Datos de facturación', condicion_pago: 'Condiciones de pago',
};

export function displayLabel(name) {
  if (labels[name]) return labels[name];
  const wording = name.replace(/^id_/, '').replaceAll('_', ' ');
  return wording.charAt(0).toUpperCase() + wording.slice(1);
}

export function displayValue(value, column) {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (column.type === 'DATE' || column.type.startsWith('TIMESTAMP')) {
    const date = new Date(value);
    if (Number.isFinite(date.getTime())) return column.type === 'DATE'
      ? date.toLocaleDateString('es-EC', { timeZone: 'UTC' })
      : date.toLocaleString('es-EC');
  }
  return value;
}

export function recordLabel(row, table, key) {
  const name = row.razon_social || row.nombre || row.direccion || row.descripcion;
  const code = row.sku || row.codigo_lote || row.codigo_empleado || row.codigo_rol ||
    row.numero || row.codigo || row.placa || row.nombre_usuario || row.identificacion_fiscal;
  const label = [name, code].filter(Boolean).join(' · ');
  return label || displayLabel(table) + ' #' + row[key];
}
