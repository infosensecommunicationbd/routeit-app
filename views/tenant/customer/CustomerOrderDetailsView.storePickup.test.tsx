import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CustomerOrderDetailsView from './CustomerOrderDetailsView';
import {
  fetchCustomerOrderMapData,
  fetchMyCustomerOrder,
  type CustomerOrderDetail,
} from '../../../services/orders';

vi.mock('../../../services/orders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/orders')>()),
  fetchMyCustomerOrder: vi.fn(),
  fetchCustomerOrderMapData: vi.fn(),
}));
vi.mock('../../../services/merchantBrand', async (importOriginal) => {
  const brand = { name: 'Clee Two Deliveries', tagline: null, logoUrl: null, currency: 'USD', address: null, phone: null, email: null };
  return {
    ...(await importOriginal<typeof import('../../../services/merchantBrand')>()),
    useMerchantBrand: () => brand,
    getCachedMerchantBrand: () => brand,
  };
});
// Maps are third-party canvases; nothing under test is drawn on them.
vi.mock('../../../components/common/DeliveryMap', () => ({ default: () => null }));
vi.mock('../../dashboard/orders/dialogs/orderDetail/components/DeliveryRouteMap', () => ({ DeliveryRouteMap: () => null }));

/** A delivered, scheduled order with no delivery fee and a handover photo. */
const detail = (overrides: Partial<CustomerOrderDetail> = {}) => ({
  id: 42,
  order_number: '#abc-0042',
  status: 'delivered',
  total: 20,
  delivery_fee: 0,
  subtotal: 20,
  payment_method: 'cash',
  delivery_type: 'standard',
  fulfillment_type: 'takeaway',
  priority: 'normal',
  items: [{ name: 'Gyoza', quantity: 2, price: 10 }],
  driver: null,
  pickup_address: '1 Market Square, Springfield',
  dropoff_address: '12 Main Street, Springfield',
  stops: [],
  notes: null,
  special_instructions: null,
  tags: [],
  delivery_options: [],
  scheduled_at: '2026-11-29T15:00:00.000Z',
  delivery_time: null,
  tracking_token: null,
  pod_photo_url: 'https://cdn.example.com/pod/42.jpg',
  delivered_at: '2026-11-29T15:20:00.000Z',
  pod_completed_at: '2026-11-29T15:20:00.000Z',
  fee_components: { subtotal_cents: 2000, delivery_fee_cents: 0, discount_cents: 0, tip_cents: 0, total_cents: 2000 },
  has_reviewed: true,
  created_at: '2026-11-29T09:00:00.000Z',
  updated_at: '2026-11-29T15:20:00.000Z',
  ...overrides,
}) as unknown as CustomerOrderDetail;

const renderDetails = () =>
  render(
    <MemoryRouter initialEntries={['/customer/dashboard/orders/%23abc-0042']}>
      <Routes>
        <Route path="/customer/dashboard/orders/:orderNumber" element={<CustomerOrderDetailsView />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.mocked(fetchCustomerOrderMapData).mockReset().mockRejectedValue(new Error('no map data'));
  vi.mocked(fetchMyCustomerOrder).mockReset();
});

describe('CustomerOrderDetailsView — a delivery', () => {
  it('reads as it always has: delivery type, scheduled for, the delivery fee row and proof of delivery', async () => {
    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({ order: detail() });
    renderDetails();

    expect(await screen.findByText('Delivery type')).toBeTruthy();
    expect(screen.getByText('Scheduled for')).toBeTruthy();
    expect(screen.queryByText('Pickup time')).toBeNull();
    // A zero delivery fee is still a row on a delivery's receipt.
    expect(screen.getByText(/^Delivery fee \(/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Proof of delivery' })).toBeTruthy();
  });
});

describe('CustomerOrderDetailsView — a store pickup', () => {
  const pickup = (overrides: Partial<CustomerOrderDetail> = {}) =>
    detail({ fulfillment_type: 'store_pickup', dropoff_address: null, ...overrides });

  it('has no delivery type tile, and shows its time as the pickup time', async () => {
    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({ order: pickup() });
    renderDetails();

    expect(await screen.findByText('Pickup time')).toBeTruthy();
    expect(screen.queryByText('Delivery type')).toBeNull();
    expect(screen.queryByText('Scheduled for')).toBeNull();
    // The rest of the grid is still there.
    expect(screen.getByText('Created')).toBeTruthy();
    expect(screen.getByText('Payment')).toBeTruthy();
  });

  it('leaves a zero delivery fee off the receipt, and keeps one that was charged', async () => {
    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({ order: pickup() });
    const first = renderDetails();
    await screen.findByText('Pickup time');
    expect(screen.queryByText(/^Delivery fee/)).toBeNull();
    expect(screen.getByText('Subtotal')).toBeTruthy();
    first.unmount();

    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({
      order: pickup({
        total: 23,
        delivery_fee: 3,
        fee_components: { subtotal_cents: 2000, delivery_fee_cents: 300, discount_cents: 0, tip_cents: 0, total_cents: 2300 },
      }),
    });
    renderDetails();
    expect(await screen.findByText(/^Delivery fee/)).toBeTruthy();
  });

  it('titles the handover photo "Proof of collection"', async () => {
    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({ order: pickup() });
    renderDetails();

    expect(await screen.findByRole('heading', { name: 'Proof of collection' })).toBeTruthy();
    expect(screen.queryByText('Proof of delivery')).toBeNull();
  });

  it('has no proof section at all when there is no photo', async () => {
    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({ order: pickup({ pod_photo_url: null }) });
    renderDetails();

    await screen.findByText('Pickup time');
    expect(screen.queryByText('Proof of collection')).toBeNull();
    expect(screen.queryByText('Proof of delivery')).toBeNull();
  });
});
