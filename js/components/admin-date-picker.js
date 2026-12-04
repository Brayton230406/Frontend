import { computed, ref } from '../../vendor/vue.js';

const format = new Intl.DateTimeFormat('es-EC',{dateStyle:'long',timeZone:'UTC'});
const monthFormat = new Intl.DateTimeFormat('es-EC',{month:'long',year:'numeric'});
const pad = number => String(number).padStart(2,'0');
const dayKey = date => [date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-');

export default {
  props:{modelValue:String, fieldId:String, disabled:Boolean, required:Boolean, timed:Boolean},
  emits:['update:modelValue','validate'],
  setup(props,{emit}) {
    const open=ref(false);
    const month=ref(new Date());
    const selected=computed(()=>props.modelValue?.slice(0,10) || '');
    const time=computed(()=>props.modelValue?.slice(11,16) || '00:00');
    const days=computed(()=>{
      const year=month.value.getFullYear(), index=month.value.getMonth();
      const first=new Date(year,index,1);
      const spaces=(first.getDay()+6)%7;
      return [...Array(spaces).fill(null),...Array.from({length:new Date(year,index+1,0).getDate()},(_,i)=>new Date(year,index,i+1))];
    });
    function toggle(){
      if(!open.value) month.value=selected.value ? new Date(selected.value+'T12:00:00') : new Date();
      open.value=!open.value;
    }
    function move(amount){
      month.value=new Date(month.value.getFullYear(),month.value.getMonth()+amount,1);
    }
    function choose(value){
      emit('update:modelValue',value && props.timed ? value+'T'+time.value : value);
      open.value=false;
      emit('validate');
      document.getElementById(props.fieldId)?.focus();
    }
    function updateTime(part,value){
      const [hours,minutes]=time.value.split(':');
      emit('update:modelValue',selected.value+'T'+(part===0 ? value+':'+minutes : hours+':'+value));
    }
    return {open,month,selected,time,days,toggle,move,choose,updateTime,dayKey,pad,format,monthFormat,today:dayKey(new Date())};
  },
  template:`
    <div class="admin-calendar" @keydown.esc.prevent="open && toggle()">
      <button :id="fieldId" class="admin-calendar-trigger" type="button" :disabled="disabled" :aria-expanded="open"
        :aria-controls="fieldId+'-calendar'" @click="toggle">
        <span aria-hidden="true">▦</span> {{selected ? format.format(new Date(selected+'T00:00:00Z')) : 'Elegir fecha'}}
      </button>
      <div v-show="open" class="admin-calendar-popup" :id="fieldId+'-calendar'" role="group" aria-label="Calendario">
        <div class="admin-calendar-header">
          <button type="button" aria-label="Mes anterior" @click="move(-1)">‹</button>
          <strong aria-live="polite">{{monthFormat.format(month)}}</strong>
          <button type="button" aria-label="Mes siguiente" @click="move(1)">›</button>
        </div>
        <div class="admin-calendar-days">
          <span v-for="weekday in ['Lu','Ma','Mi','Ju','Vi','Sá','Do']" :key="weekday" aria-hidden="true">{{weekday}}</span>
          <template v-for="(date,i) in days" :key="i">
            <button v-if="date" type="button" :aria-label="format.format(new Date(dayKey(date)+'T00:00:00Z'))"
              :aria-pressed="selected===dayKey(date)" :aria-current="today===dayKey(date)?'date':undefined"
              @click="choose(dayKey(date))">{{date.getDate()}}</button>
            <span v-else></span>
          </template>
        </div>
        <button type="button" @click="choose(today)">Hoy</button>
        <button v-if="!required && selected" type="button" @click="choose('')">Quitar fecha</button>
      </div>
      <div v-if="timed && selected" class="admin-calendar-time">
        <label>Hora<select :value="time.slice(0,2)" :disabled="disabled" @change="updateTime(0,$event.target.value)">
          <option v-for="n in 24" :key="n" :value="pad(n-1)">{{pad(n-1)}}</option>
        </select></label>
        <label>Minutos<select :value="time.slice(3,5)" :disabled="disabled" @change="updateTime(1,$event.target.value)">
          <option v-for="n in 60" :key="n" :value="pad(n-1)">{{pad(n-1)}}</option>
        </select></label>
      </div>
    </div>`
};
