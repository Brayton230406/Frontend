// Carrito persistido del cliente autenticado.
import { api, data } from './http.js';

export const getCart = () => data(api.get('/carrito'));
export const saveCart = items => api.put('/carrito', { items });
