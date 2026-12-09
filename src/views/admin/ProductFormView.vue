<script setup>
// Alta y edición de productos: presentación, proveedores reales, categorías, política de salida,
// productos compuestos y diagnóstico de publicación. El backend vuelve a validar todo en una transacción.
import { ref, computed, watch, inject } from 'vue';
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router';
import FormField from '../../components/FormField.vue';
import SearchSelect from '../../components/SearchSelect.vue';
import StatusBadge from '../../components/StatusBadge.vue';
import DataState from '../../components/DataState.vue';
import QuickCreate from '../../components/QuickCreate.vue';
import { api } from '../../services/api.js';
import { useForm } from '../../composables/useForm.js';
import { useOptions, selectableOptions } from '../../composables/useOptions.js';
import { notify, confirmAction } from '../../composables/useFeedback.js';
import { validateProduct } from '../../lib/validation.js';
import { businessToday, formatDate, formatNumber, formatMoney } from '../../lib/format.js';
import { publicationTone, diagnosis, policyHelp } from '../../lib/catalog.js';

const route = useRoute();
const router = useRouter();
const refreshSummary = inject('refreshSummary', () => {});
const editing = computed(() => Boolean(route.params.id));
const today = businessToday();
const opts = Object.fromEntries(['marcas', 'presentaciones', 'categorias', 'proveedores', 'ubicaciones', 'productos_simples', 'politicas'].map(n => [n, useOptions(n)]));
const blank = {
  nombre: '', sku: '', descripcion: '', id_marca: '', id_presentacion: '', precio_base: '', imagen: '',
  activo: true, publicado: true, categorias: [], proveedores: [], politica_salida: '', requiere_caducidad: '',
  tipo: 'simple', modo_compuesto: '', componentes: [],
  stock_inicial: { cantidad: '', id_ubicacion: '', lote: { codigo_lote: '', fecha_caducidad: '' } },
};
const form = useForm(blank, { validate: v => validateProduct({ ...v, requiere_caducidad_efectiva: effectiveExpiry.value }, { today }) });
const root = ref(null);
const detail = ref(null);
const loadError = ref(null);
const loading = ref(false);
const snapshot = ref(JSON.stringify(blank));
const dirty = computed(() => JSON.stringify(form.values) !== snapshot.value);
const markClean = () => { snapshot.value = JSON.stringify(form.values); };
const categoryFilter = ref('');

async function load() {
  if (!editing.value) { form.reset(blank); detail.value = null; markClean(); return; }
  loading.value = true; loadError.value = null;
  try {
    const { data } = await api.get('/admin/productos/' + route.params.id);
    detail.value = data;
    form.reset({
      ...blank,
      nombre: data.nombre, sku: data.sku, descripcion: data.descripcion || '', id_marca: data.id_marca, id_presentacion: data.id_presentacion,
      precio_base: data.precio_base, imagen: data.imagen || '', activo: data.activo, publicado: data.publicado,
      categorias: data.categorias_detalle.map(c => c.id_categoria),
      proveedores: data.proveedores_detalle.map(p => ({ id_proveedor: p.id_proveedor, costo: p.costo, codigo_proveedor: p.codigo_proveedor || '' })),
      politica_salida: data.politica_propia || '', requiere_caducidad: data.requiere_caducidad_propia === null ? '' : String(data.requiere_caducidad_propia),
      tipo: data.tipo, modo_compuesto: data.modo_compuesto || '',
      componentes: data.componentes_detalle.map(c => ({ id_componente: c.id_componente, cantidad: c.cantidad })),
    });
  } catch (e) { loadError.value = e; } finally { loading.value = false; markClean(); }
}
watch(() => route.params.id, load, { immediate: true });
onBeforeRouteLeave(async () => !dirty.value || form.submitting.value || await confirmAction({ title: 'Salir sin guardar', message: 'Tienes cambios sin guardar. Si sales, se perderán.', confirmLabel: 'Salir sin guardar' }));

const categoryOptions = computed(() => selectableOptions(opts.categorias.items.value, form.values.categorias)
  .filter(c => !categoryFilter.value || c.label.toLowerCase().includes(categoryFilter.value.toLowerCase())));
