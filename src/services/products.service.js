// Productos del panel administrativo (CRUD, lotes y vencidos).
import { api, data } from './http.js';

export const listProducts = params => api.get('/admin/productos', params);
export const getProduct = id => data(api.get('/admin/productos/' + id));
export const listExpiredProducts = () => data(api.get('/admin/productos', { estado: 'vencidos', limit: 50 }));
export const listLots = id => data(api.get(`/admin/productos/${id}/lotes`));
export const saveProduct = (id, body) => data(id ? api.put('/admin/productos/' + id, body) : api.post('/admin/productos', body));
/** Elimina el producto o lo desactiva si tiene historial; la respuesta indica qué ocurrió. */
export const deleteProduct = id => data(api.del('/admin/productos/' + id));
export const reactivateProduct = id => api.post(`/admin/productos/${id}/reactivacion`);
/** Vista previa del siguiente SKU de la secuencia (MCH-0001…); el definitivo lo asigna el servidor al guardar. */
export const nextSku = () => data(api.get('/admin/productos/siguiente-sku'));
