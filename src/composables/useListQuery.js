// Búsqueda, filtros y paginación sincronizados con la URL (se pueden compartir y sobreviven a la recarga).
import { reactive, watch, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAsync } from './useAsync.js';

export function useListQuery(loader, { defaults = {}, pageSize = 20 } = {}) {
  const route = useRoute();
  const router = useRouter();
  const filters = reactive({ ...defaults, ...pick(route.query, Object.keys(defaults)) });
  const page = computed(() => Math.max(1, Number(route.query.pagina) || 1));
  const list = useAsync(() => loader({ ...clean(filters), limit: pageSize, offset: (page.value - 1) * pageSize }), { immediate: true, initial: [] });
  const total = computed(() => list.meta.value?.total ?? (Array.isArray(list.data.value) ? list.data.value.length : 0));
  const pages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
  let timer;
  function apply(resetPage = true) {
    clearTimeout(timer);
    const query = { ...clean(filters) };
    if (!resetPage && page.value > 1) query.pagina = String(page.value);
    router.replace({ query });
  }
  watch(() => route.query, () => { Object.assign(filters, { ...defaults, ...pick(route.query, Object.keys(defaults)) }); list.run(); });
  return {
    ...list, filters, page, pages, total, pageSize,
    search: () => { clearTimeout(timer); timer = setTimeout(() => apply(true), 300); },
    apply,
    goTo: n => router.replace({ query: { ...route.query, pagina: n > 1 ? String(n) : undefined } }),
    reset: () => { Object.assign(filters, defaults); apply(true); },
  };
}

function pick(query, keys) { return Object.fromEntries(keys.filter(k => typeof query[k] === 'string').map(k => [k, query[k]])); }
function clean(values) { return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v !== null && v !== undefined)); }
