import { displayLabel, displayValue, recordLabel } from '../models/admin-display.js';
import { fieldError } from '../models/admin-validation.js';
import template from '../views/account.js';
import { createApp, ref, computed, onMounted } from '../../vendor/vue.js';
import PurchasePanel from '../components/purchase-panel.js';
import InventoryPanel from '../components/inventory-panel.js';
import OperationsPanel from '../components/operations-panel.js';
import * as adminService from '../services/admin.service.js';
import OrderDetail from '../components/order-detail.js';
import { getToken, setToken, request } from '../services/api.js';

createApp({
  components: { PurchasePanel, OrderDetail, OperationsPanel, InventoryPanel },
  setup() {
    const user = ref(null);
    const busy = ref(false);
    const status = ref('');
    const operationVersion = ref(0);
    const mode = ref('login');
    const panel = ref('inventario');
    const signedIn = computed(() => Boolean(user.value));
    const isCustomer = computed(() => user.value?.roles.includes('cliente'));
    const isAdmin = computed(() => user.value?.roles.includes('administrador'));
    const activePanel = computed(() => panel.value === 'pedidos' && !isCustomer.value ? 'inventario' : panel.value);
    const orders = ref([]);
    const order = ref(null);
    const tables = ref([]);
    const selected = ref('');
    const definition = computed(() => tables.value.find(table => table.name === selected.value));
    const rows = ref([]);
    const total = ref(0);
    const offset = ref(0);
    const editKey = ref(null);
    const editor = ref({});
    const visibleColumns = computed(() => (definition.value?.columns || []).filter(column =>
      selected.value !== 'producto' || !['ingredientes', 'rotacion'].includes(column.name)));
    const editorColumns = computed(()=>visibleColumns.value.filter(c=>!c.generated && (!editKey.value || !definition.value.primaryKey.includes(c.name))) || []);
    const limit = 25;
    const related = ref({});
    const loadedTable = ref('');
    const references = computed(() => Object.fromEntries((definition.value?.references || []).map(item => [item.column,item])));
    const pageNumber = computed(() => Math.floor(offset.value / limit) + 1);
    const pageCount = computed(() => Math.max(1, Math.ceil(total.value / limit)));
    function relationLabel(column, value) {
      const reference = references.value[column.name];
      return related.value[reference.table]?.get(String(value)) ?? displayLabel(reference.table) + ' #' + value;
    }
    function cellLabel(column, value) {
      return value != null && references.value[column.name] ? relationLabel(column,value) : displayValue(value,column);
    }

    async function run(work) {
      if (busy.value) return;
      busy.value = true;
      status.value = '';
      try { await work(); }
      catch (error) {
        if (error.status === 401 && !getToken()) user.value = null;
        status.value = error.message;
      } finally { busy.value = false; }
    }

    async function loadAccount() {
      const {data} = await request('/auth/me');
      user.value = data;
      const section = location.hash.slice(1);
      panel.value = isCustomer.value && (section === 'pedidos' || !isAdmin.value) ? 'pedidos' : 'inventario';
      if (isCustomer.value) await loadOrders();
      if (data.roles.includes('administrador')) {
        tables.value = (await request('/admin/esquema')).data;
        selected.value = tables.value[0].name;
        await loadTable();
      }
    }
    async function loadOrders() { orders.value = (await request('/pedidos/mis-pedidos')).data; }
    function login(event) {
      const body = Object.fromEntries(new FormData(event.target));
      return run(async () => {
        const {data} = await request('/auth/login', {method:'POST', body});
        setToken(data.token);
        if (data.user.roles.includes('cliente') && new URLSearchParams(location.search).get('desde') === 'tienda') {
          location.assign('./#catalogo');
          return;
        }
        await loadAccount();
      });
    }
    function register(event) {
      const body = Object.fromEntries(new FormData(event.target));
      body.mayor_edad = body.mayor_edad === 'on';
      body.acepta_terminos = body.acepta_terminos === 'on';
      return run(async () => {
        await request('/auth/registro', {method:'POST', body});
        mode.value = 'login';
        status.value = 'Cuenta creada. Ya puedes iniciar sesión.';
      });
    }
    function logout() {
      return run(async () => {
        await request('/auth/logout', {method:'POST'});
        setToken(null);
        user.value = null;
        orders.value = [];
        order.value = null;
        tables.value = [];
        rows.value = [];
      });
    }
    function changePassword(event) {
      const form = event.currentTarget;
      const body = Object.fromEntries(new FormData(form));
      return run(async () => {
        if (body.nueva !== body.confirmacion) throw new Error('Las contraseñas nuevas deben coincidir.');
        await request('/auth/contrasena', { method:'PUT', body: { actual:body.actual, nueva:body.nueva } });
        form.reset();
        status.value = 'Contraseña actualizada. Se cerraron tus otras sesiones.';
      });
    }
    function openOrder(id) {
      return run(async () => { order.value = (await request('/pedidos/' + id)).data; });
    }
    function pay(id){return run(async()=>{
      await request('/pedidos/'+id+'/pago-simulado',{method:'POST'});
      await loadOrders(); status.value='Pago simulado registrado.';
    });}
    function cancel(id) {
      if (!window.confirm('¿Cancelar el pedido #' + id + '?')) return;
      return run(async () => {
        await request('/pedidos/' + id + '/cancelacion', {method:'POST'});
        order.value = null;
        await loadOrders();
        status.value = 'Pedido cancelado.';
      });
    }
    const initialStock=ref(''),stockLocation=ref('');
    const supplierId=ref(''), supplierCost=ref('');
    const productReady = ref(false);
    const productOptions = ref({});
    const productPackUnits = computed(() => productOptions.value.id_presentacion?.find(item => item.id_presentacion === editor.value.id_presentacion)?.unidades_pack || 1);
    const productLabels = {id_marca:'Marca',id_presentacion:'Presentación',sku:'Código SKU',nombre:'Nombre',descripcion:'Descripción',precio_base:'Precio en USD',activo:'Activo'};
    async function options(table) {
      const rows = [];
      let total;
      do {
        const result = await request('/admin/' + table + '?limit=100&offset=' + rows.length);
        rows.push(...result.data);
        total = result.meta.total;
        if (!result.data.length) break;
      } while (rows.length < total);
      return rows;
    }
    function openProducts() {
      return run(async () => {
        selected.value = 'producto';
        panel.value = 'registros';
        await loadTable();
      });
    }
    async function loadTable(next = 0) {
      productReady.value = false;
      if (selected.value === 'producto') {
        const [brands,sizes,bins,warehouses,suppliers]=await Promise.all(['marca','presentacion','ubicacion','almacen','proveedor'].map(options));
        productOptions.value = {suppliers:suppliers.filter(p=>p.activo),id_marca:brands,id_presentacion:sizes,bins:bins.map(bin=>({...bin,label:(warehouses.find(w=>w.id_almacen===bin.id_almacen)?.nombre || bin.id_almacen)+' · '+bin.codigo}))};
      }
      const table = selected.value;
      const relations = Object.values(references.value);
      const targets = [...new Map(relations.map(item => [item.table,item])).values()];
      const [result, choices] = await Promise.all([
        request(`/admin/${table}?limit=${limit}&offset=${next}`),
        Promise.all(targets.map(async ({table,target}) => [table,new Map((await options(table)).map(row =>
          [String(row[target]),recordLabel(row,table,target)]))])),
      ]);
      related.value = Object.fromEntries(choices);
      loadedTable.value = table;
      rows.value = result.data;
      total.value = result.meta.total;
      offset.value = next;
      edit(null);
      productReady.value = selected.value === 'producto';
    }
    const errors = ref({});
    const pending = ref({});
    let editorVersion = 0;
    async function verifyReference(column) {
      const version = editorVersion;
      const value = editor.value[column.name];
      pending.value[column.name] = false;
      if (!validate(column) || value === '' || value == null) return;
      const ref = definition.value.references.find(r=>r.column === column.name);
      const target = tables.value.find(t=>t.name === ref?.table);
      if (!target || target.primaryKey.length !== 1 || target.primaryKey[0] !== ref.target) return;
      pending.value[column.name] = true;
      try {
        await request('/admin/' + ref.table + '/registro?' + new URLSearchParams({[ref.target]:value}));
      } catch (error) {
        if (version === editorVersion && editor.value[column.name] === value)
          errors.value[column.name] = error.status === 404 ? 'No existe ese registro relacionado.' : error.message;
      } finally {
        if (version === editorVersion && editor.value[column.name] === value) pending.value[column.name] = false;
      }
    }
    function validate(column) {
      errors.value[column.name] = fieldError(column,editor.value[column.name]);
      return !errors.value[column.name];
    }
    function edit(row) {
      supplierId.value=''; supplierCost.value='';
      initialStock.value=''; stockLocation.value=productOptions.value.bins?.length===1?productOptions.value.bins[0].id_ubicacion:'';
      editorVersion++;
      pending.value = {};
      errors.value = {};
      const table = definition.value;
      editKey.value = row ? Object.fromEntries(table.primaryKey.map(key => [key, row[key]])) : null;
      const columns = editorColumns.value;
      editor.value=Object.fromEntries(columns.map(column=>{
        const value = row ? row[column.name] ?? '' : (selected.value==='producto' && column.name==='activo' ? true : '');
        return [column.name,editorDate(column,value)];
      }));
    }
    function editorDate(column,value) {
      if (!value) return value;
      if (column.type==='DATE') return String(value).slice(0,10);
      if (!column.type.startsWith('TIMESTAMP')) return value;
      const date = new Date(value);
      return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,23);
    }
    function save() {
      return run(async () => {
        const invalid = editorColumns.value.find(column => !validate(column));
        if (invalid) {
          status.value = (productLabels[invalid.name] || invalid.name) + ' · ' + errors.value[invalid.name];
          return;
        }
        const data={};
        for(const column of editorColumns.value) {
          let value=editor.value[column.name];
          if(value==='' || value==null){if(editKey.value && !column.required)data[column.name]=null;continue;}
          if(column.type.startsWith('TIMESTAMP')) value=new Date(value).toISOString();
          if(column.type==='BOOLEAN')value=value===true || value==='true';
          data[column.name]=value;
        }
        if(selected.value==='producto' && supplierId.value){data.id_proveedor=supplierId.value;data.costo_proveedor=supplierCost.value;}
        if(selected.value==='producto' && !editKey.value){data.stock_inicial=initialStock.value;if(Number(initialStock.value)>0)data.id_ubicacion=stockLocation.value;}
        const method = editKey.value ? 'PATCH' : 'POST';
        await request('/admin/' + selected.value, {method, body: editKey.value ? {key:editKey.value, data} : data});
        await loadTable(offset.value);
        status.value = 'Registro guardado.';
      });
    }
    function remove(row) {
      if (!window.confirm('¿Eliminar ' + (row.nombre || 'este registro') + '?')) return;
      return run(async () => {
        const key = Object.fromEntries(definition.value.primaryKey.map(name => [name, row[name]]));
        await request('/admin/' + selected.value, {method:'DELETE', body:{key}});
        await loadTable(rows.value.length === 1 ? Math.max(0, offset.value - limit) : offset.value);
        status.value = 'Registro eliminado.';
      });
    }
    function operate({name,data}) {
      return run(async()=>{
        await adminService.operate(name,data);
        operationVersion.value++;
        if(user.value.roles.includes('cliente'))await loadOrders();
        status.value = 'Operación completada.';
      });
    }
    onMounted(() => { if (getToken()) run(loadAccount); });
    return {operationVersion,productPackUnits,displayLabel,cellLabel,references,related,pageNumber,pageCount,loadedTable,supplierId,supplierCost,productReady,options,visibleColumns,initialStock,stockLocation,verifyReference,validate,errors,openProducts,productOptions,productLabels,user,busy,status,mode,panel,signedIn,isCustomer,isAdmin,activePanel,changePassword,orders,order,tables,selected,definition,rows,total,offset,limit,
      editor,editorColumns,editKey,login,register,logout,openOrder,pay,cancel,run,loadTable,edit,save,remove,operate};
  },
  template,
}).mount('#account');
