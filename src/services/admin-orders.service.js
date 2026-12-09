// Pedidos y facturas vistos por el administrador.
import { api, data } from './http.js';

export const listOrders = params => api.get('/admin/pedidos', params);
export const getOrder = id => data(api.get('/admin/pedidos/' + id));
export const transitionOrder = (id, body, idempotencyKey) => data(api.post(`/admin/pedidos/${id}/transicion`, body, { idempotencyKey }));
export const listInvoices = params => api.get('/admin/facturas', params);
export const getInvoice = id => data(api.get('/admin/facturas/' + id));
export const annulInvoice = (id, motivo, idempotencyKey) => data(api.post(`/admin/facturas/${id}/anulacion`, { motivo }, { idempotencyKey }));
