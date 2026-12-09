// Utilidad compartida por los servicios: devuelve solo el cuerpo `data` de la respuesta.
import { api } from './api.js';

export const data = promise => promise.then(r => r.data);
export { api };
