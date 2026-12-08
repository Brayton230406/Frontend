# MICHOKS · Frontend (Vue 3)

> **RDA 3:** resumen en español de lo que se hizo y se corrigió, con todos los enlaces (tienda, panel, informe PDF y capturas) → [CAMBIOS-RDA3.md](CAMBIOS-RDA3.md)


SPA de la licorería MICHOKS: tienda para clientes y panel administrativo por tareas. Consume la [API REST de Render](https://michoks-web.onrender.com/api/v1) ([backend](https://github.com/Brayton230406/Backend)).

## Stack

Vue 3 (Composition API) · Vue Router 4 con rutas perezosas y guardas por sesión/rol · composables (`useSession`, `useCart`, `useForm`, `useListQuery`, `useOptions`, `useAsync`) · Vite 7 · Vitest + Vue Test Utils · Playwright + axe-core · ESLint (`eslint-plugin-vue`).

## Desarrollo

```bash
npm ci
cp .env.example .env   # opcional: BACKEND_URL del backend local
npm run dev            # http://localhost:5173 (proxy /api → BACKEND_URL)
```

| Script | Qué hace |
| --- | --- |
| `npm run lint` | ESLint sobre `src` y pruebas |
| `npm test` | Pruebas unitarias (reglas, guardas, componentes) |
| `npm run build` | Build de producción en `dist/` (+ `404.html` para rutas SPA) |
| `npm run test:e2e` | Recorridos en navegador contra una **API de pruebas** (requiere `QA_ADMIN_*`, `QA_CLIENT_*`) |

Variables: `VITE_API_URL` (API pública), `VITE_BASE` (`/` en Render/Netlify, `/Frontend/` en GitHub Pages). No hay secretos en el frontend: el JWT se guarda por pestaña en `sessionStorage` y el backend revalida rol y propiedad en cada petición.

## Organización

- `src/views/store`: catálogo, producto, carrito, checkout idempotente, ingreso/registro, mis pedidos.
- `src/views/admin`: Resumen, Productos, Proveedores, Compras, Inventario (lotes, ajustes, armado), Kardex, Pedidos, Facturas y Configuración (catálogos secundarios, políticas, motivos, empaques, usuarios, sesiones).
- `src/components`: campos con errores accesibles, buscador combobox, estados de carga/vacío/error, diálogos, formularios de ajuste, armado y transición.
- `src/lib`: reglas puras probadas (validación espejo del backend, orden FEFO/FIFO, carrito, formatos, estados).

## Publicación

GitHub Actions ejecuta lint, Vitest, build y Playwright contra un backend efímero con datos ficticios; en `main` publica en GitHub Pages. Para Render (sitio estático): build `npm ci && npm run build`, carpeta `dist`, regla de reescritura `/* → /index.html`, variable `VITE_API_URL`.

Sitio estático en Render: https://michoks-frontend.onrender.com (despliegue automático desde `rda3-vue-spa`).

## Entrega RDA 3

- Informe en PDF: [`docs/RDA3-MICHOKS.pdf`](docs/RDA3-MICHOKS.pdf). Su fuente es [`docs/informe/RDA3-MICHOKS.html`](docs/informe/RDA3-MICHOKS.html) y se regenera con `node scripts/build-report.mjs`. Incluye la matriz de auditoría, visibilidad, HCI, OWASP, pruebas, rendimiento, guía del administrador, guion de defensa y matriz de las clases 12–16.
- Capturas reales: `docs/evidencias/`.
- Rendimiento antes/después: `node scripts/perf-compare.mjs <url-antes> <url-despues> 5` (solo lectura; escribe en `test-results/perf-compare.json`). `npm run preview` usa el mismo proxy `/api` que `npm run dev`.
