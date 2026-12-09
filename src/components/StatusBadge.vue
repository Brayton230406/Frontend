<script setup>
import { badgeClass } from '../lib/ui.js';
defineProps({ tone: { type: String, default: 'muted' }, label: { type: String, required: true } });
</script>
<template><span class="badge" :class="badgeClass(tone)">{{ label }}</span></template>
