// Autenticación: sesión JWT del usuario actual.
import { api, data } from './http.js';

export const currentUser = () => data(api.get('/auth/me'));
export const login = (identifier, password) => data(api.post('/auth/login', { identifier, password }));
export const register = form => data(api.post('/auth/registro', form));
export const logout = () => api.post('/auth/logout');
// El token vive en el cliente HTTP; la sesión lo consulta por aquí para no depender de api.js.
export { getToken, setToken } from './api.js';
