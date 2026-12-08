// Validación en el navegador: espejo de las reglas del backend (que vuelve a validar) para responder al instante.
const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const control = /[\u0000-\u001f\u007f]/u; // eslint-disable-line no-control-regex
const blank = v => v === undefined || v === null || String(v).trim() === '';
const text = (v, max) => !blank(v) && String(v).trim().length <= max && !control.test(String(v).trim());

export function validateRegistration(v) {
  const e = {};
  if (!text(v.nombre, 160)) e.nombre = 'Escribe tu nombre (hasta 160 caracteres).';
  if (!/^[A-Za-z0-9_.-]{3,60}$/.test(v.nombre_usuario || '')) e.nombre_usuario = 'Usa de 3 a 60 letras, números, punto, guion o guion bajo.';
  if (!email.test(v.correo || '')) e.correo = 'Escribe un correo válido.';
  if (!blank(v.telefono) && !/^[0-9+() -]{7,30}$/.test(v.telefono)) e.telefono = 'Escribe un teléfono válido.';
  if (typeof v.password !== 'string' || v.password.length < 10 || v.password.length > 128) e.password = 'La contraseña debe tener entre 10 y 128 caracteres.';
  if (v.mayor_edad !== true) e.mayor_edad = 'Debes ser mayor de edad para comprar.';
  if (v.acepta_terminos !== true) e.acepta_terminos = 'Acepta los términos para continuar.';
  return e;
}

export function validateCheckout(v) {
  const e = {};
  if (v.modalidad_entrega === 'retiro' && !v.sucursal) e.sucursal = 'Elige dónde retirarás el pedido.';
  if (v.modalidad_entrega === 'delivery') {
    if (!text(v.direccion, 300) || String(v.direccion).trim().length < 8) e.direccion = 'Escribe la dirección completa (mínimo 8 caracteres).';
    if (!text(v.ciudad, 100)) e.ciudad = 'Escribe la ciudad.';
    if (v.metodo_pago !== 'tarjeta') e.metodo_pago = 'La entrega a domicilio se paga con tarjeta.';
  }
  const f = v.facturacion || {};
  if (!text(f.nombre, 180)) e['facturacion.nombre'] = 'Escribe el nombre o razón social.';
  if (!/^\d{10}$|^\d{13}$/.test(f.documento || '')) e['facturacion.documento'] = 'La cédula tiene 10 dígitos y el RUC 13.';
  if (!email.test(f.email || '')) e['facturacion.email'] = 'Escribe un correo válido.';
  if (!text(f.direccion, 300)) e['facturacion.direccion'] = 'Escribe la dirección fiscal.';
  if (!blank(v.observacion) && String(v.observacion).length > 1000) e.observacion = 'Máximo 1000 caracteres.';
  return e;
}

const sku = /^[A-Za-z0-9][A-Za-z0-9._-]{2,59}$/;
const money = /^\d{1,6}(\.\d{1,2})?$/;

