import { describe, it, expect } from 'vitest';
import { clampQuantity, cartTotals } from '../../src/lib/cart.js';
import { validateProduct, validateCheckout, validateAdjustment, validateRegistration } from '../../src/lib/validation.js';
import { exitOrder, kitAvailability, lotStatus } from '../../src/lib/inventory.js';
import { selectableOptions } from '../../src/composables/useOptions.js';
import { guard } from '../../src/router/index.js';
import { formatDate, businessToday } from '../../src/lib/format.js';
import { toPayload, validateConfig, configTables } from '../../src/lib/config-tables.js';
import { availabilityLabel } from '../../src/lib/catalog.js';

describe('carrito', () => {
  it('limita la cantidad al stock y a 99 por línea', () => {
    expect(clampQuantity(5, 3)).toBe(3);
    expect(clampQuantity(150, 500)).toBe(99);
    expect(clampQuantity(0, 10)).toBe(1);
    expect(clampQuantity(2, 0)).toBe(0);
  });
  it('suma en centavos para evitar errores de coma flotante', () => {
    expect(cartTotals([{ price: 0.1, qty: 3 }, { price: 0.2, qty: 1 }])).toEqual({ units: 4, subtotal: 0.5 });
  });
});

describe('validación de producto (espejo del backend)', () => {
  const ok = { nombre: 'Ron Abuelo 7 años', sku: 'RON-ABU-7', id_marca: '1', id_presentacion: '2', precio_base: '24.90', publicado: true, proveedores: [], tipo: 'simple' };
  it('acepta un producto válido', () => expect(validateProduct(ok)).toEqual({}));
  it('marca cada campo con su mensaje', () => {
    const e = validateProduct({ ...ok, nombre: 'R', sku: 'a b', id_marca: '', precio_base: '1.999' });
    expect(Object.keys(e).sort()).toEqual(['id_marca', 'nombre', 'precio_base', 'sku']);
  });
  it('publicado exige precio mayor que cero', () => expect(validateProduct({ ...ok, precio_base: '0' }).precio_base).toMatch(/mayor que cero/));
  it('proveedores con empaque, precio del empaque y sin duplicados', () => {
    const e = validateProduct({ ...ok, proveedores: [{ id_proveedor: '3', id_empaque: '', costo_empaque: '' }, { id_proveedor: '3', id_empaque: '2', costo_empaque: '5.00' }] });
    expect(e['proveedores.0.id_empaque']).toBeTruthy();
    expect(e['proveedores.0.costo_empaque']).toBeTruthy();
    expect(e['proveedores.1.costo_empaque']).toBeUndefined();
    expect(e.proveedores).toMatch(/dos veces/);
  });
  it('compuesto exige modo y componentes enteros', () => {
    const e = validateProduct({ ...ok, tipo: 'compuesto', modo_compuesto: '', componentes: [{ id_componente: '9', cantidad: 1.5 }] });
    expect(e.modo_compuesto).toBeTruthy();
    expect(e['componentes.0.cantidad']).toBeTruthy();
  });
  it('el SKU es automático al crear: vacío es válido, mal formado no', () => {
    expect(validateProduct({ ...ok, sku: '' }).sku).toBeUndefined();
    expect(validateProduct({ ...ok, sku: 'a b' }).sku).toBeTruthy();
  });
});

describe('checkout y registro', () => {
  const base = { modalidad_entrega: 'retiro', sucursal: '1', metodo_pago: 'efectivo', facturacion: { nombre: 'Ana', documento: '1710034065', email: 'ana@example.test', direccion: 'Quito' } };
  it('retiro válido', () => expect(validateCheckout(base)).toEqual({}));
  it('delivery exige dirección y tarjeta', () => {
    const e = validateCheckout({ ...base, modalidad_entrega: 'delivery', direccion: 'x', ciudad: '' });
    expect(Object.keys(e).sort()).toEqual(['ciudad', 'direccion', 'metodo_pago']);
  });
  it('cédula de 10 o RUC de 13 dígitos', () => expect(validateCheckout({ ...base, facturacion: { ...base.facturacion, documento: '123' } })['facturacion.documento']).toBeTruthy());
  it('registro: mayoría de edad, términos y contraseña de 10+', () => {
    const e = validateRegistration({ nombre: 'Ana', nombre_usuario: 'ana', correo: 'ana@example.test', password: 'corta', mayor_edad: false, acepta_terminos: false });
    expect(Object.keys(e).sort()).toEqual(['acepta_terminos', 'mayor_edad', 'password']);
  });
});

describe('ajuste de inventario', () => {
  const caducidad = { signo: -1, requiere_lote_vencido: true };
  const lot = { cantidad: 6, fecha_caducidad: '2026-12-05' };
  const v = { id_producto: '1', id_existencia: '7', id_motivo_ajuste: '2', cantidad: '6', fecha_efectiva: '2026-12-07', observacion: 'Baja por vencimiento' };
  it('baja válida de un lote vencido', () => expect(validateAdjustment(v, { today: '2026-12-07', lot, reason: caducidad })).toEqual({}));
  it('no permite más unidades que el lote ni fechas futuras', () => {
    const e = validateAdjustment({ ...v, cantidad: '7', fecha_efectiva: '2026-12-09' }, { today: '2026-12-07', lot, reason: caducidad });
    expect(e.cantidad).toMatch(/6/);
    expect(e.fecha_efectiva).toMatch(/futura/);
  });
  it('caducidad solo sobre lotes vencidos', () => {
    expect(validateAdjustment(v, { today: '2026-12-07', lot: { ...lot, fecha_caducidad: '2027-01-01' }, reason: caducidad }).id_existencia).toMatch(/vencidos/);
  });
  it('motivo según conteo exige indicar suma o resta', () => {
    expect(validateAdjustment(v, { today: '2026-12-07', lot, reason: { signo: 0 } }).direccion).toBeTruthy();
  });
});

