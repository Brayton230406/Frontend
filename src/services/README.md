# Capa de servicios (Modelo del frontend)

Cada archivo `*.service.js` agrupa las operaciones HTTP de un dominio y es el **único** lugar del
frontend que conoce las rutas de la API. Las vistas y los composables llaman a estas funciones; nunca
a `api.js` directamente.

- `api.js`: cliente HTTP único (Fetch): URL base, token JWT, tiempo límite, Idempotency-Key y errores.
- Las funciones de listado (`list…`) devuelven `{ data, meta }` para la paginación de `useListQuery`.
- El resto devuelve solo `data`.
