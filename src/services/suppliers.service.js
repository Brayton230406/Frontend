// Proveedores y sus contactos.
import { api, data } from './http.js';

export const listSuppliers = params => api.get('/admin/proveedores', params);
export const saveSupplier = (id, body) => data(id
  ? api.patch('/admin/proveedor', { key: { id_proveedor: id }, data: body })
  : api.post('/admin/proveedor', body));
export const addContact = body => data(api.post('/admin/contacto_proveedor', body));
/** Elimina el proveedor o lo desactiva si tiene compras; la respuesta indica qué ocurrió. */
export const deleteSupplier = id => data(api.del('/admin/proveedores/' + id));
/** Productos que vende el proveedor, con su empaque habitual y último precio (para proponerlos en Compras). */
export const listSupplierProducts = id => data(api.get(`/admin/proveedores/${id}/productos`));
