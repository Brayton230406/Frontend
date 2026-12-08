// Sesión por pestaña: el JWT vive en sessionStorage y el backend vuelve a validar rol y propiedad en cada petición.
import { reactive, computed, readonly } from 'vue';
import { api, getToken, setToken } from '../services/api.js';

const state = reactive({ user: null, checked: false, loading: false, expired: false });
let pending = null;

if (typeof window !== 'undefined') {
  window.addEventListener('michoks:sesion-expirada', () => { state.user = null; state.expired = true; });
}

export async function loadSession(force = false) {
  if (!getToken()) { state.user = null; state.checked = true; return null; }
  if (state.checked && !force) return state.user;
  pending ||= (async () => {
    state.loading = true;
    try { state.user = (await api.get('/auth/me')).data; }
    catch { state.user = null; setToken(null); }
    finally { state.checked = true; state.loading = false; pending = null; }
    return state.user;
  })();
  return pending;
}

export function useSession() {
  const roles = computed(() => state.user?.roles || []);
  return {
    state: readonly(state),
    user: computed(() => state.user),
    isAdmin: computed(() => roles.value.includes('administrador')),
    isCustomer: computed(() => roles.value.includes('cliente')),
    hasRole: role => roles.value.includes(role),
    async login(identifier, password) {
      const { data } = await api.post('/auth/login', { identifier, password });
      setToken(data.token);
      state.user = data.user; state.checked = true; state.expired = false;
      return data.user;
    },
    async register(form) {
      await api.post('/auth/registro', form);
      return this.login(form.nombre_usuario, form.password);
    },
    async logout() {
      try { if (getToken()) await api.post('/auth/logout'); } catch { /* la sesión local se descarta igual */ }
      setToken(null); state.user = null;
    },
  };
}

/** Destino seguro tras iniciar sesión: solo rutas internas de la SPA. */
export function safeRedirect(value, fallback = '/') {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : fallback;
}