const inherited = computed(() => {
  const chosen = opts.categorias.items.value.filter(c => form.values.categorias.includes(c.value));
  const withPolicy = chosen.find(c => c.politica_salida);
  const expires = chosen.some(c => c.requiere_caducidad);
  return { politica: withPolicy?.politica_salida || (expires ? 'FEFO' : 'FIFO'), origen: withPolicy ? `categoría ${withPolicy.label}` : 'regla general', caducidad: expires };
});
const effectivePolicy = computed(() => form.values.politica_salida || inherited.value.politica);
const effectiveExpiry = computed(() => form.values.requiere_caducidad === '' ? inherited.value.caducidad : form.values.requiere_caducidad === 'true');
const componentOptions = computed(() => opts.productos_simples.items.value.filter(o => o.value !== route.params.id));
const presentation = computed(() => opts.presentaciones.items.value.find(p => p.value === form.values.id_presentacion));
const status = computed(() => detail.value?.estado_catalogo);

function addSupplier() { form.values.proveedores.push({ id_proveedor: '', costo: '', codigo_proveedor: '' }); }
function addComponent() { form.values.componentes.push({ id_componente: '', cantidad: 1 }); }
async function setLocation(value) { await opts.ubicaciones.reload(); form.values.stock_inicial.id_ubicacion = value; }
async function created(listName, field, value) { await opts[listName].reload(); if (Array.isArray(form.values[field])) form.values[field].push(value); else form.values[field] = value; }

function payload(v) {
  const body = {
    nombre: v.nombre, sku: v.sku, descripcion: v.descripcion || null, id_marca: v.id_marca, id_presentacion: v.id_presentacion,
    precio_base: String(v.precio_base).replace(',', '.'), imagen: v.imagen || null, activo: v.activo, publicado: v.publicado,
    categorias: v.categorias, proveedores: v.proveedores.map(p => ({ id_proveedor: p.id_proveedor, costo: String(p.costo).replace(',', '.'), codigo_proveedor: p.codigo_proveedor || null })),
    politica_salida: v.politica_salida || null, requiere_caducidad: v.requiere_caducidad === '' ? null : v.requiere_caducidad === 'true',
    tipo: v.tipo, modo_compuesto: v.tipo === 'compuesto' ? v.modo_compuesto : null,
    componentes: v.tipo === 'compuesto' ? v.componentes.map(c => ({ id_componente: c.id_componente, cantidad: Number(c.cantidad) })) : [],
  };
  const s = v.stock_inicial;
  if (!editing.value && Number(s.cantidad) > 0) body.stock_inicial = { cantidad: Number(s.cantidad), id_ubicacion: s.id_ubicacion, lote: s.lote.codigo_lote ? { codigo_lote: s.lote.codigo_lote, fecha_caducidad: s.lote.fecha_caducidad || null } : null };
  return body;
}
async function save() {
  const saved = await form.submit(async v => {
    const body = payload(v);
    return (editing.value ? await api.put('/admin/productos/' + route.params.id, body) : await api.post('/admin/productos', body)).data;
  }, { root: root.value });
  if (!saved) return;
  markClean();
  refreshSummary();
  const label = saved.estado_catalogo?.etiqueta;
  notify(`Producto guardado${label ? ` · ${label}` : ''}.`);
  if (!editing.value) router.replace({ name: 'admin-producto', params: { id: saved.id_producto } });
  else { detail.value = saved; await load(); }
}
</script>

