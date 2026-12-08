// Etiquetas de catálogo y del estado de publicación que calcula el backend (catalog-status.js).
export function availabilityLabel(stock) {
  const n = Number(stock) || 0;
  if (n < 1) return { label: 'Agotado', tone: 'danger' };
  if (n <= 5) return { label: `Últimas ${n}`, tone: 'warn' };
  return { label: 'Disponible', tone: 'ok' };
}

export const publicationTone = { 'En venta': 'ok', Agotado: 'warn', Oculto: 'info', Inactivo: 'muted' };

/** Texto de diagnóstico para la persona administradora: qué falta y cómo corregirlo. */
export function diagnosis(status) {
  if (!status) return [];
  return [...(status.faltantes || []).map(f => ({ ...f, tipo: 'falta' })), ...(status.alertas || []).map(a => ({ ...a, tipo: 'alerta' }))];
}

export const policyHelp = {
  FEFO: 'Primero en vencer, primero en salir: se despacha el lote con caducidad más próxima.',
  FIFO: 'Primero en entrar, primero en salir: se despacha el lote que ingresó antes.',
};
