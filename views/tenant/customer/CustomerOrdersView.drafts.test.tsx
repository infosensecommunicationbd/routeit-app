import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CustomerOrdersView from './CustomerOrdersView';
import { MapModalProvider } from '../../../components/common/MapModalProvider';
import {
  fetchMyCustomerOrder,
  fetchMyCustomerOrders,
  fetchPickupBranches,
  publishCustomerDraft,
  updateCustomerDraft,
  type CustomerOrder,
} from '../../../services/orders';
import { fetchAddresses } from '../../../services/addresses';
import { fetchPaymentMethods } from '../../../services/wallet';
import { fetchCustomerCatalogCategories, fetchCustomerCatalogProducts } from '../../../services/inventory';
import { fetchCustomerDeliveryRates, quoteDeliveryFeeForCustomer } from '../../../services/settings';

/* The Orders page with the real wizard mounted behind it; every request
   either of them makes is answered here. */
vi.mock('../../../services/orders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/orders')>()),
  fetchMyCustomerOrders: vi.fn(),
  fetchMyCustomerOrder: vi.fn(),
  fetchPickupBranches: vi.fn(),
  publishCustomerDraft: vi.fn(),
  updateCustomerDraft: vi.fn(),
}));
vi.mock('../../../services/addresses', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/addresses')>()),
  fetchAddresses: vi.fn(),
}));
vi.mock('../../../services/wallet', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/wallet')>()),
  fetchPaymentMethods: vi.fn(),
}));
vi.mock('../../../services/inventory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/inventory')>()),
  fetchCustomerCatalogProducts: vi.fn(),
  fetchCustomerCatalogCategories: vi.fn(),
}));
vi.mock('../../../services/settings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/settings')>()),
  fetchCustomerDeliveryRates: vi.fn(),
  quoteDeliveryFeeForCustomer: vi.fn(),
}));
vi.mock('../../../services/merchantBrand', async (importOriginal) => {
  const brand = { name: 'Clee Two Deliveries', tagline: null, logoUrl: null, currency: 'USD', address: null, phone: null, email: null };
  return {
    ...(await importOriginal<typeof import('../../../services/merchantBrand')>()),
    useMerchantBrand: () => brand,
    getCachedMerchantBrand: () => brand,
  };
});
vi.mock('../../../components/common/MapShell', () => ({ default: () => null }));
vi.mock('../../../utils/useRoute', () => ({
  useRoute: () => ({
    geometry: [], legs: [], distanceKm: 0, durationMin: 0, etaWithTrafficMin: 0,
    snapped: false, walkingSegments: [], loading: false,
  }),
}));

// jsdom has no layout, so it has no ResizeObserver; the table only uses it to
// track its own width.
vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

const draftRow = (overrides: Partial<CustomerOrder> = {}) => ({
  id: 42,
  order_number: '#abc-0042',
  status: 'draft',
  total: 17,
  delivery_fee: 0,
  subtotal: 17,
  payment_method: 'cash',
  delivery_type: 'standard',
  fulfillment_type: 'takeaway',
  priority: 'normal',
  items: [{ name: 'Gyoza · 6 pieces', quantity: 2, price: 8.5 }],
  driver: null,
  pickup_address: '1 Market Square, Springfield',
  dropoff_address: '12 Main Street, Springfield',
  stops: [{ address: '12 Main Street, Springfield', lat: 39.78, lng: -89.65 }],
  order_origin: 'customer:package',
  scheduled_at: null,
  delivery_time: null,
  tracking_token: null,
  created_at: '2026-11-29T09:00:00.000Z',
  updated_at: '2026-11-29T09:00:00.000Z',
  draft: {
    items: [{ name: 'Gyoza · 6 pieces', quantity: 2, price: 8.5, product_id: 4, product_variant_id: 41, sku: 'GYO-6' }],
    pickup_location_id: 1,
    payment_method_id: null,
    service_type: 'package',
    description: null,
    has_delivery_address: true,
  },
  ...overrides,
}) as unknown as CustomerOrder;

/** The same draft, saved before its address was entered. */
const addresslessRow = () => draftRow({
  id: 43,
  order_number: '#abc-0043',
  dropoff_address: 'Pending address',
  stops: [{ address: 'Pending address' }],
  draft: { ...draftRow().draft!, has_delivery_address: false },
});

const renderPage = () =>
  render(
    // Saved drafts are listed under their own filter only.
    <MemoryRouter initialEntries={['/customer/dashboard/orders?filter=drafts']}>
      <MapModalProvider>
        <Routes>
          <Route path="/customer/dashboard/orders" element={<CustomerOrdersView />} />
        </Routes>
      </MapModalProvider>
    </MemoryRouter>,
  );

/** The table row for an order, found by its number. */
const rowOf = async (orderNumber: string): Promise<HTMLElement> => {
  const cell = await screen.findByText(orderNumber);
  const row = cell.closest('tr');
  if (!row) throw new Error(`No table row for ${orderNumber}`);
  return row;
};

