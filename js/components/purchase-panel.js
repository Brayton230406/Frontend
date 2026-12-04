import { ref, onMounted } from '../../vendor/vue.js';
import { create, operate } from '../services/admin.service.js';

const blankLine = () => ({id_producto:'', id_lote:'', cantidad:'', costo:'', unidades_por_compra:1});

export default {
  props: { options: {type:Function, required:true} },
  setup(props) {
    const lists = ref({});
    const supplier = ref('');
    const location = ref('');
    const orderOnly = ref(false);
    const pendingId = ref('');
    const receiptLines = ref([]);
    function selectPending() {
      receiptLines.value = lists.value.detalle_compra.filter(row => row.id_compra === pendingId.value).map(row => {
        const received = lists.value.detalle_recepcion.filter(item => item.id_detalle_compra === row.id_detalle_compra)
          .reduce((sum,item) => sum + Math.round(Number(item.cantidad_recibida)*1000),0);
        return {...row, remaining:(Math.round(Number(row.cantidad)*1000)-received)/1000, id_lote:'', cantidad:''};
      }).filter(row=>row.remaining>0);
    }
    function receivePending() {
      const items = receiptLines.value.filter(line=>Number(line.cantidad)>0);
      return run(async () => {
        if (!items.length) throw new Error('Indica cuántas unidades llegaron.');
        const {data} = await operate('recibir',{id_compra:pendingId.value,id_ubicacion:location.value,items});
        await loadLists();
        pendingId.value = '';
        receiptLines.value = [];
        message.value = 'Recepción #' + data.id_recepcion_compra + ' guardada en el Kardex.';
      });
    }
    const lines = ref([blankLine()]);
    const busy = ref(false);
    const message = ref('');
    let requestId = crypto.randomUUID();
    async function run(action) {
      if (busy.value) return;
      busy.value = true;
      message.value = '';
      try { await action(); }
      catch (error) { message.value = error.message; }
      finally { busy.value = false; }
    }
    async function loadLists() {
      const tables = ['proveedor','condicion_pago','producto','ubicacion','almacen','lote','presentacion','compra','detalle_compra','detalle_recepcion'];
      lists.value = Object.fromEntries(await Promise.all(tables.map(async table => [table,await props.options(table)])));
    }
    function load() { return run(loadLists); }
    function addSupplier(event) {
      const form = event.currentTarget;
      return run(async () => {
        const {data} = await create('proveedor',Object.fromEntries(new FormData(form)));
        lists.value.proveedor.push(data);
        supplier.value = data.id_proveedor;
        form.reset();
        message.value = 'Proveedor guardado y seleccionado para esta compra.';
      });
    }
    function packUnits(productId) {
      const product = lists.value.producto.find(item => item.id_producto === productId);
      return lists.value.presentacion.find(item => item.id_presentacion === product?.id_presentacion)?.unidades_pack || 1;
    }
    function receive() {
      return run(async () => {
        const {data} = await operate('compra-recibida',{id_proveedor:supplier.value,id_ubicacion:location.value,items:lines.value,solicitud:requestId,solo_orden:orderOnly.value});
        message.value = orderOnly.value ? 'Orden de compra #' + data.id_compra + ' confirmada. Registra la recepción cuando llegue la mercadería.' : 'Compra #' + data.id_compra + ' recibida. El inventario y el Kardex ya registran la entrada.';
        if (orderOnly.value) lists.value.compra = await props.options('compra');
        if (orderOnly.value) lists.value.detalle_compra = await props.options('detalle_compra');
        lines.value = [blankLine()];
        requestId = crypto.randomUUID();
      });
    }
    onMounted(load);
    return {pendingId,receiptLines,selectPending,receivePending,orderOnly,lists,supplier,location,lines,busy,message,load,addSupplier,receive,blankLine,packUnits};
  },
  template: `
    <section class="account-panel"><h2>Compras a proveedores</h2>
      <p role="status">{{busy ? 'Procesando…' : message}}</p>
      <button v-if="!lists.producto && !busy" @click="load">Cargar opciones</button>
      <template v-if="lists.producto">
        <details><summary>Agregar proveedor</summary>
          <form @submit.prevent="addSupplier">
            <label>Razón social<input required maxlength="180" name="razon_social"></label>
            <label>Identificación fiscal<input required maxlength="30" name="identificacion_fiscal"></label>
            <label>Condición de pago<select required name="id_condicion_pago"><option value="">Seleccionar</option><option v-for="c in lists.condicion_pago" :value="c.id_condicion_pago">{{c.nombre}}</option></select></label>
            <small v-if="!lists.condicion_pago.length">Registra una condición en Tablas → condicion_pago.</small>
            <button :disabled="busy">Guardar proveedor</button>
          </form>
        </details>
        <details><summary>Recibir una orden pendiente</summary>
          <form @submit.prevent="receivePending">
            <label>Orden de compra<select v-model="pendingId" required @change="selectPending"><option value="">Seleccionar</option>
              <option v-for="c in lists.compra.filter(c=>['confirmada','parcial'].includes(c.estado))" :value="c.id_compra">Compra #{{c.id_compra}} · {{lists.proveedor.find(p=>p.id_proveedor===c.id_proveedor)?.razon_social}}</option>
            </select></label>
            <label>Bodega y ubicación<select v-model="location" required><option value="">Seleccionar</option><option v-for="u in lists.ubicacion" :value="u.id_ubicacion">{{lists.almacen.find(a=>a.id_almacen===u.id_almacen)?.nombre}} · {{u.codigo}}</option></select></label>
            <fieldset v-for="line in receiptLines" :key="line.id_detalle_compra">
              <legend>{{ lists.producto.find(p=>p.id_producto===line.id_producto)?.nombre }}</legend>
              <label>Unidades mínimas recibidas ({{line.remaining}} pendientes)<input type="number" min="0" :max="line.remaining" step="0.001" v-model="line.cantidad"></label>
              <label>Lote<select v-model="line.id_lote" :required="Number(line.cantidad)>0"><option value="">Seleccionar lote</option><option v-for="l in lists.lote.filter(l=>l.id_producto===line.id_producto)" :value="l.id_lote">{{l.codigo_lote}} · {{l.fecha_caducidad || 'Sin vencimiento'}}</option></select></label>
            </fieldset>
            <button :disabled="busy || !receiptLines.length">Guardar recepción</button>
          </form>
        </details>
        <form @submit.prevent="receive">
          <label>Proveedor<select required v-model="supplier"><option value="">Seleccionar</option><option v-for="p in lists.proveedor.filter(p=>p.activo)" :value="p.id_proveedor">{{p.razon_social}} · {{p.identificacion_fiscal}}</option></select></label>
          <label>Qué quieres hacer<select v-model="orderOnly"><option :value="false">Registrar compra y recepción</option><option :value="true">Emitir orden de compra</option></select></label>
          <label v-if="!orderOnly">Ubicación de recepción<select required v-model="location"><option value="">Seleccionar</option><option v-for="u in lists.ubicacion" :value="u.id_ubicacion">{{lists.almacen.find(a=>a.id_almacen===u.id_almacen)?.nombre}} · {{u.codigo}}</option></select></label>
          <p>Registra las botellas cuando lleguen. Si es un producto nuevo, créalo primero en Productos y precios con stock inicial cero.</p>
          <fieldset v-for="(line,i) in lines" :key="i"><legend>Producto {{i+1}}</legend>
            <label>Producto recibido<select required v-model="line.id_producto" @change="line.id_lote=''; line.unidades_por_compra=1"><option value="">Seleccionar</option><option v-for="p in lists.producto.filter(p=>p.activo)" :value="p.id_producto" :disabled="lines.some(other=>other!==line && other.id_producto===p.id_producto)">{{p.nombre}} · {{p.sku}}</option></select></label>
            <label v-if="packUnits(line.id_producto)===1">Cómo llegó<select v-model.number="line.unidades_por_compra">
              <option :value="1">Unidades sueltas</option><option :value="6">Six-pack de 6</option><option :value="12">Caja de 12</option><option :value="24">Caja de 24</option>
            </select></label>
            <label v-if="!orderOnly">Lote<select v-model="line.id_lote" :required="line.unidades_por_compra>1"><option value="">Sin lote</option><option v-for="l in lists.lote.filter(l=>l.id_producto===line.id_producto)" :value="l.id_lote">{{l.codigo_lote}} {{l.fecha_caducidad}}</option></select></label>
            <p v-if="packUnits(line.id_producto)>1">Cada pack contiene {{packUnits(line.id_producto)}} botellas. Registra cuántos packs cerrados recibiste.</p>
            <label>{{packUnits(line.id_producto)>1 || line.unidades_por_compra>1 ? 'Packs recibidos' : 'Botellas recibidas'}}<input required type="number" min="1" step="1" max="99999999999" v-model="line.cantidad"></label>
            <label>{{packUnits(line.id_producto)>1 || line.unidades_por_compra>1 ? 'Costo por pack (USD)' : 'Costo por botella (USD)'}}<input required type="number" min="0" step="0.01" v-model="line.costo"></label>
            <small v-if="line.unidades_por_compra>1">Se sumarán {{Number(line.cantidad || 0)*line.unidades_por_compra}} unidades al inventario del producto.</small>
            <button v-if="lines.length>1" type="button" :disabled="busy" @click="lines.splice(i,1)">Quitar línea</button>
          </fieldset>
          <button type="button" :disabled="busy || lines.length>=100" @click="lines.push(blankLine())">Agregar otro producto</button>
          <button class="account-primary" :disabled="busy">{{orderOnly ? 'Guardar orden de compra' : 'Registrar compra y recibir botellas'}}</button>
        </form>
      </template>
    </section>`
};
