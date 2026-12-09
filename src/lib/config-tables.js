import { countries } from './countries.js';

// Catálogos secundarios administrables desde Configuración. "ext" = tablas parametrizables del RDA 3 (michoks_ext),
// "generic" = tablas del modelo de 68 tablas expuestas por /admin/:table con validación del servidor.
export const configTables = {
  categoria_config: {
    title: 'Categorías y política de salida', source: 'ext', key: 'id_categoria', noCreate: true,
    help: 'Define FEFO o FIFO por categoría y si sus lotes exigen caducidad. Un producto puede sobrescribirlo.',
    columns: [
      { name: 'categoria', label: 'Categoría', readonly: true },
      { name: 'politica_salida', label: 'Política', type: 'select', choices: [['', 'Regla general'], ['FEFO', 'FEFO · primero en vencer'], ['FIFO', 'FIFO · primero en entrar']] },
      { name: 'requiere_caducidad', label: 'Exige caducidad', type: 'bool' },
      { name: 'productos', label: 'Productos', readonly: true },
    ],
  },
  motivo_ajuste: {
    title: 'Motivos de ajuste', source: 'ext', key: 'id_motivo_ajuste',
    help: 'Motivos disponibles al ajustar inventario. Signo: −1 resta, +1 suma, 0 se decide en cada ajuste.',
    columns: [
      { name: 'codigo', label: 'Código interno', required: true, auto: 'nombre' },
      { name: 'nombre', label: 'Nombre', required: true },
      { name: 'signo', label: 'Efecto', type: 'select', required: true, choices: [['-1', 'Resta (salida)'], ['1', 'Suma (entrada)'], ['0', 'Según conteo']] },
      { name: 'requiere_lote_vencido', label: 'Solo lotes vencidos', type: 'bool' },
      { name: 'activo', label: 'Activo', type: 'bool' },
    ],
  },
  empaque: {
    title: 'Empaques del proveedor', source: 'ext', key: 'id_empaque',
    help: 'Cómo compra la tienda (six pack, jaba, caja). Al recibir se desglosa en unidades mínimas.',
    columns: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'unidades', label: 'Unidades', type: 'number', required: true }, { name: 'activo', label: 'Activo', type: 'bool' }],
  },
  categoria: { title: 'Categorías', source: 'generic', key: 'id_categoria', option: 'categorias', help: 'Grupos de la tienda (whisky, cervezas, vinos…). El cliente filtra por ellas y definen la política de salida.', columns: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'descripcion', label: 'Descripción' }] },
  marca: { title: 'Marcas', source: 'generic', key: 'id_marca', option: 'marcas', help: 'Fabricantes de los productos (Zhumir, Johnnie Walker…). Se eligen al crear un producto.', columns: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'pais_origen', label: 'País de origen', choices: [['', 'Sin especificar'], ...countries] }] },
  presentacion: {
    title: 'Presentaciones', source: 'generic', key: 'id_presentacion', option: 'presentaciones',
    help: 'Tamaño de cada producto: botella 750 ml, lata 355 ml… Indica el contenido y cuántas unidades trae.',
    columns: [
      { name: 'nombre', label: 'Nombre', required: true },
      { name: 'id_unidad_medida', label: 'Unidad', type: 'ref', options: 'unidades', required: true },
      { name: 'cantidad', label: 'Contenido', type: 'number', required: true },
      { name: 'unidades_pack', label: 'Unidades por empaque', type: 'number', required: true },
    ],
  },
  unidad_medida: { title: 'Unidades de medida', source: 'generic', key: 'id_unidad_medida', option: 'unidades', help: 'Mililitros, litros… Las usan las presentaciones para describir el contenido.', columns: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'simbolo', label: 'Símbolo', required: true }] },
  almacen: { title: 'Almacenes', source: 'generic', key: 'id_almacen', option: 'almacenes', help: 'Bodegas o locales donde se guarda la mercadería.', columns: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'direccion', label: 'Dirección', required: true }] },
  ubicacion: {
    title: 'Ubicaciones', source: 'generic', key: 'id_ubicacion', option: 'ubicaciones',
    help: 'Lugares dentro de cada almacén (percha, estante, cuarto frío). Al recibir una compra eliges dónde se guarda.',
    columns: [{ name: 'id_almacen', label: 'Almacén', type: 'ref', options: 'almacenes', required: true }, { name: 'descripcion', label: 'Descripción', hint: 'Por ejemplo: Percha 3, cuarto frío.' }, { name: 'codigo', label: 'Código', required: true, auto: 'secuencia' }],
  },
  condicion_pago: { title: 'Condiciones de pago', source: 'generic', key: 'id_condicion_pago', option: 'condiciones_pago', help: 'Cómo pagas a cada proveedor: contado, crédito a 30 días…', columns: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'dias_credito', label: 'Días de crédito', type: 'number' }] },
  metodo_pago: { title: 'Métodos de pago', source: 'generic', key: 'id_metodo_pago', option: 'metodos_pago', help: 'Formas de pago que acepta la tienda (efectivo, tarjeta…). Desactiva una para dejar de ofrecerla.', columns: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'activo', label: 'Activo', type: 'bool' }] },
  transportista: { title: 'Transportistas', source: 'generic', key: 'id_transportista', option: 'transportistas', help: 'Quién lleva los pedidos a domicilio.', columns: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'telefono', label: 'Teléfono' }, { name: 'activo', label: 'Activo', type: 'bool' }] },
  usuario: {
    title: 'Usuarios', source: 'generic', key: 'id_usuario', noCreate: true, noDelete: true,
    help: 'Las cuentas se crean con el registro (genera la contraseña cifrada). Aquí solo se edita el perfil o se desactiva.',
    columns: [{ name: 'nombre_usuario', label: 'Usuario', readonly: true }, { name: 'nombre', label: 'Nombre', required: true }, { name: 'correo', label: 'Correo', readonly: true }, { name: 'telefono', label: 'Teléfono' }, { name: 'activo', label: 'Activo', type: 'bool' }],
  },
  sesion: {
    title: 'Sesiones', source: 'generic', key: 'id_sesion', readonly: true,
    help: 'Las sesiones no se editan. Puedes revocar una sesión activa: el token deja de servir de inmediato.',
    columns: [{ name: 'id_usuario', label: 'Usuario', type: 'ref', options: 'usuarios' }, { name: 'inicio', label: 'Inicio', type: 'datetime' }, { name: 'expiracion', label: 'Expira', type: 'datetime' }, { name: 'revocada_en', label: 'Revocada', type: 'datetime' }],
  },
};

