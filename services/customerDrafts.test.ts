import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fetchMock, envelopeMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  envelopeMock: vi.fn(),
}));

vi.mock('./http', () => ({
  fetchWithDiagnostics: (...args: unknown[]) => fetchMock(...args),
  parseApiEnvelope: (...args: unknown[]) => envelopeMock(...args),
}));

vi.mock('./auth', () => ({
  getAuthSession: () => ({
    token: 'customer-token',
    tenant: { id: 't1', name: 'Clee Two Deliveries', domain: 'clee2.routeit.live' },
    user: { id: 7, name: 'Maria Garcia' },
  }),
}));

import { fetchCustomerCatalogProducts } from './inventory';
import {
  OrderApiError,
  orderErrorCode,
  publishCustomerDraft,
  updateCustomerDraft,
  type CreateCustomerOrderPayload,
} from './orders';

// The customer's saved drafts and the per-branch catalog, at the request
// level: which address each call goes to, what it carries, and that a refusal
// keeps the reason code the page branches on.

const lastRequest = (): { url: string; init: RequestInit } => {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as [string, RequestInit];
  return { url, init };
};

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 });
  envelopeMock.mockReset().mockResolvedValue({ success: true, data: { order: { id: 42 }, products: [], pagination: null } });
});

describe('fetchCustomerCatalogProducts', () => {
  it('names the branch being ordered from, so stock is that branch’s', async () => {
    await fetchCustomerCatalogProducts({ location_id: 3, per_page: 100, search: 'gyoza' });

    const { url, init } = lastRequest();
    const query = new URL(url).searchParams;
    expect(init.method).toBe('GET');
    expect(new URL(url).pathname.endsWith('/customer/catalog/products')).toBe(true);
    expect(query.get('location_id')).toBe('3');
    expect(query.get('per_page')).toBe('100');
    expect(query.get('search')).toBe('gyoza');
  });

  it('leaves the branch out when there is none to name', async () => {
    await fetchCustomerCatalogProducts({ location_id: null, per_page: 20 });
    expect(new URL(lastRequest().url).searchParams.has('location_id')).toBe(false);

    await fetchCustomerCatalogProducts();
    expect(new URL(lastRequest().url).search).toBe('');
  });
});

describe('updateCustomerDraft', () => {
  const payload: CreateCustomerOrderPayload = {
    payment_method: 'cash',
    delivery_type: 'standard',
    items: [{ name: 'Gyoza', quantity: 2, price: 8.5 }],
    dropoffs: [{ address: '12 Main Street' }],
  };

  it('saves over the draft with the body a new order is created with', async () => {
    await updateCustomerDraft('#abc-0042', payload);

    const { url, init } = lastRequest();
    expect(init.method).toBe('PUT');
    // The "#" of an order number must not cut the address short.
    expect(url.endsWith('/customer/orders/%23abc-0042')).toBe(true);
    expect(JSON.parse(String(init.body))).toEqual(payload);
  });

  it('keeps the reason code when the draft has already been placed', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 422 });
    envelopeMock.mockResolvedValue({
      success: false,
      message: 'This order has already been placed, so it can no longer be edited here.',
      error_code: 'not_a_draft',
    });

    const failure = await updateCustomerDraft(42, payload).catch((err: unknown) => err);

    expect(failure).toBeInstanceOf(OrderApiError);
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe('This order has already been placed, so it can no longer be edited here.');
    expect(orderErrorCode(failure)).toBe('not_a_draft');
  });
});

describe('publishCustomerDraft', () => {
  it('keeps the reason code when a draft with no address is refused', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 422 });
    envelopeMock.mockResolvedValue({
      success: false,
      message: "This draft has no delivery address, so it can't be placed.",
      error_code: 'draft_incomplete',
    });

    const failure = await publishCustomerDraft(42).catch((err: unknown) => err);

    expect(lastRequest().init.method).toBe('POST');
    expect(lastRequest().url.endsWith('/customer/orders/42/publish')).toBe(true);
    expect(orderErrorCode(failure)).toBe('draft_incomplete');
  });

  it('has no code to give for a failure that carries none', () => {
    expect(orderErrorCode(new Error('Network error'))).toBeUndefined();
    expect(orderErrorCode(new OrderApiError('Request failed'))).toBeUndefined();
  });
});
