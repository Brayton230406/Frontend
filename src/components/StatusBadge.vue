<script setup>
defineProps({ tone: { type: String, default: 'muted' }, label: { type: String, required: true } });
</script>
<template><span class="badge" :class="'badge-' + tone">{{ label }}</span></template>