export const configGroups = [
  { title: 'Inventario', items: ['categoria_config', 'motivo_ajuste', 'empaque', 'almacen', 'ubicacion'] },
  { title: 'Catálogo', items: ['categoria', 'marca', 'presentacion', 'unidad_medida'] },
  { title: 'Ventas y compras', items: ['condicion_pago', 'metodo_pago', 'transportista'] },
  { title: 'Seguridad', items: ['usuario', 'sesion'] },
];

/** Código interno a partir del nombre: «Rotura o derrame» → ROTURA_O_DERRAME (único entre los existentes). */
export function codeFromName(name, taken = []) {
  let code = String(name || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase()
    .replace(/[^A-Z]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 27);
  if (code.length < 3) code = (code + '___').slice(0, 3);
  const used = new Set(taken.map(String));
  if (!used.has(code)) return code;
  for (let n = 2; ; n += 1) { const candidate = `${code}_${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[(n - 2) % 26]}`; if (!used.has(candidate)) return candidate; }
}
/** Siguiente código de una secuencia: UB-01, UB-02… a partir de los códigos existentes. */
export function nextSequence(prefix, codes = []) {
  const max = codes.reduce((m, c) => { const n = new RegExp(`${prefix}(\\d+)(?!\\d)`).exec(String(c)); return n ? Math.max(m, Number(n[1])) : m; }, 0);
  return prefix + String(max + 1).padStart(2, '0');
}

/** Convierte el formulario al tipo que espera el servidor. */
export function toPayload(spec, values) {
  const out = {};
  for (const c of spec.columns) {
    if (c.readonly || !(c.name in values)) continue;
    let v = values[c.name];
    if (c.type === 'bool') v = Boolean(v);
    else if (c.type === 'number') v = v === '' || v === null ? null : Number(v);
    else if (c.name === 'signo') v = Number(v);
    else if (c.name === 'politica_salida') v = v || null;
    else if (typeof v === 'string') v = v.trim() === '' ? null : v.trim();
    if (v === null && !c.required && spec.source === 'ext' && c.type !== 'select') continue;
    out[c.name] = v;
  }
  return out;
}

export function validateConfig(spec, values) {
  const e = {};
  for (const c of spec.columns) {
    if (c.readonly) continue;
    const v = values[c.name];
    if (c.required && (v === '' || v === null || v === undefined)) e[c.name] = 'Completa este campo.';
    else if (c.type === 'number' && v !== '' && v !== null && !(Number(v) >= 0)) e[c.name] = 'Indica un número válido.';
  }
  if (values.codigo !== undefined && spec.key === 'id_motivo_ajuste' && !/^[A-Z_]{3,30}$/.test(values.codigo || '')) e.codigo = 'Usa de 3 a 30 letras mayúsculas o guiones bajos.';
  return e;
}
