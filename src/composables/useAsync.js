// Estados de carga, vacío, error y reintento para cualquier consulta.
import { ref, shallowRef } from 'vue';

export function useAsync(loader, { immediate = true, initial = null } = {}) {
  const data = shallowRef(initial);
  const meta = shallowRef(null);
  const loading = ref(false);
  const error = shallowRef(null);
  let lastArgs = [];
  let ticket = 0;
  async function run(...args) {
    lastArgs = args;
    const current = ++ticket;
    loading.value = true; error.value = null;
    try {
      const result = await loader(...args);
      if (current !== ticket) return;
      if (result && typeof result === 'object' && 'data' in result && 'meta' in result) { data.value = result.data; meta.value = result.meta; }
      else data.value = result;
    } catch (e) {
      if (current === ticket) error.value = e;
    } finally {
      if (current === ticket) loading.value = false;
    }
  }
  if (immediate) run();
  return { data, meta, loading, error, run, retry: () => run(...lastArgs) };
}
