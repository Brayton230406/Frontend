// Catálogo público de la tienda (sin costos ni proveedores).
import { api, data } from './http.js';

export const listProducts = params => api.get('/productos', params);
export const getProduct = id => data(api.get('/productos/' + id));
export const listCategories = () => data(api.get('/productos/categorias'));
export const listBranches = () => data(api.get('/sucursales'));
