// Claves de idempotencia: se conservan hasta que la operación termina con éxito para que un reintento no duplique.
export function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function pendingKey(scope, storage = sessionStorage) {
  const name = 'michoks.idem.' + scope;
  let key = null;
  try { key = storage.getItem(name); } catch { /* sin almacenamiento */ }
  if (!key) { key = uuid(); try { storage.setItem(name, key); } catch { /* clave solo en memoria */ } }
  return { key, done: () => { try { storage.removeItem(name); } catch { /* nada que limpiar */ } } };
}
