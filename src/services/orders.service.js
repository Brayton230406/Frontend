// Pedidos del cliente: registro idempotente, consulta y cancelación de los propios.
import { api, data } from './http.js';

export const listMyOrders = () => data(api.get('/pedidos/mis-pedidos'));
export const getMyOrder = id => data(api.get('/pedidos/' + id));
export const createOrder = (body, idempotencyKey) => data(api.post('/pedidos', body, { idempotencyKey }));
export const getMyInvoice = id => data(api.get(`/pedidos/${id}/factura`));
export const cancelMyOrder = (id, motivo) => api.post(`/pedidos/${id}/cancelacion`, { motivo });
export const paySimulated = id => data(api.post(`/pedidos/${id}/pago-simulado`, {}));
