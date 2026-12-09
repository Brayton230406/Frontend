// Inventario por lote y Kardex. Las operaciones que mueven stock usan Idempotency-Key.
import { api, data } from './http.js';

export const registerAdjustment = (body, idempotencyKey) => data(api.post('/admin/inventario/ajustes', body, { idempotencyKey }));
export const assembleProduct = (body, idempotencyKey) => data(api.post('/admin/inventario/armado', body, { idempotencyKey }));
export const listKardex = params => api.get('/admin/kardex', params);
export const correctMovement = (id, body, idempotencyKey) => data(api.post(`/admin/kardex/${id}/correccion`, body, { idempotencyKey }));
