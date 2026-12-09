# MICHOKS · RDA 3 — Qué se hizo y qué se corrigió (frontend)

## Enlaces

| Qué | Enlace |
| --- | --- |
| Tienda publicada (Render) | https://michoks-frontend.onrender.com |
| Tienda publicada (GitHub Pages) | https://brayton230406.github.io/Frontend/ |
| Panel administrativo | https://michoks-frontend.onrender.com/admin (requiere cuenta de administración) |
| API (backend en Render) | https://michoks-web.onrender.com/api/v1/salud |
| Código del backend y sus cambios | https://github.com/Brayton230406/Backend/blob/main/CAMBIOS-RDA3.md |
| Informe completo (PDF) | [docs/RDA3-MICHOKS.pdf](docs/RDA3-MICHOKS.pdf) |
| Capturas del flujo desde cero | [docs/evidencias/flujo/](docs/evidencias/flujo/) |
| Capturas generales y de producción | [docs/evidencias/](docs/evidencias/) |

## Qué se hizo en el RDA 3

- **SPA en Vue 3** con rutas perezosas, guardas por sesión y rol (cliente / administrador) y retorno a la ruta pedida después de ingresar.
- **Tienda del cliente:** catálogo con precio y disponibilidad (sin costos, proveedores ni componentes), ficha de producto, carrito, checkout idempotente (doble clic = un solo pedido) y «Mis pedidos».
- **Panel por tareas:** Resumen, Productos (con diagnóstico de publicación), Proveedores, Compras por empaque, Inventario por lote (FEFO/FIFO, ajustes, armado de cajas), Kardex filtrable con correcciones, Pedidos con transiciones permitidas, Facturas y Configuración.
- **Formularios** con errores junto a cada campo, datos conservados al fallar y selectores que se actualizan al crear un registro.
- **Pruebas:** Vitest (36), Playwright de escritorio y móvil con axe (WCAG A/AA) y el flujo completo desde una base vacía (11 pasos).

## El ejemplo del docente: Zhumir por jabas y six packs (prueba desde cero)

Se partió de una base **sin ningún registro** y todo se hizo por la interfaz:

1. Catálogos base: unidad, Bodega central, ubicación PERCHA-A1, condición de pago, categoría Aguardientes con salida **FIFO**, marca Zhumir y presentaciones.
2. Proveedor de prueba «Dilcorp» con su contacto.
3. Tres sabores (Coco, Pink, Maracuyá 700 ml) que heredan FIFO.
4. Caja surtida x12 (4 + 4 + 4) que se arma al vender y Caja para regalar con stock propio.
5. Compra por **jabas de 12** y **six packs**: el sistema guarda botellas (24, 12, 6 + 6) a **$5,50 c/u** (66/12 y 33/6). El doble clic no duplica la compra.
6. La caja surtida muestra 3 disponibles = el sabor que menos alcanza (12/4).
7. Armado de 1 caja para regalar: lote ARM-1 con costo **$66,00** (12 botellas × $5,50).
8. Un cliente nuevo compra 1 caja + media jaba de Coco (6 botellas): **$152,40**.
9. Reservas por lote: Maracuyá toma 2 botellas del lote viejo y 2 del nuevo (FIFO entre lotes).
10. Despacho: stock final Coco 10, Pink 4, Maracuyá 4; Kardex con 13 movimientos, saldo por lote y costo.

Prueba automatizada: [tests/e2e/flujo-desde-cero.spec.js](tests/e2e/flujo-desde-cero.spec.js). Resultado: **11/11**.

## Errores encontrados en esa prueba y corregidos

| Problema | Corrección |
| --- | --- |
| La marca pedía el país como texto; «Ecuador» daba un error genérico (la base guarda el código de 2 letras) | Lista de países que guarda el código (EC) y error junto al campo |
| El Kardex no mostraba el costo (solo como texto en la observación) | Columna **«Costo unitario · total»**: entradas al costo de compra y salidas al costo del lote |
| La caja armada no tenía costo | El lote armado vale lo que costaron sus componentes ÷ cajas |
| Con la base vacía, Productos no orientaba | Mensaje con el orden sugerido (Configuración → Proveedor → Producto) y enlaces |
| No se veía dónde agregar contactos del proveedor | Aviso: «Después de guardarlo podrás agregar sus contactos con Editar» |
| Al abrir directamente una dirección interna (p. ej. `/admin/kardex`) el servidor respondía 404 | Regla de reescritura en Render `/*` → `/index.html`; ahora responde 200 |

Otras correcciones de esta etapa: el panel de Resumen bajó de **3,2 s a 0,17 s** en producción y la tabla de lotes ahora dice «por caducidad más próxima» (FEFO) o «por fecha de ingreso» (FIFO) según corresponda.

## Verificación en producción

`node scripts/verify-published.mjs` (solo lectura, no crea pedidos ni ajustes): **15/15** correctas — salud de la API, CORS, ningún dato sensible en la API pública, rutas de administración protegidas (401), catálogo en menos de 3 s y rutas profundas con HTTP 200.

## Cómo repetir la prueba desde cero

Requiere una base de **pruebas** vacía y cuentas de prueba en variables de entorno (nunca contra producción):

```bash
FLOW_BASE_URL=http://localhost:5174 FLOW_API_URL=http://127.0.0.1:5051/api/v1 \
FLOW_ADMIN_USER=… FLOW_ADMIN_PASSWORD=… FLOW_CLIENT_USER=… FLOW_CLIENT_EMAIL=… FLOW_CLIENT_PASSWORD=… \
npx playwright test flujo-desde-cero --project=escritorio
```

## Ajustes finales a la rúbrica (9 de diciembre de 2026)

- **Diseño con Bootstrap 5.3**, usado solo como CSS (sin su JavaScript ni jQuery). Toda la interacción sigue siendo **Vue 3**, que es el framework asignado.
- **Patrón MVC en el frontend.** Los servicios por dominio en `src/services` son el Modelo. ESLint impide que las vistas llamen a la API directamente.
- **README completo** con el MVC, la justificación de Fetch frente a Axios y una guía rápida.
- **Informe ampliado:**
  - depuración con DevTools: capturas en `docs/evidencias/depuracion` y un caso resuelto;
  - refactorización antes y después;
  - guía del cliente;
  - uso de IA;
  - matriz por clases 12–16.
- **Resultados de las pruebas:** lint 0 errores · Vitest 41/41 · build OK · Playwright 10/10 con axe.

## Pendiente

- Completar proveedor y costo de los productos importados (hoy figuran «Sin proveedor»).
- Evaluación HCI con personas reales y revisión del proyecto de otro grupo (falta el enlace).
- La base gratuita de Render vence el 16/12/2026.
