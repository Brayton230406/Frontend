import { ref, computed, onMounted, watch } from '../../vendor/vue.js';
import { loadProducts } from '../models/catalog.js';
import { request } from '../services/api.js';

async function allRecords(table) {
  const records = [];
  let total;
  do {
    const { data, meta } = await request(`/admin/${table}?limit=100&offset=${records.length}`);
    records.push(...data);
    total = data.length ? meta.total : records.length;
  } while (records.length < total);
  return records;
}

export default {
  setup() {
    const products = ref([]);
    const locations = ref([]);
    const warehouseNames = ref({});
    const search = ref('');
    const productId = ref('');
    const offset = ref(0);
    const total = ref(0);
    let searchTimer;
    const locationId = ref('');
    const lots=ref([]), lotId=ref(''), expiry=ref(false), movements=ref([]), ledgerOffset=ref(0);
    const productLots=computed(()=>lots.value.filter(l=>String(l.id_producto)===String(productId.value)));
    let ledgerRequest=0;
    async function ledger(next=0){
      const revision=++ledgerRequest;
      const data=productId.value ? (await request('/admin/kardex/'+productId.value+'?offset='+next)).data : [];
      if(revision===ledgerRequest){movements.value=data;ledgerOffset.value=next;}
    }
    watch(productId,()=>{lotId.value='';expiry.value=false;movements.value=[];ledger().catch(error=>message.value=error.message);});
    const busy = ref(false);
    const message = ref('');
    const filtered = computed(() => products.value);
    const selected = computed(() => products.value.find(product => product.id === productId.value));
    async function fetchProducts(next = 0) {
      const result = await loadProducts({offset:next,q:search.value.trim()});
      products.value = result.data;
      offset.value = next;
      total.value = result.meta.total;
      if (!products.value.some(product => product.id === productId.value)) productId.value = '';
    }
    watch(search, () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => run(() => fetchProducts()), 250);
    });
    async function run(work) {
      if (busy.value) return;
      message.value = '';
      busy.value = true;
      try { await work(); }
      catch (error) { message.value = error.message; }
      finally { busy.value = false; }
    }
    async function refreshLocations() {
      const [warehouses, bins] = await Promise.all([allRecords('almacen'), allRecords('ubicacion')]);
      locations.value = bins;
      warehouseNames.value = Object.fromEntries(warehouses.map(row => [row.id_almacen, row.nombre]));
    }
    function refresh() {
      return run(async () => {
        await Promise.all([fetchProducts(), refreshLocations(), allRecords('lote').then(rows=>lots.value=rows)]);
      });
    }
    function createLocation(event) {
      const form = event.currentTarget;
      const body = Object.fromEntries(new FormData(form));
      return run(async () => {
        const { data } = await request('/admin/operaciones/ubicacion', { method:'POST', body });
        form.reset();
        await refreshLocations();
        locationId.value = data.id_ubicacion;
        message.value = 'Ubicación creada.';
      });
    }
    function countStock(event) {
      const form = event.currentTarget;
      const body = Object.fromEntries(new FormData(form));
      return run(async () => {
        body.caducidad=expiry.value;
        await request('/admin/operaciones/conteo', { method:'POST', body });
        await ledger();
        form.elements.cantidad.value = '';
        form.elements.referencia.value = '';
        message.value = 'Conteo guardado. La disponibilidad de la tienda ya está actualizada.';
        const { data } = await request('/productos/' + body.id_producto);
        const product = products.value.find(item => item.id === data.id);
        if (product) product.stock = data.stock;
      });
    }

    function saveRotation(event) {
      const rotacion = new FormData(event.currentTarget).get('rotacion');
      return run(async () => {
        await request('/admin/inventario/'+productId.value+'/rotacion',{method:'PATCH',body:{rotacion}});
        message.value = 'Regla de salida guardada para este producto.';
      });
    }
    onMounted(refresh);
    return { saveRotation,productLots,lotId,expiry,movements,ledgerOffset,ledger,locations, warehouseNames, search, productId, locationId, busy, message, filtered,
      selected, offset, total, run, fetchProducts, refresh, createLocation, countStock };
  },
  template: `
    <section class="account-panel" aria-labelledby="inventory-title">
      <h2 id="inventory-title">Inventario</h2>
      <p role="status" class="account-status">{{ busy ? 'Consultando inventario…' : message }}</p>
      <div class="inventory-grid">
        <form @submit.prevent="countStock">
          <h3>Registrar conteo físico</h3>
          <p>Compara lo que hay en la bodega con el inventario. Escribe el total que queda en la ubicación y el motivo del ajuste. El Kardex registra la diferencia.</p>
          <p class="account-muted">Ingresa el total contado que queda en la ubicación y lote elegidos tras el ajuste.</p>
          <label>Buscar producto <input v-model="search" type="search" placeholder="Nombre de la botella"></label>
          <label>Producto
            <select v-model="productId" name="id_producto" required :disabled="busy">
              <option value="">Elige un producto</option>
              <option v-for="product in filtered" :key="product.id" :value="product.id">{{ product.name }} · {{ product.size }}</option>
            </select>
          </label>
          <p class="account-muted">{{ total }} productos encontrados.</p>
          <button type="button" class="secondary" :disabled="busy || offset === 0" @click="run(() => fetchProducts(Math.max(0, offset-10)))">Anterior</button>
          <button type="button" class="secondary" :disabled="busy || offset+10 >= total" @click="run(() => fetchProducts(offset+10))">Siguiente</button>
          <p v-if="selected" class="account-muted">Stock disponible en la tienda: {{ selected.stock }}.</p>
          <label>Ubicación
            <select v-model="locationId" name="id_ubicacion" required :disabled="busy">
              <option value="">{{ locations.length ? 'Elige una ubicación' : 'Crea una ubicación para empezar' }}</option>
              <option v-for="location in locations" :key="location.id_ubicacion" :value="location.id_ubicacion">{{ warehouseNames[location.id_almacen] }} · {{ location.codigo }}</option>
            </select>
          </label>
          <label>Lote<select name="id_lote" v-model="lotId" @change="expiry=false"><option value="">Existencias sin lote</option><option v-for="l in productLots" :value="l.id_lote">{{ l.codigo_lote }} · {{ l.fecha_caducidad?.slice(0,10) || 'Sin caducidad' }}</option></select></label>
          <label v-if="lotId"><input type="checkbox" v-model="expiry"> Baja por caducidad</label>
          <p v-if="expiry">Si retiras todo el lote, ingresa cero unidades y describe el motivo del retiro.</p>
          <label>Unidades contadas <input name="cantidad" type="number" min="0" max="99999999999" step="0.001" required></label>
          <label>Motivo del conteo <input name="referencia" required maxlength="100" placeholder="Ej. Inventario inicial"></label>
          <button class="account-primary" :disabled="busy || !locations.length || !productId">Guardar conteo</button>
        </form>
        <form @submit.prevent="createLocation">
          <h3>Crear ubicación</h3>
          <p>Registra el lugar donde se guarda la mercadería. Podrás seleccionarlo al recibir una compra o ajustar el inventario.</p>
          <label>Nombre del almacén <input name="almacen" required maxlength="100" autocomplete="off"></label>
          <label>Dirección del almacén <input name="direccion" required maxlength="300" autocomplete="street-address"></label>
          <label>Código de ubicación <input name="codigo" required maxlength="40" placeholder="Ej. VITRINA-01"></label>
          <button class="secondary" :disabled="busy">Crear ubicación</button>
          <button type="button" class="secondary" :disabled="busy" @click="refresh">Actualizar listas</button>
        </form>
      </div>
      <section v-if="selected"><h3>Kardex · {{selected.name}}</h3><p>Consulta las entradas, salidas y ajustes de este producto por fecha, lote y ubicación.</p>
        <form :key="productId" @submit.prevent="saveRotation">
          <label>Regla de salida<select name="rotacion" required>
            <option value="">Elige una regla para este producto</option>
            <option value="FEFO">Primero el lote que vence antes (FEFO)</option>
            <option value="FIFO">Primero el lote que ingresó antes (FIFO)</option>
          </select></label>
          <button :disabled="busy">Guardar regla de salida</button>
        </form>
        <p v-if="!movements.length">Sin movimientos en esta página.</p>
        <div v-else class="table-scroll"><table><thead><tr><th>Fecha</th><th>Movimiento</th><th>Lote</th><th>Ubicación</th><th>Unidades</th><th>Costo unitario (USD)</th><th>Valor de entrada (USD)</th><th>Observación</th></tr></thead>
        <tbody><tr v-for="m in movements" :key="m.id_movimiento_inventario"><td>{{ new Date(m.fecha).toLocaleString('es-EC') }}</td><td>{{m.movimiento}}</td><td>{{m.codigo_lote || 'Sin lote'}}</td><td>{{m.ubicacion}}</td><td>{{m.unidades}}</td><td>{{m.costo_unitario ?? "—"}}</td><td>{{m.costo_entrada ?? "—"}}</td><td>{{m.referencia}}</td></tr></tbody></table></div>
        <button :disabled="busy || !ledgerOffset" @click="run(()=>ledger(ledgerOffset-25))">Movimientos anteriores en la lista</button>
        <button :disabled="busy || movements.length<25" @click="run(()=>ledger(ledgerOffset+25))">Más movimientos</button>
      </section>
    </section>
  `,
};