<template>
  <nav aria-label="Ruta"><ol class="breadcrumb"><li class="breadcrumb-item"><RouterLink to="/admin/productos">Productos</RouterLink></li><li class="breadcrumb-item active" aria-current="page">{{ editing ? form.values.nombre || 'Editar' : 'Nuevo' }}</li></ol></nav>
  <DataState :loading="loading" :error="loadError" @retry="load">
    <div class="page-head">
      <div>
        <h1>{{ editing ? 'Editar producto' : 'Nuevo producto' }} <StatusBadge v-if="status" :tone="publicationTone[status.etiqueta]" :label="status.etiqueta" /></h1>
        <p>Los campos con * son obligatorios. Al guardar se comprueban también en el servidor y en la base de datos.</p>
      </div>
    </div>

    <section v-if="status" class="card card-body" style="margin-bottom:16px" aria-labelledby="diag-title">
      <h2 id="diag-title" style="font-size:1.4rem">¿Por qué {{ status.visible ? (status.comprable ? 'se vende' : 'se ve pero no se puede comprar') : 'no aparece en la tienda' }}?</h2>
      <ul class="checklist">
        <li v-if="!diagnosis(status).length" class="ok"><span class="mark" aria-hidden="true">✓</span><span>Cumple todas las condiciones: activo, publicado, con precio, presentación completa y stock vigente.</span></li>
        <li v-for="d in diagnosis(status)" :key="d.codigo" :class="d.tipo === 'falta' ? 'fail' : 'warn'">
          <span class="mark" aria-hidden="true">{{ d.tipo === 'falta' ? '✕' : '!' }}</span>
          <span><strong>{{ d.mensaje }}</strong> <span class="text-body-secondary">Cómo corregir: {{ d.accion }}</span></span>
        </li>
      </ul>
    </section>

    <form ref="root" class="vstack gap-3" novalidate @submit.prevent="save">
      <p v-if="form.formError.value" class="alert alert-danger" role="alert">{{ form.formError.value }}</p>

      <fieldset class="grid-2">
        <legend>Identificación</legend>
        <FormField id="nombre" v-slot="{ attrs }" label="Nombre comercial" :error="form.errors.nombre" required><input v-bind="attrs" v-model="form.values.nombre" class="form-control" maxlength="180"></FormField>
        <FormField id="sku" v-slot="{ attrs }" label="SKU" hint="Código interno único; se guarda en mayúsculas." :error="form.errors.sku" required><input v-bind="attrs" v-model="form.values.sku" class="form-control" maxlength="60" style="text-transform:uppercase"></FormField>
        <FormField id="marca" v-slot="{ attrs }" label="Marca" :error="form.errors.id_marca" required>
          <SearchSelect :id="attrs.id" v-model="form.values.id_marca" :options="opts.marcas.items.value" :invalid="!!form.errors.id_marca" :describedby="attrs['aria-describedby']" />
          <QuickCreate table="marca" label="Marca" option-name="marcas" @created="v => created('marcas', 'id_marca', v)" />
        </FormField>
        <FormField id="presentacion" v-slot="{ attrs }" label="Presentación" hint="Contenido y unidades por empaque (unidad mínima de inventario)." :error="form.errors.id_presentacion" required>
          <SearchSelect :id="attrs.id" v-model="form.values.id_presentacion" :options="opts.presentaciones.items.value" :invalid="!!form.errors.id_presentacion" :describedby="attrs['aria-describedby']" />
          <QuickCreate table="presentacion" label="Presentación" option-name="presentaciones" @created="v => created('presentaciones', 'id_presentacion', v)" />
        </FormField>
        <FormField id="descripcion" v-slot="{ attrs }" label="Descripción" :error="form.errors.descripcion"><textarea v-bind="attrs" v-model="form.values.descripcion" class="form-control" maxlength="1000"></textarea></FormField>
        <FormField id="imagen" v-slot="{ attrs }" label="Imagen" hint="URL https:// o ruta assets/products/…" :error="form.errors.imagen"><input v-bind="attrs" v-model="form.values.imagen" class="form-control" maxlength="500"></FormField>
      </fieldset>

      <fieldset class="grid-2">
        <legend>Venta y publicación</legend>
        <FormField id="precio" v-slot="{ attrs }" label="Precio de venta (USD)" hint="Con IVA, hasta 2 decimales." :error="form.errors.precio_base" required>
          <input v-bind="attrs" v-model="form.values.precio_base" class="form-control" type="number" min="0" max="999999.99" step="0.01" inputmode="decimal">
        </FormField>
        <div class="vstack gap-3">
          <label class="check"><input v-model="form.values.activo" class="form-check-input" type="checkbox"> <span><strong>Producto activo</strong><br><span class="text-body-secondary small">Desactivado no se vende ni aparece en selectores nuevos; conserva su historial.</span></span></label>
          <label class="check"><input v-model="form.values.publicado" class="form-check-input" type="checkbox"> <span><strong>Mostrar en la tienda</strong><br><span class="text-body-secondary small">Requiere precio, presentación completa y, si es compuesto, componentes.</span></span></label>
        </div>
      </fieldset>

      <fieldset class="vstack gap-3">
        <legend>Categorías y política de inventario</legend>
        <div class="grid-2">
          <div class="field">
            <span id="cat-label" class="label">Categorías</span>
            <input v-model="categoryFilter" class="form-control" type="search" placeholder="Filtrar categorías…" aria-label="Filtrar categorías">
            <div role="group" aria-labelledby="cat-label" style="max-height:200px;overflow:auto;border:1.5px solid var(--edge);border-radius:10px;padding:8px">
              <label v-for="c in categoryOptions" :key="c.value" class="check" style="padding:4px 0"><input v-model="form.values.categorias" class="form-check-input" type="checkbox" :value="c.value"> {{ c.label }}<span v-if="c.politica_salida" class="badge rounded-pill bg-info-subtle text-info-emphasis">{{ c.politica_salida }}</span></label>
            </div>
            <span v-if="form.errors.categorias" class="invalid-feedback field-error">{{ form.errors.categorias }}</span>
            <QuickCreate table="categoria" label="Categoría" option-name="categorias" @created="v => created('categorias', 'categorias', v)" />
          </div>
          <div class="vstack gap-3">
            <FormField id="politica" v-slot="{ attrs }" label="Política de salida" :hint="`Si la dejas heredada se usa ${inherited.politica} (${inherited.origen}).`" :error="form.errors.politica_salida">
              <select v-bind="attrs" v-model="form.values.politica_salida" class="form-select">
                <option value="">Heredar de la categoría ({{ inherited.politica }})</option>
                <option value="FEFO">FEFO · primero en vencer</option>
                <option value="FIFO">FIFO · primero en entrar</option>
              </select>
            </FormField>
            <FormField id="caducidad" v-slot="{ attrs }" label="¿Exige fecha de caducidad por lote?" :error="form.errors.requiere_caducidad">
              <select v-bind="attrs" v-model="form.values.requiere_caducidad" class="form-select">
                <option value="">Heredar ({{ inherited.caducidad ? 'sí' : 'no' }})</option><option value="true">Sí</option><option value="false">No</option>
              </select>
            </FormField>
            <p class="alert alert-info small" style="margin:0"><strong>Se aplicará {{ effectivePolicy }}.</strong> {{ policyHelp[effectivePolicy] }} Nunca se asignan lotes vencidos; si hay empate gana el lote registrado antes.</p>
          </div>
        </div>
      </fieldset>

      <fieldset class="vstack gap-3">
        <legend>Proveedores</legend>
        <p class="text-body-secondary small" style="margin:0">Proveedores reales que venden este producto y su costo por unidad mínima. Un proveedor inactivo solo puede quedar si ya estaba asociado.</p>
        <p v-if="form.errors.proveedores" class="invalid-feedback field-error">{{ form.errors.proveedores }}</p>
        <div v-for="(p, i) in form.values.proveedores" :key="i" class="grid-3" style="align-items:end">
          <FormField :id="'prov-' + i" v-slot="{ attrs }" label="Proveedor" :error="form.errors[`proveedores.${i}.id_proveedor`]" required>
            <SearchSelect :id="attrs.id" v-model="p.id_proveedor" :options="opts.proveedores.items.value" :invalid="!!form.errors[`proveedores.${i}.id_proveedor`]" :describedby="attrs['aria-describedby']" />
          </FormField>
          <FormField :id="'costo-' + i" v-slot="{ attrs }" label="Costo unitario (USD)" :error="form.errors[`proveedores.${i}.costo`]" required>
            <input v-bind="attrs" v-model="p.costo" class="form-control" type="number" min="0" step="0.01" inputmode="decimal">
          </FormField>
          <div class="d-flex flex-wrap align-items-center gap-2" style="flex-wrap:nowrap;align-items:end">
            <FormField :id="'codprov-' + i" v-slot="{ attrs }" label="Código del proveedor" :error="form.errors[`proveedores.${i}.codigo_proveedor`]">
              <input v-bind="attrs" v-model="p.codigo_proveedor" class="form-control" maxlength="60">
            </FormField>
            <button class="btn btn-ghost" type="button" :aria-label="'Quitar proveedor ' + (i + 1)" @click="form.values.proveedores.splice(i, 1)">✕</button>
          </div>
        </div>
        <div><button class="btn btn-sm btn-outline-secondary" type="button" @click="addSupplier">+ Agregar proveedor</button> <RouterLink class="small" to="/admin/proveedores">Gestionar proveedores</RouterLink></div>
      </fieldset>

      <fieldset class="vstack gap-3">
        <legend>Tipo de producto</legend>
        <div class="d-flex flex-wrap align-items-center gap-2" role="radiogroup" aria-label="Tipo de producto">
          <label class="check"><input v-model="form.values.tipo" class="form-check-input" type="radio" value="simple"> Simple (botella o unidad que se compra y vende)</label>
          <label class="check"><input v-model="form.values.tipo" class="form-check-input" type="radio" value="compuesto"> Compuesto (caja surtida, six pack…)</label>
        </div>
        <template v-if="form.values.tipo === 'compuesto'">
          <div class="grid-2">
            <label class="check card card-body" :style="form.values.modo_compuesto === 'armar_al_vender' ? 'border-color:var(--focus)' : ''"><input v-model="form.values.modo_compuesto" class="form-check-input" type="radio" value="armar_al_vender"> <span><strong>Se arma al vender</strong><br><span class="text-body-secondary small">No tiene stock propio. Al pedir, se reservan los componentes; la disponibilidad la limita el componente con menos unidades. Sirve para la unidad mínima (six pack = 6 botellas).</span></span></label>
            <label class="check card card-body" :style="form.values.modo_compuesto === 'stock_propio' ? 'border-color:var(--focus)' : ''"><input v-model="form.values.modo_compuesto" class="form-check-input" type="radio" value="stock_propio"> <span><strong>Stock propio</strong><br><span class="text-body-secondary small">Se compra lista al proveedor o se arma en tienda (Inventario → Armar): el armado descuenta componentes y suma cajas. Venderla no vuelve a descontar componentes.</span></span></label>
          </div>
          <span v-if="form.errors.modo_compuesto" class="invalid-feedback field-error">{{ form.errors.modo_compuesto }}</span>
          <p v-if="form.errors.componentes" class="invalid-feedback field-error">{{ form.errors.componentes }}</p>
          <div v-for="(c, i) in form.values.componentes" :key="i" class="grid-3" style="align-items:end">
            <FormField :id="'comp-' + i" v-slot="{ attrs }" label="Componente" :error="form.errors[`componentes.${i}.id_componente`]" required>
              <SearchSelect :id="attrs.id" v-model="c.id_componente" :options="componentOptions" :invalid="!!form.errors[`componentes.${i}.id_componente`]" :describedby="attrs['aria-describedby']" />
            </FormField>
            <FormField :id="'compq-' + i" v-slot="{ attrs }" label="Unidades por caja" :error="form.errors[`componentes.${i}.cantidad`]" required>
              <input v-bind="attrs" v-model.number="c.cantidad" class="form-control" type="number" min="1" max="1000" step="1" inputmode="numeric">
            </FormField>
            <div class="d-flex flex-wrap align-items-center gap-2" style="align-items:end">
              <span v-if="detail?.componentes_detalle?.find(d => d.id_componente === c.id_componente)" class="small text-body-secondary">
                Disponible: {{ formatNumber(detail.componentes_detalle.find(d => d.id_componente === c.id_componente).disponible) }} · alcanza para {{ detail.componentes_detalle.find(d => d.id_componente === c.id_componente).alcanza_para }}
              </span>
              <button class="btn btn-ghost" type="button" :aria-label="'Quitar componente ' + (i + 1)" @click="form.values.componentes.splice(i, 1)">✕</button>
            </div>
          </div>
          <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-sm btn-outline-secondary" type="button" @click="addComponent">+ Agregar componente</button>
            <span v-if="detail?.armables !== null && detail?.armables !== undefined" class="badge rounded-pill bg-info-subtle text-info-emphasis">Con el stock actual se pueden armar {{ detail.armables }}</span></div>
        </template>
      </fieldset>

      <fieldset v-if="!editing" class="grid-2">
        <legend>Stock inicial (opcional)</legend>
        <FormField id="si-cant" v-slot="{ attrs }" :label="`Cantidad inicial${presentation?.simbolo ? '' : ''}`" hint="En unidades mínimas (botellas). Queda en el Kardex como Stock inicial." :error="form.errors['stock_inicial.cantidad']">
          <input v-bind="attrs" v-model="form.values.stock_inicial.cantidad" class="form-control" type="number" min="0" step="1" inputmode="numeric">
        </FormField>
        <FormField id="si-ubi" v-slot="{ attrs }" label="Ubicación" :error="form.errors['stock_inicial.id_ubicacion']" :required="Number(form.values.stock_inicial.cantidad) > 0">
          <select v-bind="attrs" v-model="form.values.stock_inicial.id_ubicacion" class="form-select"><option value="">Selecciona…</option><option v-for="o in opts.ubicaciones.items.value" :key="o.value" :value="o.value">{{ o.label }}</option></select>
          <QuickCreate table="ubicacion" label="Ubicación" option-name="ubicaciones" @created="setLocation" />
        </FormField>
        <FormField id="si-lote" v-slot="{ attrs }" label="Código de lote" :error="form.errors['stock_inicial.lote.codigo_lote']"><input v-bind="attrs" v-model="form.values.stock_inicial.lote.codigo_lote" class="form-control" maxlength="80"></FormField>
        <FormField id="si-cad" v-slot="{ attrs }" label="Fecha de caducidad" :hint="effectiveExpiry ? 'Obligatoria para este producto.' : 'Opcional.'" :error="form.errors['stock_inicial.lote.fecha_caducidad']" :required="effectiveExpiry && Number(form.values.stock_inicial.cantidad) > 0">
          <input v-bind="attrs" v-model="form.values.stock_inicial.lote.fecha_caducidad" class="form-control" type="date" :min="today">
        </FormField>
      </fieldset>

      <section v-if="detail?.lotes?.length" class="card card-body">
        <h2 style="font-size:1.4rem">Lotes en bodega</h2>
        <div class="table-responsive table-wrap">
          <table class="table table-hover align-middle data">
            <thead><tr><th>Lote</th><th>Ingreso</th><th>Caducidad</th><th>Ubicación</th><th class="num">Cantidad</th><th class="num">Reservado</th></tr></thead>
            <tbody>
              <tr v-for="l in detail.lotes" :key="l.id_existencia">
                <td>{{ l.codigo_lote || 'Sin lote' }} <span v-if="l.vencido" class="badge rounded-pill bg-danger-subtle text-danger-emphasis">Vencido</span></td>
                <td>{{ formatDate(l.fecha_ingreso) }}</td><td>{{ formatDate(l.fecha_caducidad) }}</td><td>{{ l.almacen }} · {{ l.ubicacion }}</td>
                <td class="num">{{ formatNumber(l.cantidad) }}</td><td class="num">{{ formatNumber(l.reservado) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="small" style="margin-top:8px"><RouterLink :to="{ path: '/admin/inventario', query: { producto: route.params.id } }">Ajustar lotes en Inventario</RouterLink> · <RouterLink :to="{ path: '/admin/kardex', query: { producto: route.params.id } }">Ver Kardex</RouterLink> · Precio actual {{ formatMoney(detail.precio_base) }}</p>
      </section>

      <div class="form-actions">
        <RouterLink class="btn btn-outline-secondary" to="/admin/productos">Cancelar</RouterLink>
        <button class="btn btn-primary" type="submit" :disabled="form.submitting.value" :aria-busy="form.submitting.value">
          <span v-if="form.submitting.value" class="spinner-border spinner-border-sm" aria-hidden="true"></span>{{ form.submitting.value ? 'Guardando…' : 'Guardar producto' }}
        </button>
      </div>
    </form>
  </DataState>
</template>
