import AdminDatePicker from './admin-date-picker.js';
import { recordLabel } from '../models/admin-display.js';

const definitions = {
  facturar: {label:'Emitir factura', hint:'Usa esta opción para facturar un pedido que todavía no tiene factura.', fields:[
    ['id_pedido','Pedido','pedido'], ['id_datos_facturacion','Datos de facturación','datos_facturacion'], ['numero','Número de factura','text',true,60]]},
  pagar: {label:'Registrar pago recibido', hint:'Registra el dinero que ya recibió la tienda. El importe debe estar dentro del saldo pendiente.', fields:[
    ['id_factura','Factura','factura'], ['id_metodo_pago','Método de pago','metodo_pago'], ['importe','Importe recibido (USD)','number'], ['referencia','Referencia del pago','text',false,160]]},
  despachar: {label:'Despachar pedido', hint:'Usa esta opción al preparar la salida. El sistema descuenta las unidades reservadas y registra la salida en el Kardex.', fields:[
    ['id_pedido','Pedido','pedido'], ['id_transportista','Transportista','transportista'], ['guia','Número de guía','text',false,100],
    ['id_tarifa_delivery','Tarifa de entrega','tarifa_delivery'], ['ventana_inicio','Entrega desde','datetime-local'], ['ventana_fin','Entrega hasta','datetime-local'],
    ['id_repartidor','Repartidor','repartidor',false], ['id_vehiculo','Vehículo','vehiculo',false]]},
  entregar: {label:'Confirmar entrega', hint:'Marca como entregado el pedido cuando el cliente lo recibe.', fields:[
    ['id_envio','Envío','envio'], ['receptor','Nombre de quien recibe','text',false,160], ['observacion','Observación','text',false,1000], ['url_evidencia','Enlace a evidencia','url',false,2000]]},
};
const inputs = new Set(['text','number','datetime-local','url']);

export default {
  components:{AdminDatePicker},
  props:{busy:Boolean, loadOptions:{type:Function,required:true}},
  emits:['submit'],
  data:()=>({mode:'facturar',values:{},records:{},loading:false,error:'',revision:0}),
  computed:{
    definition(){return definitions[this.mode];},
    options(){return Object.entries(definitions);},
    delivery(){return this.records.pedido?.find(row=>row.id_pedido===this.values.id_pedido)?.modalidad_entrega==='delivery';},
    fields(){
      const deliveryFields=['id_tarifa_delivery','ventana_inicio','ventana_fin','id_repartidor','id_vehiculo'];
      return this.definition.fields.filter(([name])=>this.delivery || !deliveryFields.includes(name));
    }
  },
  mounted(){this.load();},
  methods:{
    isInput(type){return inputs.has(type);},
    async load(){
      const revision=++this.revision;
      this.values={impuestos:[]};
      this.error='';
      this.loading=true;
      try {
        const sources=this.definition.fields.map(([, ,type])=>type).filter(type=>!inputs.has(type));
        if(this.mode==='facturar') sources.push('impuesto','factura');
        const entries=await Promise.all(sources.map(async source=>[source,await this.loadOptions(source)]));
        if(revision===this.revision) this.records=Object.fromEntries(entries);
      } catch(error) {
        if(revision===this.revision) this.error=error.message;
      } finally {
        if(revision===this.revision) this.loading=false;
      }
    },
    choices(name,table){
      const rows=this.records[table] || [];
      if(name==='id_datos_facturacion'){
        const client=this.records.pedido?.find(row=>row.id_pedido===this.values.id_pedido)?.id_cliente;
        return rows.filter(row=>client && row.id_cliente===client);
      }
      if(name==='id_pedido' && this.mode==='facturar') {
        const billed=new Set(this.records.factura?.map(row=>row.id_pedido));
        return rows.filter(row=>!billed.has(row.id_pedido));
      }
      return rows;
    },
    recordName(row,table,key){return recordLabel(row,table,key);},
    submit(){
      this.error='';
      const data={};
      for(const [name,,type] of this.fields){
        const value=this.values[name];
        if(value!==undefined && value!=='') data[name]=type==='datetime-local'?new Date(value).toISOString():value;
      }
      if(this.mode==='facturar') data.impuestos=this.values.impuestos;
      if(this.delivery && (!data.ventana_inicio || !data.ventana_fin)){this.error='Elige la fecha y hora de inicio y fin de la entrega.';return;}
      if(data.ventana_inicio && data.ventana_fin<=data.ventana_inicio){this.error='La hora final debe ser posterior a la inicial.';return;}
      if(Boolean(data.id_repartidor)!==Boolean(data.id_vehiculo)){this.error='Selecciona el repartidor y su vehículo, o deja ambos campos vacíos.';return;}
      this.$emit('submit',{name:this.mode,data});
    }
  },
  template:`<section>
    <h2>Operaciones de pedidos</h2>
    <p>Usa esta sección para facturar, registrar pagos, despachar y confirmar entregas. Las recepciones se registran en Compras a proveedores.</p>
    <label>¿Qué quieres hacer?<select v-model="mode" @change="load" :disabled="busy">
      <option v-for="[name,d] in options" :value="name" :key="name">{{d.label}}</option>
    </select></label>
    <p>{{definition.hint}}</p><p v-if="loading" role="status">Cargando opciones…</p><p v-if="error" role="alert">{{error}}</p>
    <form v-if="!loading" @submit.prevent="submit">
      <div v-for="[name,label,type,required=true,max] in fields" :key="name">
        <label>{{label}}{{required ? '' : ' (opcional)'}}
          <admin-date-picker v-if="type==='datetime-local'" :field-id="'operation-'+name" v-model="values[name]" :disabled="busy" required timed />
          <input v-else-if="isInput(type)" :type="type" v-model="values[name]" :required="required" :disabled="busy" :maxlength="max"
            :min="type==='number' ? '0.01' : undefined" :step="type==='number' ? '0.01' : undefined">
          <select v-else :aria-label="label" v-model="values[name]" :required="required" :disabled="busy" @change="name==='id_pedido' && (values.id_datos_facturacion='')">
            <option value="">{{required ? 'Seleccionar' : 'Sin selección'}}</option>
            <option v-for="row in choices(name,type)" :key="row[name]" :value="row[name]">{{recordName(row,type,name)}}</option>
          </select>
        </label>
        <small v-if="!isInput(type) && !choices(name,type).length">{{name==='id_datos_facturacion' && !values.id_pedido ? 'Elige primero un pedido.' : 'Todavía no hay opciones disponibles para este campo.'}}</small>
      </div>
      <fieldset v-if="mode==='facturar' && records.impuesto?.length"><legend>Impuestos aplicables</legend>
        <label v-for="tax in records.impuesto" :key="tax.id_impuesto"><input type="checkbox" v-model="values.impuestos" :value="tax.id_impuesto"> {{tax.nombre}}</label>
      </fieldset>
      <button :disabled="busy">{{definition.label}}</button>
    </form>
  </section>`
};
