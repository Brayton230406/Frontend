// Rutas perezosas (cada vista es un chunk) con guardas por sesión y rol. El backend repite la autorización.
import { createRouter, createWebHistory } from 'vue-router';
import { loadSession } from '../composables/useSession.js';

const store = () => import('../views/store/StoreLayout.vue');
const admin = () => import('../views/admin/AdminLayout.vue');

export const routes = [
  {
    path: '/', component: store, children: [
      { path: '', name: 'catalogo', component: () => import('../views/store/CatalogView.vue'), meta: { title: 'Catálogo' } },
      { path: 'producto/:id', name: 'producto', component: () => import('../views/store/ProductView.vue'), meta: { title: 'Producto' } },
      { path: 'carrito', name: 'carrito', component: () => import('../views/store/CartView.vue'), meta: { title: 'Mi carrito' } },
      { path: 'checkout', name: 'checkout', component: () => import('../views/store/CheckoutView.vue'), meta: { title: 'Confirmar pedido', requiresAuth: true, role: 'cliente' } },
      { path: 'ingresar', name: 'ingresar', component: () => import('../views/store/LoginView.vue'), meta: { title: 'Ingresar', guestOnly: true } },
      { path: 'registro', name: 'registro', component: () => import('../views/store/RegisterView.vue'), meta: { title: 'Crear cuenta', guestOnly: true } },
      { path: 'cuenta', name: 'cuenta', component: () => import('../views/store/AccountView.vue'), meta: { title: 'Mis pedidos', requiresAuth: true, role: 'cliente' } },
      { path: 'cuenta/pedidos/:id/factura', name: 'mi-factura', component: () => import('../views/store/InvoiceView.vue'), meta: { title: 'Factura', requiresAuth: true, role: 'cliente' } },
      { path: 'cuenta/pedidos/:id', name: 'mi-pedido', component: () => import('../views/store/OrderView.vue'), meta: { title: 'Pedido', requiresAuth: true, role: 'cliente' } },
      { path: 'sin-permiso', name: 'sin-permiso', component: () => import('../views/ForbiddenView.vue'), meta: { title: 'Sin permiso' } },
    ],
  },
  {
    path: '/admin', component: admin, meta: { requiresAuth: true, role: 'administrador' }, children: [
      { path: '', name: 'admin', component: () => import('../views/admin/DashboardView.vue'), meta: { title: 'Resumen' } },
      { path: 'productos', name: 'admin-productos', component: () => import('../views/admin/ProductsView.vue'), meta: { title: 'Productos' } },
      { path: 'productos/nuevo', name: 'admin-producto-nuevo', component: () => import('../views/admin/ProductFormView.vue'), meta: { title: 'Nuevo producto' } },
      { path: 'productos/:id', name: 'admin-producto', component: () => import('../views/admin/ProductFormView.vue'), meta: { title: 'Editar producto' } },
      { path: 'proveedores', name: 'admin-proveedores', component: () => import('../views/admin/SuppliersView.vue'), meta: { title: 'Proveedores' } },
      { path: 'inventario', name: 'admin-inventario', component: () => import('../views/admin/InventoryView.vue'), meta: { title: 'Inventario' } },
      { path: 'compras', name: 'admin-compras', component: () => import('../views/admin/PurchasesView.vue'), meta: { title: 'Compras' } },
      { path: 'kardex', name: 'admin-kardex', component: () => import('../views/admin/KardexView.vue'), meta: { title: 'Kardex' } },
      { path: 'pedidos', name: 'admin-pedidos', component: () => import('../views/admin/OrdersView.vue'), meta: { title: 'Pedidos' } },
      { path: 'pedidos/:id', name: 'admin-pedido', component: () => import('../views/admin/OrderDetailView.vue'), meta: { title: 'Pedido' } },
      { path: 'facturas/:id', name: 'admin-factura', component: () => import('../views/admin/InvoiceView.vue'), meta: { title: 'Factura' } },
      { path: 'facturas', name: 'admin-facturas', component: () => import('../views/admin/InvoicesView.vue'), meta: { title: 'Facturas' } },
      { path: 'configuracion', name: 'admin-config', component: () => import('../views/admin/ConfigView.vue'), meta: { title: 'Configuración' } },
      { path: 'configuracion/:tabla', name: 'admin-config-tabla', component: () => import('../views/admin/ConfigTableView.vue'), meta: { title: 'Configuración' } },
    ],
  },
  { path: '/:pathMatch(.*)*', name: 'no-encontrado', component: () => import('../views/NotFoundView.vue'), meta: { title: 'Página no encontrada' } },
];

/** Decide la navegación según la sesión. Exportada para probarla sin navegador. */
export function guard(to, user) {
  const needs = to.matched.find(r => r.meta.requiresAuth);
  const role = [...to.matched].reverse().find(r => r.meta.role)?.meta.role;
  if (to.meta.guestOnly && user) return user.roles?.includes('administrador') ? { name: 'admin' } : { name: 'catalogo' };
  if (needs && !user) return { name: 'ingresar', query: { volver: to.fullPath } };
  if (role && !user?.roles?.includes(role)) return { name: 'sin-permiso', query: { requiere: role } };
  return true;
}

export function createAppRouter(history = createWebHistory(import.meta.env.BASE_URL)) {
  const router = createRouter({
    history, routes,
    scrollBehavior: (to, _from, saved) => saved || (to.hash ? { el: to.hash } : { top: 0 }),
  });
  router.beforeEach(async to => guard(to, await loadSession()));
  router.afterEach(to => {
    document.title = `${to.meta.title || 'MICHOKS'} · MICHOKS`;
  });
  return router;
}
