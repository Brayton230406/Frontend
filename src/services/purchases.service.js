// Compras: orden al proveedor y recepción por lote (entrada con costo al Kardex).
import { api, data } from './http.js';

export const listPurchases = params => api.get('/admin/compras', params);
export const registerPurchase = body => data(api.post('/admin/operaciones/compra-recibida', body));
export const receivePurchase = body => data(api.post('/admin/operaciones/recibir', body));
