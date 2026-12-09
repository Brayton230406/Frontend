# MICHOKS · Frontend en Vue 3

> **RDA 3:** resumen en español de lo que se hizo y se corrigió, con todos los enlaces (tienda, panel, informe PDF y capturas) → [CAMBIOS-RDA3.md](CAMBIOS-RDA3.md)

SPA de la licorería MICHOKS construida **exclusivamente con Vue 3** (framework asignado): tienda para clientes y panel
administrativo. Consume la [API REST en Render](https://michoks-web.onrender.com/api/v1) ([repositorio del backend](https://github.com/Brayton230406/Backend)).

| Recurso | Enlace |
|---|---|
| Aplicación desplegada (Render) | https://michoks-frontend.onrender.com |
| Copia en GitHub Pages | https://brayton230406.github.io/Frontend/ |
| Informe RDA 3 (PDF) | [`docs/RDA3-MICHOKS.pdf`](docs/RDA3-MICHOKS.pdf) |
| Capturas | [`docs/evidencias/`](docs/evidencias/) |

## Stack

| Pieza | Uso |
|---|---|
| **Vue 3** (Composition API, `<script setup>`, SFC `.vue`) | Framework de la interfaz: componentes, reactividad y estado |
| **Vue Router 4** | Rutas perezosas y guardas por sesión y rol |
| **Bootstrap 5.3 (solo CSS, vía Sass)** | Diseño profesional: grid, formularios, botones, tablas, alertas, insignias, tarjetas, pestañas, migas, avisos y utilidades, con los colores de la marca. No usa el JavaScript de Bootstrap ni jQuery: toda la interacción es Vue. |
| Fetch API (`src/services/api.js`) | Comunicación con la API REST |
| Vite 7 | Desarrollo y empaquetado por vista |
| Vitest + Vue Test Utils · Playwright + axe-core · ESLint (`eslint-plugin-vue`) | Pruebas unitarias, de navegador, de accesibilidad y análisis estático |

## Arquitectura MVC en Vue

```mermaid
flowchart LR
  U[Usuario] --> V["Vista<br/>views/*.vue · components/*.vue"]
  V -- eventos --> C["Controlador<br/>composables/use*.js · router/"]
  C -- llama --> M["Modelo<br/>services/*.service.js · lib/"]
  M -- "fetch + JWT" --> API[(API REST)]
  M -- datos --> C -- "estado reactivo" --> V
```

| Capa | Carpeta | Responsabilidad |
|---|---|---|
| **Vista** | `src/views/store`, `src/views/admin`, `src/components` | Plantillas Vue con clases de Bootstrap. Muestran datos y emiten eventos; no conocen URLs ni reglas de negocio. |
| **Controlador** | `src/composables` (`useSession`, `useCart`, `useForm`, `useListQuery`, `useAsync`, `useOptions`, `useFeedback`) y `src/router` | Estado reactivo, orquestación de formularios, paginación, carga/error/vacío y guardas de navegación. |
| **Modelo** | `src/services/*.service.js` y `src/lib` | Servicios por dominio (auth, catálogo, carrito, pedidos, productos, proveedores, compras, inventario, facturas, configuración) sobre un único cliente HTTP, más reglas puras (validación espejo del backend, FEFO/FIFO, carrito, formatos). |

La separación está **impuesta por ESLint**: `no-restricted-imports` impide que vistas, componentes, composables o el router
importen `services/api.js`; deben pasar por un servicio de dominio (ver `eslint.config.js`).

### Manejo de estado

- `useSession`: usuario, roles y token por pestaña (`sessionStorage`); al recibir 401 limpia la sesión y marca que expiró para pedir un nuevo ingreso.
- `useCart`: carrito reactivo sincronizado con `PUT /carrito`.
- `useListQuery`: filtros en la URL, paginación y recarga.
- `useAsync`: estados `loading` / `error` / `data` de cada carga.
- `useForm`: valores, errores por campo y envío.
- `useFeedback`: avisos (toasts) accesibles.

### Comunicación cliente-servidor: por qué Fetch y no Axios

Se usa la **Fetch API nativa** encapsulada en `src/services/api.js`. Ese archivo hace lo que normalmente se le pide a Axios,
sin agregar una dependencia:

- URL base configurable (`VITE_API_URL`) y cabecera `Authorization: Bearer <JWT>` en cada petición.
- **Tiempo límite** con `AbortSignal.timeout` (20 s) y cancelación con `AbortController`.
- Conversión JSON y **manejo explícito de `response.ok`**: cualquier error se convierte en `ApiError` con `status`, `fields` por campo y `requestId`.
- `Idempotency-Key` en las operaciones que crean pedidos o mueven stock.
- Mensaje genérico ante errores 5xx: no se muestran detalles internos.
- Evento global de sesión expirada ante un 401.

Tener un solo punto de salida HTTP cumple la función de los interceptores de Axios y mantiene el paquete más liviano.

### Visualización y estados

`DataState.vue` unifica los cuatro estados de toda lista o detalle:
- **carga:** marcadores `placeholder` de Bootstrap;
- **error:** mensaje, código de solicitud y botón «Reintentar»;
- **vacío:** mensaje y acción sugerida;
- **éxito:** el contenido.

Los formularios muestran el error junto al campo (`aria-invalid`, `aria-describedby`), conservan los datos al fallar y
enfocan el primer campo con error.

## Desarrollo

```bash
npm ci
cp .env.example .env   # VITE_API_URL, VITE_BASE y BACKEND_URL (proxy local)
npm run dev            # http://localhost:5173 (proxy /api → BACKEND_URL)
```

| Script | Qué hace |
|---|---|
| `npm run lint` | ESLint sobre `src` y pruebas (incluida la regla MVC) |
| `npm test` | 41 pruebas unitarias: reglas, guardas, componentes y servicios con `fetch` simulado (patrón AAA) |
| `npm run build` | Build de producción en `dist/` (+ `404.html` para rutas SPA) |
| `npm run test:e2e` | Recorridos en navegador y accesibilidad contra una **API de pruebas** (`QA_ADMIN_*`, `QA_CLIENT_*`) |

| Variable | Uso |
|---|---|
| `VITE_API_URL` | URL pública de la API (sin barra final) |
| `VITE_BASE` | `/` en Render o Netlify, `/Frontend/` en GitHub Pages |
| `BACKEND_URL` | Solo desarrollo: destino del proxy `/api` |

El frontend no guarda secretos: el JWT vive por pestaña en `sessionStorage` y el backend vuelve a validar el rol y la propiedad en cada petición.

## Seguridad en el cliente

- Guardas de `vue-router` por sesión y rol (`/admin` solo para administradores; checkout y pedidos solo para clientes). El backend repite la autorización.
- Validación espejo de la del servidor antes de enviar (campos obligatorios, formatos, longitudes y cantidades).
- Sin `v-html` (regla de ESLint): Vue escapa todo el contenido y evita XSS.
- La tienda nunca recibe costos, proveedores ni componentes internos (lo verifica una prueba E2E).

## Optimización

- Cada vista es un fragmento perezoso (`() => import(...)`): la tienda no descarga el código del panel.
- Bootstrap se compila desde Sass con solo los módulos usados (sin modal, dropdown, carousel ni offcanvas).
- Las imágenes del catálogo usan `loading="lazy"` con tamaño fijo, la paginación es en el servidor y las opciones de los selectores se guardan en caché por sesión.
- Medición antes y después: `node scripts/perf-compare.mjs <url-antes> <url-despues> 5` (ver §12 del informe).

## Guía rápida de uso

**Cliente**
1. Confirma la mayoría de edad.
2. Busca o filtra en el catálogo y agrega productos al carrito.
3. Ingresa o crea tu cuenta.
4. En el carrito, pulsa «Confirmar pedido».
5. Elige la sucursal y completa los datos de facturación.
6. Sigue o cancela el pedido en «Mis pedidos».

**Administrador**
1. Ingresa con una cuenta de rol administrador; el menú «Panel» lleva a `/admin`.
2. Desde ahí gestiona productos (simples o packs), proveedores, compras por empaque, inventario por lote, Kardex, pedidos, facturas y catálogos de configuración.

La guía completa, con capturas, está en las secciones 15 y 15.1 del [informe PDF](docs/RDA3-MICHOKS.pdf).

## Publicación

- **Render (sitio estático):**
  - build `npm ci && npm run build`, carpeta `dist`;
  - regla de reescritura `/* → /index.html`;
  - variable `VITE_API_URL`;
  - despliegue automático desde `rda3-vue-spa`.
- **GitHub Actions** (`.github/workflows/pages.yml`):
  - ejecuta lint, Vitest, build y Playwright contra un backend efímero con datos ficticios;
  - en `main`, publica en GitHub Pages.

## Entrega RDA 3

- **Informe en PDF:** [`docs/RDA3-MICHOKS.pdf`](docs/RDA3-MICHOKS.pdf).
  - Fuente: [`docs/informe/RDA3-MICHOKS.html`](docs/informe/RDA3-MICHOKS.html); se regenera con `node scripts/build-report.mjs`.
- **Capturas reales:** `docs/evidencias/`.
