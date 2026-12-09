// Resumen del panel, selectores y catálogos de configuración (tablas del esquema y extensión RDA 3).
import { api, data } from './http.js';

export const getSummary = () => data(api.get('/admin/resumen'));
export const getOptions = name => data(api.get('/admin/opciones/' + name));
export const listUsers = () => data(api.get('/admin/usuario', { limit: 100 }));
export const revokeSession = id => api.post(`/admin/sesiones/${id}/revocacion`);

// Tablas genéricas del esquema michoks (lista cerrada en el servidor).
export const listTable = (table, params) => api.get('/admin/' + table, params);
export const createRow = (table, body) => data(api.post('/admin/' + table, body));
export const updateRow = (table, key, body) => data(api.patch('/admin/' + table, { key, data: body }));
export const deleteRow = (table, key) => api.del('/admin/' + table, { key });

// Configuración de la extensión RDA 3 (políticas, motivos, empaques…).
export const listConfig = table => data(api.get('/admin/config/' + table));
export const createConfig = (table, body) => data(api.post('/admin/config/' + table, body));
export const updateConfig = (table, id, body) => data(api.patch(`/admin/config/${table}/${id}`, body));
