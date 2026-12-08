// Cliente HTTP único: base configurable, token por pestaña, errores por campo e idempotencia.
const PRODUCTION_API = 'https://michoks-web.onrender.com/api/v1';
export const apiBase = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api/v1' : PRODUCTION_API)).replace(/\/$/, '');
const TOKEN_KEY = 'michoks.session';

export class ApiError extends Error {
  constructor(message, { status = 0, fields = null, requestId = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
    this.requestId = requestId;
  }
}

export const getToken = () => { try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; } };
export function setToken(token) {
  try { if (token) sessionStorage.setItem(TOKEN_KEY, token); else sessionStorage.removeItem(TOKEN_KEY); } catch { /* almacenamiento bloqueado */ }
}

export function toQuery(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  const text = search.toString();
  return text ? '?' + text : '';
}

/** Ejecuta una petición y devuelve {data, meta}. Lanza ApiError con mensaje para la persona usuaria. */
export async function request(path, { method = 'GET', body, query, idempotencyKey, signal, timeout = 20000 } = {}) {
  const token = getToken();
  let response;
  try {
    response = await fetch(apiBase + path + toQuery(query), {
      method,
      cache: 'no-store',
      signal: signal || AbortSignal.timeout(timeout),
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error?.name === 'AbortError' && signal?.aborted) throw error;
    throw new ApiError('No se pudo conectar con MICHOKS. Revisa tu conexión y vuelve a intentarlo.', { status: 0 });
  }
  if (response.status === 204) return { data: null, meta: null };
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.status !== 'success') {
    if (response.status === 401 && token) {
      setToken(null);
      window.dispatchEvent(new CustomEvent('michoks:sesion-expirada'));
    }
    const message = response.status >= 500
      ? 'El servidor no pudo completar la operación. Inténtalo de nuevo en unos segundos.'
      : result?.error?.message || 'No se pudo completar la operación.';
    throw new ApiError(message, { status: response.status, fields: result?.error?.fields || null, requestId: result?.error?.requestId || response.headers.get('X-Correlation-ID') });
  }
  return { data: result.data, meta: result.meta || null };
}

export const api = {
  get: (path, query, options) => request(path, { ...options, query }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  del: (path, body, options) => request(path, { ...options, method: 'DELETE', body }),
};
