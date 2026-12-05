import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PublicTrackView from './PublicTrackView';
import {
  fetchPublicDriverPosition,
  fetchPublicReceipt,
  fetchPublicTracking,
  type PublicTrackingPayload,
} from '../../services/publicTracking';

vi.mock('../../services/publicTracking', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/publicTracking')>()),
  fetchPublicTracking: vi.fn(),
  fetchPublicReceipt: vi.fn(),
  fetchPublicDriverPosition: vi.fn(),
}));
// The map is a third-party canvas; nothing under test is drawn on it.
vi.mock('../../components/common/DeliveryMap', () => ({ default: () => null }));

/** A delivered order with a driver and a handover photo. */
const payload = (order: Partial<PublicTrackingPayload['order']> = {}): PublicTrackingPayload => ({
  order: {
    id: 42,
    order_number: '#abc-0042',
    status: 'delivered',
    delivery_type: 'same_day',
    payment_method: 'cash',
    total: 20,
    tip_cents: 0,
    items: [{ name: 'Gyoza', quantity: 2, price: 10 }],
    customer: { name: 'Maria Garcia', phone: null, address: '12 Main Street, Springfield' },
    delivery_instructions: null,
    notes: null,
    is_multi_stop: false,
    stops: [],
    pickup_latitude: null,
    pickup_longitude: null,
    dropoff_latitude: null,
    dropoff_longitude: null,
    otp_required: false,
    pod_photo_url: '/storage/pod/42.jpg',
    pod_completed_at: '2026-11-29T10:30:00.000Z',
    assigned_at: '2026-11-29T09:10:00.000Z',
    picked_up_at: '2026-11-29T09:40:00.000Z',
    in_transit_at: '2026-11-29T09:45:00.000Z',
    delivered_at: '2026-11-29T10:30:00.000Z',
    delivery_time: null,
    created_at: '2026-11-29T09:00:00.000Z',
    ...order,
  },
  merchant: { name: 'Clee Two Deliveries', tagline: null, contact_phone: null, default_language: 'en', currency: 'USD', timezone: 'America/New_York' },
  driver: {
    id: 5,
    name: 'Marcus Thorne',
    rating: 4.8,
    vehicle_type: 'car',
    vehicle_plate: 'ABC-123',
    avatar_url: null,
    current_latitude: null,
    current_longitude: null,
    current_heading: null,
    current_speed_mps: null,
    last_location_at: null,
  },
  refund: null,
  reviews: { driver_submitted: false, merchant_submitted: false, driver_rating: null, merchant_rating: null },
  privacy_notice_url: '/privacy',
} as PublicTrackingPayload);

const renderTracking = () =>
  render(
    <MemoryRouter initialEntries={['/track/token-123']}>
      <Routes>
        <Route path="/track/:token" element={<PublicTrackView />} />
      </Routes>
    </MemoryRouter>,
  );

/** The value shown beside a "Shipment details" label, or null when the row is absent. */
const detail = (label: string): string | null => {
  const term = screen.queryAllByText(label).find((node) => node.tagName === 'DT');
  return term ? term.nextElementSibling?.textContent ?? '' : null;
};

beforeEach(() => {
  vi.mocked(fetchPublicReceipt).mockReset().mockRejectedValue(new Error('no receipt'));
  vi.mocked(fetchPublicDriverPosition).mockReset().mockRejectedValue(new Error('no position'));
  vi.mocked(fetchPublicTracking).mockReset();
});

describe('PublicTrackView — a delivery', () => {
  it('reads as it always has: a carrier, the delivery service, a ship date, proof of delivery and a driver to rate', async () => {
    vi.mocked(fetchPublicTracking).mockResolvedValue(payload());
    renderTracking();

    expect(await screen.findByText('Shipment details')).toBeTruthy();
    expect(detail('Carrier')).toBe('Clee Two Deliveries');
    expect(detail('Service')).toBe('same day');
    expect(detail('Shipped on')).not.toBeNull();
    expect(detail('Ordered on')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Proof of delivery' })).toBeTruthy();
    expect(screen.getByAltText('Proof of delivery')).toBeTruthy();
    expect(screen.getByText('Rate Marcus Thorne')).toBeTruthy();
    expect(screen.getByText('Rate Clee Two Deliveries')).toBeTruthy();
  });
});

describe('PublicTrackView — a store pickup', () => {
  it('names no carrier, shows the pickup as its service, and says when it was ordered', async () => {
    vi.mocked(fetchPublicTracking).mockResolvedValue(payload({ fulfillment_type: 'store_pickup' }));
    renderTracking();

    expect(await screen.findByText('Shipment details')).toBeTruthy();
    expect(detail('Carrier')).toBeNull();
    expect(detail('Service')).toBe('Store pickup');
    expect(detail('Ordered on')).not.toBeNull();
    expect(detail('Shipped on')).toBeNull();
  });

  it('heads the handover photo "Proof of collection"', async () => {
    vi.mocked(fetchPublicTracking).mockResolvedValue(payload({ is_store_pickup: true }));
    renderTracking();

    expect(await screen.findByRole('heading', { name: 'Proof of collection' })).toBeTruthy();
    expect(screen.getByAltText('Proof of collection')).toBeTruthy();
    expect(screen.queryByText('Proof of delivery')).toBeNull();
  });

  it('never asks for a driver rating, even when the order names a driver', async () => {
    vi.mocked(fetchPublicTracking).mockResolvedValue(payload({ fulfillment_type: 'store_pickup' }));
    renderTracking();

    // The merchant can still be rated.
    expect(await screen.findByText('Rate Clee Two Deliveries')).toBeTruthy();
    expect(screen.queryByText('Rate Marcus Thorne')).toBeNull();
    expect(screen.queryByText('Submit driver rating')).toBeNull();
  });
});
