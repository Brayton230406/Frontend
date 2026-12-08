// Formatos de negocio en español de Ecuador (USD, fecha local de la tienda).
const money = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' });
const number = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 3 });
const dateTime = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil' });

export const formatMoney = value => (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) ? '—' : money.format(Number(value));
export const formatNumber = value => (value === null || value === undefined || value === '') ? '—' : number.format(Number(value));

/** Fecha de calendario (YYYY-MM-DD) sin conversión de zona horaria. */
export function formatDate(value) {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (!match) return String(value);
  return `${match[3]}/${match[2]}/${match[1]}`;
}
export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : dateTime.format(date);
}

/** Fecha de hoy en la zona de la tienda, como YYYY-MM-DD; offset en días. */
export function businessToday(offset = 0, now = new Date()) {
  const shifted = new Date(now.getTime() + offset * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(shifted);
}

export function daysUntil(date, today = businessToday()) {
  if (!date) return null;
  return Math.round((Date.parse(String(date).slice(0, 10)) - Date.parse(today)) / 86400000);
}

export const pluralize = (count, one, many) => `${formatNumber(count)} ${Number(count) === 1 ? one : many}`;
