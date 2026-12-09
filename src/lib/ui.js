// Traduce el tono de negocio (ok, warn, danger, info, muted) a las clases de Bootstrap.
const TONES = { ok: 'success', warn: 'warning', danger: 'danger', info: 'info', muted: 'secondary' };
export const bootstrapTone = tone => TONES[tone] || 'secondary';
export const badgeClass = tone => {
  const t = bootstrapTone(tone);
  return `rounded-pill bg-${t}-subtle text-${t}-emphasis`;
};
