# MICHOKS · Tienda web

[Abre la tienda](https://brayton230406.github.io/Frontend/) en un navegador móvil o de escritorio. GitHub Pages entrega HTML, CSS y JavaScript; el catálogo, las existencias, las cuentas y los pedidos provienen de la [API de Render](https://michoks-web.onrender.com/api/v1).

## Desarrollo

Con Node.js 22 o superior, ejecuta `npm ci` y `npm start` en esta carpeta. Abre `http://127.0.0.1:5173`. El servidor de desarrollo reenvía las peticiones a `http://127.0.0.1:5050`. Configura `BACKEND_URL` si ejecutas el [backend](https://github.com/Brayton230406/Backend) en otro puerto. El cliente publicado usa HTTPS.

## Organización MVC

- **Modelos:** `js/models/catalog.js` obtiene páginas de diez productos. `js/models/cart.js` contiene las operaciones de cantidad y total. Los módulos de `js/services` encapsulan HTTP y la sesión.
- **Vistas:** `index.html`, `cuenta.html`, `js/views` y los componentes muestran el catálogo, los detalles, formularios y pedidos. Las tarjetas comparten una plantilla. El contenido dinámico se escapa antes de insertarse como HTML.
- **Controladores:** `js/controllers/store.js` administra eventos, filtros, sincronización del carrito y checkout. `js/controllers/account.js` enlaza la vista de cuenta con autenticación y administración. `js/app.js` inicializa la aplicación.

## Flujos

Un visitante puede buscar, filtrar y consultar productos. Al intentar comprar se abre el inicio de sesión. Un cliente puede modificar el carrito persistido en PostgreSQL, registrar un pedido y revisar sus propios pedidos. Un administrador tiene acceso al esquema, los registros y las operaciones de inventario. El servidor vuelve a validar cada permiso.

Los formularios tienen etiquetas; los mensajes de operación se anuncian por regiones de estado. Los diálogos controlan el foco. El JWT se conserva por pestaña en sessionStorage. Ante 401 se descarta la sesión. Un 403 informa del permiso faltante y un error de red ofrece un mensaje de recuperación.

## Prueba de compra y publicación

Con el backend conectado a una base exclusiva de pruebas que tenga catálogo e inventario de demostración, inicia ambos servidores. Ejecuta `npx playwright install chromium` y `npm run test:browser`. La prueba usa un navegador móvil, crea una cuenta, confirma que el carrito persiste al recargar, comprueba accesibilidad con axe y registra un pedido por teclado. Usa `FRONTEND_PORT` si cambias el puerto. GitHub Actions verifica los módulos y el recorrido de compra antes de publicar en Pages.
