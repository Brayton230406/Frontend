// Avisos y confirmaciones globales accesibles (región aria-live y diálogo modal).
import { reactive } from 'vue';

export const feedback = reactive({ toasts: [], confirm: null });
let seq = 0;

export function notify(message, tone = 'ok', timeout = 6000) {
  const id = ++seq;
  feedback.toasts.push({ id, message, tone });
  if (timeout) setTimeout(() => dismiss(id), timeout);
  return id;
}
export function dismiss(id) { const i = feedback.toasts.findIndex(t => t.id === id); if (i >= 0) feedback.toasts.splice(i, 1); }

/** Pide confirmación para acciones destructivas o irreversibles. Resuelve true/false. */
export function confirmAction({ title, message, confirmLabel = 'Confirmar', tone = 'danger', requireText = null }) {
  return new Promise(resolve => {
    feedback.confirm = { title, message, confirmLabel, tone, requireText, resolve: value => { feedback.confirm = null; resolve(value); } };
  });
}
