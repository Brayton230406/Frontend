<script setup>
import { configTables, configGroups } from '../../lib/config-tables.js';
</script>

<template>
  <div class="page-head"><div><h1>Configuración</h1><p>Listas que alimentan los formularios (marcas, empaques, ubicaciones…). Lo que crees aquí aparece al instante en los selectores; lo que desactives deja de ofrecerse pero se conserva en el historial.</p></div></div>
  <div class="vstack gap-3">
    <section v-for="g in configGroups" :key="g.title">
      <h2 style="font-size:1.4rem">{{ g.title }}</h2>
      <div class="grid-3">
        <RouterLink v-for="name in g.items" :key="name" class="stat" :to="{ name: 'admin-config-tabla', params: { tabla: name } }">
          <b style="font-size:1.4rem">{{ configTables[name].title }}</b><span>{{ configTables[name].help }}</span>
        </RouterLink>
      </div>
    </section>
  </div>
</template>