/** Mismas reglas que server/lib/product-rules.js; las claves coinciden con error.fields del backend. */
export function validateProduct(v, { today } = {}) {
  const e = {};
  if (!text(v.nombre, 180) || String(v.nombre).trim().length < 3) e.nombre = 'El nombre debe tener entre 3 y 180 caracteres.';
  if (!sku.test(String(v.sku || '').trim())) e.sku = 'SKU de 3 a 60 caracteres: letras, números, punto, guion o guion bajo.';
  if (!v.id_marca) e.id_marca = 'Selecciona la marca.';
  if (!v.id_presentacion) e.id_presentacion = 'Selecciona la presentación.';
  if (!money.test(String(v.precio_base ?? '')) || Number(v.precio_base) > 999999.99) e.precio_base = 'Precio en USD con hasta 2 decimales.';
  else if (v.publicado && Number(v.precio_base) <= 0) e.precio_base = 'Un producto publicado necesita precio mayor que cero.';
  if ((v.categorias || []).length > 10) e.categorias = 'Máximo 10 categorías.';
  (v.proveedores || []).forEach((p, i) => {
    if (!p.id_proveedor) e[`proveedores.${i}.id_proveedor`] = 'Selecciona el proveedor.';
    if (!money.test(String(p.costo ?? ''))) e[`proveedores.${i}.costo`] = 'Costo en USD con hasta 2 decimales.';
  });
  const ids = (v.proveedores || []).map(p => p.id_proveedor).filter(Boolean);
  if (new Set(ids).size !== ids.length) e.proveedores = 'Un proveedor aparece dos veces.';
  if (v.tipo === 'compuesto') {
    if (!['armar_al_vender', 'stock_propio'].includes(v.modo_compuesto)) e.modo_compuesto = 'Elige cómo se maneja el producto compuesto.';
    if (!(v.componentes || []).length) e.componentes = 'Agrega al menos un componente.';
    (v.componentes || []).forEach((c, i) => {
      if (!c.id_componente) e[`componentes.${i}.id_componente`] = 'Selecciona el componente.';
      if (!Number.isInteger(Number(c.cantidad)) || Number(c.cantidad) < 1 || Number(c.cantidad) > 1000) e[`componentes.${i}.cantidad`] = 'Unidades enteras de 1 a 1000.';
    });
    const parts = (v.componentes || []).map(c => c.id_componente).filter(Boolean);
    if (new Set(parts).size !== parts.length) e.componentes = 'Un componente aparece dos veces.';
  }
  if (!blank(v.imagen) && !/^(https:\/\/|assets\/)/.test(v.imagen)) e.imagen = 'Usa una URL https:// o una ruta assets/.';
  const s = v.stock_inicial;
  if (s && Number(s.cantidad) > 0) {
    if (!s.id_ubicacion) e['stock_inicial.id_ubicacion'] = 'Elige dónde se guarda el stock inicial.';
    if (s.lote?.fecha_caducidad && today && s.lote.fecha_caducidad <= today) e['stock_inicial.lote.fecha_caducidad'] = 'La caducidad debe ser posterior a hoy.';
    if (v.requiere_caducidad_efectiva && !s.lote?.fecha_caducidad) e['stock_inicial.lote.fecha_caducidad'] = 'Esta categoría exige fecha de caducidad.';
  }
  return e;
}

export function validateAdjustment(v, { today, lot, reason } = {}) {
  const e = {};
  if (!v.id_producto) e.id_producto = 'Selecciona el producto.';
  if (!v.id_existencia) e.id_existencia = 'Selecciona el lote y la ubicación.';
  if (!v.id_motivo_ajuste) e.id_motivo_ajuste = 'Selecciona el motivo.';
  const qty = Number(v.cantidad);
  if (!(qty > 0) || !/^\d+(\.\d{1,3})?$/.test(String(v.cantidad))) e.cantidad = 'Indica una cantidad mayor que cero.';
  else if (lot && reason && (reason.signo === -1 || v.direccion === 'salida') && qty > Number(lot.cantidad)) e.cantidad = `El lote solo tiene ${lot.cantidad} unidades.`;
  if (!v.fecha_efectiva) e.fecha_efectiva = 'Indica la fecha del hecho.';
  else if (today && v.fecha_efectiva > today) e.fecha_efectiva = 'La fecha no puede ser futura.';
  if (reason?.signo === 0 && !['entrada', 'salida'].includes(v.direccion)) e.direccion = 'Indica si el ajuste suma o resta.';
  if (reason?.requiere_lote_vencido && lot && (!lot.fecha_caducidad || lot.fecha_caducidad > v.fecha_efectiva)) e.id_existencia = 'La baja por caducidad solo aplica a lotes vencidos a la fecha efectiva.';
  if (!text(v.observacion, 500) || String(v.observacion).trim().length < 5) e.observacion = 'Explica el ajuste (5 a 500 caracteres).';
  return e;
}