beforeEach(() => {
  const rows = [draftRow(), addresslessRow()];
  vi.mocked(fetchMyCustomerOrders).mockReset().mockResolvedValue({ orders: rows, pagination: { current_page: 1, last_page: 1, per_page: 100, total: 2 }, trashed_count: 0 });
  vi.mocked(fetchMyCustomerOrder).mockReset().mockImplementation(async (ref) => ({
    order: (rows.find((row) => row.id === ref) ?? rows[0]) as never,
  }));
  vi.mocked(fetchPickupBranches).mockReset().mockResolvedValue([
    { id: 1, name: 'Downtown', address: '1 Market Square, Springfield', latitude: 39.8, longitude: -89.6, distance_km: null },
  ]);
  vi.mocked(publishCustomerDraft).mockReset().mockResolvedValue({ order: draftRow({ status: 'pending' }) });
  vi.mocked(updateCustomerDraft).mockReset().mockResolvedValue({ order: draftRow() as never });
  vi.mocked(fetchAddresses).mockReset().mockResolvedValue({ addresses: [] } as never);
  vi.mocked(fetchPaymentMethods).mockReset().mockResolvedValue([]);
  vi.mocked(fetchCustomerCatalogProducts).mockReset().mockResolvedValue({ products: [], pagination: { current_page: 1, last_page: 1, per_page: 20, total: 0 } });
  vi.mocked(fetchCustomerCatalogCategories).mockReset().mockResolvedValue({ categories: [] });
  vi.mocked(fetchCustomerDeliveryRates).mockReset().mockRejectedValue(new Error('offline'));
  vi.mocked(quoteDeliveryFeeForCustomer).mockReset().mockRejectedValue(new Error('offline'));
});

describe('CustomerOrdersView — a draft in the table', () => {
  it('offers Continue editing, Place order and Archive, and no View', async () => {
    renderPage();
    const row = within(await rowOf('#abc-0042'));

    expect(row.getByRole('button', { name: 'Continue editing' })).toBeTruthy();
    expect(row.getByRole('button', { name: 'Place order' })).toBeTruthy();
    expect(row.getByRole('button', { name: 'Archive' })).toBeTruthy();
    expect(row.queryByRole('button', { name: 'View' })).toBeNull();
  });

  it('opens the wizard on the draft for Continue editing', async () => {
    renderPage();
    fireEvent.click(within(await rowOf('#abc-0042')).getByRole('button', { name: 'Continue editing' }));

    expect(await screen.findByText('Edit draft')).toBeTruthy();
    expect(await screen.findByText('Order items')).toBeTruthy();
    expect(fetchMyCustomerOrder).toHaveBeenCalledWith(42);
  });

  it('asks before placing a draft that has its address, then publishes it', async () => {
    renderPage();
    fireEvent.click(within(await rowOf('#abc-0042')).getByRole('button', { name: 'Place order' }));

    expect(await screen.findByText('Place this order?')).toBeTruthy();
    expect(publishCustomerDraft).not.toHaveBeenCalled();

    const dialog = screen.getByText('Place this order?').closest('[role="dialog"]') ?? document.body;
    fireEvent.click(within(dialog as HTMLElement).getAllByRole('button', { name: 'Place order' }).pop()!);

    await waitFor(() => expect(publishCustomerDraft).toHaveBeenCalledWith(42));
    expect(screen.queryByText('Edit draft')).toBeNull();
  });

  it('does not publish a draft with no address: it opens it on the delivery step and says why', async () => {
    renderPage();
    fireEvent.click(within(await rowOf('#abc-0043')).getByRole('button', { name: 'Place order' }));

    expect(await screen.findByText('Add the delivery address to place this order.')).toBeTruthy();
    expect(screen.getByText('Edit draft')).toBeTruthy();
    expect(screen.getByText('Pickup & destination')).toBeTruthy();
    expect(fetchMyCustomerOrder).toHaveBeenCalledWith(43);
    // No confirmation was shown, and nothing was sent to place it.
    expect(screen.queryByText('Place this order?')).toBeNull();
    expect(publishCustomerDraft).not.toHaveBeenCalled();
  });

  it('saves an edited draft over itself, never as a new order', async () => {
    renderPage();
    fireEvent.click(within(await rowOf('#abc-0042')).getByRole('button', { name: 'Continue editing' }));
    await screen.findByText('Order items');

    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    await waitFor(() => expect(updateCustomerDraft).toHaveBeenCalledTimes(1));
    expect(vi.mocked(updateCustomerDraft).mock.calls[0][0]).toBe(42);
    expect(vi.mocked(updateCustomerDraft).mock.calls[0][1]).toMatchObject({
      order_origin: 'customer:package',
      items: [{ name: 'Gyoza · 6 pieces', quantity: 2, product_variant_id: 41 }],
      dropoffs: [{ address: '12 Main Street, Springfield' }],
    });
    expect(await screen.findByText('Draft saved.')).toBeTruthy();
    // The wizard has closed.
    await waitFor(() => expect(screen.queryByText('Edit draft')).toBeNull());
  });
});