describe('FEFO / FIFO', () => {
  const today = '2026-12-07';
  const lots = [
    { id_existencia: '10', codigo_lote: 'A', fecha_ingreso: '2026-11-01', fecha_caducidad: '2027-04-01', cantidad: 24, reservado: 0 },
    { id_existencia: '11', codigo_lote: 'B', fecha_ingreso: '2026-12-01', fecha_caducidad: '2027-01-15', cantidad: 24, reservado: 0 },
    { id_existencia: '12', codigo_lote: 'V', fecha_ingreso: '2026-09-01', fecha_caducidad: '2026-12-05', cantidad: 6, reservado: 0 },
    { id_existencia: '13', codigo_lote: 'R', fecha_ingreso: '2026-10-01', fecha_caducidad: '2027-02-01', cantidad: 5, reservado: 5 },
  ];
  it('FEFO: sale primero la caducidad más próxima, nunca un lote vencido ni uno totalmente reservado', () => {
    expect(exitOrder(lots, 'FEFO', today).map(l => l.codigo_lote)).toEqual(['B', 'A']);
  });
  it('FIFO: sale primero lo que ingresó antes', () => {
    expect(exitOrder(lots, 'FIFO', today).map(l => l.codigo_lote)).toEqual(['A', 'B']);
  });
  it('desempate estable por registro más antiguo', () => {
    const tie = [{ ...lots[0], id_existencia: '21' }, { ...lots[0], id_existencia: '20' }];
    expect(exitOrder(tie, 'FEFO', today).map(l => l.id_existencia)).toEqual(['20', '21']);
  });
  it('caja surtida Zhumir: limita el sabor con menos botellas', () => {
    expect(kitAvailability([{ disponible: 12, cantidad: 4 }, { disponible: 8, cantidad: 4 }, { disponible: 5, cantidad: 4 }])).toBe(1);
    expect(kitAvailability([{ disponible: 24, cantidad: 6 }])).toBe(4); // six pack = 6 botellas (unidad mínima)
  });
  it('estado del lote', () => {
    expect(lotStatus({ fecha_caducidad: '2026-12-05' }, today).label).toBe('Vencido');
    expect(lotStatus({ fecha_caducidad: '2026-12-20' }, today).tone).toBe('warn');
  });
});

describe('selectores con históricos', () => {
  const options = [{ value: '1', label: 'Arca', activo: true }, { value: '2', label: 'Proveedor antiguo', activo: false }];
  it('oculta inactivos que no estaban elegidos', () => expect(selectableOptions(options, []).map(o => o.value)).toEqual(['1']));
  it('conserva el valor histórico inactivo y lo rotula', () => {
    expect(selectableOptions(options, ['2']).find(o => o.value === '2').label).toBe('Proveedor antiguo (inactivo)');
  });
});

describe('guardas de ruta', () => {
  const route = (meta, parentMeta = {}) => ({ fullPath: '/admin/kardex', meta, matched: [{ meta: parentMeta }, { meta }] });
  const admin = { roles: ['administrador'] }, customer = { roles: ['cliente'] };
  it('sin sesión va a ingresar conservando el destino', () => {
    expect(guard(route({}, { requiresAuth: true, role: 'administrador' }), null)).toEqual({ name: 'ingresar', query: { volver: '/admin/kardex' } });
  });
  it('cliente no entra al panel administrativo', () => {
    expect(guard(route({}, { requiresAuth: true, role: 'administrador' }), customer)).toMatchObject({ name: 'sin-permiso' });
  });
  it('administrador entra', () => expect(guard(route({}, { requiresAuth: true, role: 'administrador' }), admin)).toBe(true));
  it('ingresar con sesión redirige', () => expect(guard({ meta: { guestOnly: true }, matched: [{ meta: { guestOnly: true } }] }, admin)).toEqual({ name: 'admin' }));
});

describe('formatos y configuración', () => {
  it('fecha de calendario sin desfase de zona horaria', () => expect(formatDate('2026-12-07')).toBe('07/12/2026'));
  it('hoy en la zona de la tienda (Guayaquil, UTC−5)', () => expect(businessToday(0, new Date('2026-12-08T03:00:00Z'))).toBe('2026-12-07'));
  it('disponibilidad comercial', () => {
    expect(availabilityLabel(0).label).toBe('Agotado');
    expect(availabilityLabel(3).label).toBe('Últimas 3');
  });
  it('payload de motivo de ajuste con tipos correctos', () => {
    const spec = configTables.motivo_ajuste;
    expect(toPayload(spec, { codigo: 'MERMA', nombre: ' Merma ', signo: '-1', requiere_lote_vencido: false, activo: true }))
      .toEqual({ codigo: 'MERMA', nombre: 'Merma', signo: -1, requiere_lote_vencido: false, activo: true });
    expect(validateConfig(spec, { codigo: 'merma', nombre: '', signo: '-1' })).toMatchObject({ codigo: expect.any(String), nombre: expect.any(String) });
  });
});
