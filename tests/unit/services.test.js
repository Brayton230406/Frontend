// Pruebas de la capa de servicios (Modelo) con fetch simulado: patrón Arrange-Act-Assert.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { saveProduct, deleteProduct, listProducts } from '../../src/services/products.service.js';
import { createOrder } from '../../src/services/orders.service.js';
import { login } from '../../src/services/auth.service.js';
import { ApiError, setToken } from '../../src/services/api.js';

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body, headers: new Headers({ 'X-Correlation-ID': 'req-123' }) });
let fetchMock;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  setToken(null);
});
afterEach(() => vi.unstubAllGlobals());

describe('products.service', () => {
  it('crea con POST y actualiza con PUT, devolviendo solo data', async () => {
    // Arrange
    fetchMock.mockResolvedValue(reply(201, { status: 'success', data: { id_producto: '7' } }));
    // Act
    const created = await saveProduct(null, { nombre: 'Ron' });
    await saveProduct('7', { nombre: 'Ron añejo' });
    // Assert
    expect(created).toEqual({ id_producto: '7' });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/productos$/);
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/productos\/7$/);
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
  });

  it('los listados conservan meta para la paginación', async () => {
    fetchMock.mockResolvedValue(reply(200, { status: 'success', data: [], meta: { total: 0, limit: 20, offset: 0 } }));
    const result = await listProducts({ q: 'ron', limit: 20 });
    expect(result.meta.total).toBe(0);
    expect(fetchMock.mock.calls[0][0]).toContain('/admin/productos?q=ron&limit=20');
  });

  it('un 409 llega como ApiError con mensaje y código de solicitud', async () => {
    fetchMock.mockResolvedValue(reply(409, { status: 'error', error: { message: 'Tiene movimientos.', requestId: 'req-9' } }));
    const error = await deleteProduct('3').catch(e => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.message).toBe('Tiene movimientos.');
    expect(error.requestId).toBe('req-9');
  });
});

describe('orders.service y auth.service', () => {
  it('el pedido envía Idempotency-Key y el token JWT', async () => {
    setToken('jwt-de-prueba');
    fetchMock.mockResolvedValue(reply(201, { status: 'success', data: { id_pedido: '1' } }));
    await createOrder({ items: [] }, 'clave-1');
    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers['Idempotency-Key']).toBe('clave-1');
    expect(headers.Authorization).toBe('Bearer jwt-de-prueba');
  });

  it('un error 500 no expone el detalle del servidor', async () => {
    fetchMock.mockResolvedValue(reply(500, { status: 'error', error: { message: 'detalle interno' } }));
    const error = await login('ana', 'x').catch(e => e);
    expect(error.status).toBe(500);
    expect(error.message).not.toContain('detalle interno');
  });
});
