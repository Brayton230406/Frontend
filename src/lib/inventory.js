// Orden de salida que aplicará el servidor (inventory.core.js#candidates): se muestra al administrador
// para que vea qué lote sale primero. Nunca incluye lotes vencidos; empate: el registro más antiguo.
export function exitOrder(lots, policy, today) {
  const usable = lots.filter(l => Number(l.cantidad) - Number(l.reservado || 0) > 0 && !(l.fecha_caducidad && l.fecha_caducidad < today));
  const key = l => [
    policy === 'FEFO' ? (l.fecha_caducidad || '9999-12-31') : '',
    l.fecha_ingreso || '9999-12-31',
    String(l.id_existencia).padStart(20, '0'),
  ].join('|');
  return [...usable].sort((a, b) => key(a).localeCompare(key(b)));
}

/** Disponibilidad de un producto que se arma al vender: limitada por el componente más escaso. */
export function kitAvailability(components) {
  if (!components.length) return 0;
  return Math.min(...components.map(c => Math.floor(Number(c.disponible) / Number(c.cantidad))));
}

export function lotStatus(lot, today) {
  if (lot.fecha_caducidad && lot.fecha_caducidad < today) return { label: 'Vencido', tone: 'danger' };
  if (lot.fecha_caducidad) {
    const days = Math.round((Date.parse(lot.fecha_caducidad) - Date.parse(today)) / 86400000);
    if (days <= 30) return { label: `Vence en ${days} d`, tone: 'warn' };
  }
  return { label: 'Vigente', tone: 'ok' };
}
