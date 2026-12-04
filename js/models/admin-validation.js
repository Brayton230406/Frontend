export function fieldError(column, value) {
  const text = String(normalizeField(column,value) ?? '').trim();
  if (!text) return column.required && !column.default ? 'Completa este campo.' : '';
  const type = column.type;
  const length = /^(?:VAR)?CHAR\((\d+)\)/.exec(type);
  if (length && [...text].length > Number(length[1])) return 'Máximo de ' + length[1] + ' caracteres.';
  if (['BIGINT','INTEGER','SMALLINT'].includes(type)) {
    if (!/^-?\d+$/.test(text)) return 'Introduce un número entero.';
    const max = {BIGINT:9223372036854775807n, INTEGER:2147483647n, SMALLINT:32767n}[type];
    if (BigInt(text) > max || BigInt(text) < -max-1n) return 'Número fuera de rango.';
    if (column.name.startsWith('id_') && BigInt(text)<1n) return 'El identificador debe ser positivo.';
  }
  const decimal = /^NUMERIC\((\d+),(\d+)\)/.exec(type);
  if (decimal) {
    if (!/^-?\d+(\.\d+)?$/.test(text)) return 'Introduce un importe o cantidad válido.';
    const [whole, fraction=''] = text.replace('-','').split('.');
    if (whole.replace(/^0+/,'').length > decimal[1]-decimal[2] || fraction.length>Number(decimal[2])) return 'Revisa el tamaño del número y sus decimales.';
  }
  if (/correo|email/.test(column.name) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return 'Introduce un correo válido.';
  if (column.name==='unidades_pack' && Number(text)<1) return 'Indica al menos una unidad por empaque.';
  if (/^(precio|costo|importe|subtotal|total|dias_credito)/.test(column.name) && Number(text)<0) return 'El valor debe ser cero o positivo.';
  if (type.startsWith('TIMESTAMP') && !Number.isFinite(Date.parse(text))) return 'Introduce una fecha y hora válidas.';
  return '';
}

export function fieldControl(column) {
  const {name,type} = column;
  if (type === 'DATE') return {type:'date'};
  if (type.startsWith('TIMESTAMP')) return {type:'datetime-local',step:'0.001'};
  if (/correo|email/.test(name)) return {type:'email',autocomplete:'off',maxLength:254};
  if (/telefono|celular/.test(name)) return {type:'tel',autocomplete:'off',maxLength:30};
  if (/^url_/.test(name)) return {type:'url'};
  // Conserva la precisión de enteros largos y decimales al escribirlos.
  if (/^(BIGINT|INTEGER|SMALLINT)$/.test(type)) return {type:'text',inputmode:'numeric'};
  if (type.startsWith('NUMERIC')) return {type:'text',inputmode:'decimal'};
  const length = /^(?:VAR)?CHAR\((\d+)\)/.exec(type);
  return {type:'text',maxLength:length ? Number(length[1]) : undefined};
}

const hints = {
  dias_credito:'Escribe 0 para pago al contado o el número de días acordado.',
  unidades_pack:'Escribe 1 para una botella, 6 para un six-pack o 12 para una caja de 12.',
  fecha_caducidad:'Elige la fecha que figura en el lote.',
  identificacion_fiscal:'Usa el número de identificación que figura en el registro del proveedor.',
};

export function fieldHint(column) {
  return hints[column.name];
}

export function normalizeField(column,value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return column.type.startsWith('NUMERIC') ? trimmed.replace(',', '.') : trimmed;
}
