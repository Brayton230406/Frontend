<script setup>
import { ref } from 'vue';
const dark = ref(document.documentElement.dataset.theme === 'dark');
function toggle() {
  dark.value = !dark.value;
  const theme = dark.value ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.bsTheme = theme; // modo de color de Bootstrap
  try { localStorage.setItem('michoks-theme', dark.value ? 'dark' : 'light'); } catch { /* preferencia solo en esta visita */ }
}
</script>
<template>
  <button class="theme-btn" type="button" :aria-pressed="dark" :aria-label="dark ? 'Activar modo claro' : 'Activar modo oscuro'" @click="toggle">
    <span aria-hidden="true">{{ dark ? '☀' : '☾' }}</span>
  </button>
</template>
