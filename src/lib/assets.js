// Las rutas de imagen del catálogo son relativas (assets/...) o https: se resuelven contra la base publicada.
export function assetUrl(path) {
  if (!path) return import.meta.env.BASE_URL + 'assets/michoks-logo.svg';
  if (/^https:\/\//.test(path)) return path;
  return import.meta.env.BASE_URL + String(path).replace(/^\.?\//, '');
}
