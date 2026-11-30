export function fieldError(column, value) {
  const text = String(value ?? '').trim();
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
  if (/^precio|^costo|^importe|^subtotal|^total/.test(column.name) && Number(value)<0) return 'El valor debe ser cero o positivo.';
  if (type.startsWith('TIMESTAMP') && !Number.isFinite(Date.parse(text))) return 'Introduce una fecha y hora válidas.';
  return '';
}
