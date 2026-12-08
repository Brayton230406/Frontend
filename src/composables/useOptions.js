// Selectores alimentados por la API: lo nuevo aparece al recargar y los valores históricos inactivos se conservan.
import { shallowRef, ref } from 'vue';
import { api } from '../services/api.js';

const cache = new Map();

export function invalidateOptions(name) { if (name) cache.delete(name); else cache.clear(); }

export function useOptions(name) {
  const items = shallowRef([]);
  const loading = ref(true);
  const error = ref(null);
  async function load(force = false) {
    loading.value = true; error.value = null;
    try {
      if (force || !cache.has(name)) cache.set(name, api.get('/admin/opciones/' + name).then(r => r.data));
      items.value = await cache.get(name);
    } catch (e) { cache.delete(name); error.value = e; }
    finally { loading.value = false; }
  }
  load();
  return { items, loading, error, reload: () => load(true) };
}

/**
 * Opciones visibles para un selector: activas + la actualmente elegida aunque esté inactiva,
 * marcada como "(inactivo)" para que el histórico no se pierda ni se cambie sin querer.
 */
export function selectableOptions(options, selected = []) {
  const chosen = new Set((Array.isArray(selected) ? selected : [selected]).filter(Boolean).map(String));
  return options
    .filter(o => o.activo !== false || chosen.has(String(o.value)))
    .map(o => (o.activo === false ? { ...o, label: o.label + ' (inactivo)' } : o));
}
