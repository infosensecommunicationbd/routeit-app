import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CustomerCreateOrderModal from './CustomerCreateOrderModal';
import { MapModalProvider } from '../../../../components/common/MapModalProvider';
import {
  OrderApiError,
  fetchMyCustomerOrder,
  fetchPickupBranches,
  type CustomerOrderDetail,
} from '../../../../services/orders';
import { fetchAddresses } from '../../../../services/addresses';
import { fetchPaymentMethods } from '../../../../services/wallet';
import { fetchCustomerCatalogCategories, fetchCustomerCatalogProducts } from '../../../../services/inventory';
import { fetchCustomerDeliveryRates, quoteDeliveryFeeForCustomer } from '../../../../services/settings';
import { validateCoupon } from '../../../../services/loyalty';

/* The wizard's own state and effects are what is under test — every request
   it makes is answered here, and the map (a third-party canvas) is left out. */
vi.mock('../../../../services/orders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/orders')>()),
  fetchMyCustomerOrder: vi.fn(),
  fetchPickupBranches: vi.fn(),
}));
vi.mock('../../../../services/addresses', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/addresses')>()),
  fetchAddresses: vi.fn(),
}));
vi.mock('../../../../services/wallet', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/wallet')>()),
  fetchPaymentMethods: vi.fn(),
}));
vi.mock('../../../../services/inventory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/inventory')>()),
  fetchCustomerCatalogProducts: vi.fn(),
  fetchCustomerCatalogCategories: vi.fn(),
}));
vi.mock('../../../../services/settings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/settings')>()),
  fetchCustomerDeliveryRates: vi.fn(),
  quoteDeliveryFeeForCustomer: vi.fn(),
}));
vi.mock('../../../../services/loyalty', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/loyalty')>()),
  validateCoupon: vi.fn(),
}));
vi.mock('../../../../services/merchantBrand', async (importOriginal) => {
  const brand = { name: 'Clee Two Deliveries', tagline: null, logoUrl: null, currency: 'USD', address: null, phone: null, email: null };
  return {
    ...(await importOriginal<typeof import('../../../../services/merchantBrand')>()),
    useMerchantBrand: () => brand,
    getCachedMerchantBrand: () => brand,
  };
});
vi.mock('../../../../components/common/MapShell', () => ({ default: () => null }));
vi.mock('../../../../utils/useRoute', () => ({
  useRoute: () => ({
    geometry: [], legs: [], distanceKm: 0, durationMin: 0, etaWithTrafficMin: 0,
    snapped: false, walkingSegments: [], loading: false,
  }),
}));

const branches = [
  { id: 1, name: 'Downtown', address: '1 Market Square, Springfield', latitude: 39.8, longitude: -89.6, distance_km: null },
  { id: 3, name: 'Riverside', address: '9 River Road, Springfield', latitude: 39.9, longitude: -89.7, distance_km: null },
];

const draftOrder = (overrides: Partial<CustomerOrderDetail> = {}) => ({
  id: 42,
  order_number: '#abc-0042',
  status: 'draft',
  fulfillment_type: 'takeaway',
  order_origin: 'customer:package',
  stops: [{ address: '12 Main Street, Springfield', lat: 39.78, lng: -89.65, full_name: 'Maria Garcia', phone: null, notes: null }],
  dropoff_address: '12 Main Street, Springfield',
  pickup_address: '9 River Road, Springfield',
  delivery_type: 'standard',
  scheduled_at: null,
  priority: 'normal',
  tags: [],
  payment_method: 'cash',
  notes: 'Call when you arrive',
  package_details: null,
  draft: {
    items: [{ name: 'Gyoza · 6 pieces', quantity: 2, price: 8.5, product_id: 4, product_variant_id: 41, sku: 'GYO-6' }],
    pickup_location_id: 3,
    payment_method_id: null,
    service_type: 'package',
    description: null,
    has_delivery_address: true,
  },
  ...overrides,
}) as unknown as CustomerOrderDetail;

const catalog = {
  products: [{
    id: 4, name: 'Gyoza', description: null, category_id: null, category: null, image_url: null,
    is_active: true, archived_at: null, created_at: '', updated_at: '', total_on_hand: 1, price_min: 8.5, price_max: 8.5,
    variants: [{
      id: 41, product_id: 4, name: '6 pieces', sku: 'GYO-6', barcode: null, price: 8.5, cost: null,
      on_hand_quantity: 1, low_stock_threshold: 0, is_active: true, is_low_stock: true, is_out_of_stock: false,
      weight: null, weight_unit_id: null, length: null, width: null, height: null, length_unit_id: null,
      weight_kg: 0.4, created_at: '', updated_at: '',
    }],
  }],
  pagination: { current_page: 1, last_page: 1, per_page: 100, total: 1 },
};

const renderWizard = (props: Partial<React.ComponentProps<typeof CustomerCreateOrderModal>> = {}) => {
  const handlers = {
    onClose: vi.fn(),
    onSubmit: vi.fn().mockResolvedValue({ orderNumber: '#abc-0042' }),
    onSaveDraft: vi.fn().mockResolvedValue(undefined),
  };
  // The address inputs open their map through the app-level provider.
  render(
    <MapModalProvider>
      <CustomerCreateOrderModal show {...handlers} {...props} />
    </MapModalProvider>,
  );
  return handlers;
};

beforeEach(() => {
  vi.mocked(fetchMyCustomerOrder).mockReset().mockResolvedValue({ order: draftOrder() });
  vi.mocked(fetchPickupBranches).mockReset().mockResolvedValue(branches);
  vi.mocked(fetchAddresses).mockReset().mockResolvedValue({ addresses: [] } as never);
  vi.mocked(fetchPaymentMethods).mockReset().mockResolvedValue([]);
  vi.mocked(fetchCustomerCatalogProducts).mockReset().mockResolvedValue(catalog as never);
  vi.mocked(fetchCustomerCatalogCategories).mockReset().mockResolvedValue({ categories: [] });
  vi.mocked(fetchCustomerDeliveryRates).mockReset().mockRejectedValue(new Error('offline'));
  vi.mocked(quoteDeliveryFeeForCustomer).mockReset().mockRejectedValue(new Error('offline'));
  vi.mocked(validateCoupon).mockReset().mockResolvedValue({ valid: false } as never);
});

describe('CustomerCreateOrderModal — a new order', () => {
  it('opens on the delivery / store pickup chooser, titled "Add new order"', async () => {
    renderWizard();

    expect(await screen.findByText('Add new order')).toBeTruthy();
    expect(fetchMyCustomerOrder).not.toHaveBeenCalled();
    // No step of the wizard is mounted until the chooser is answered.
    expect(screen.queryByText('Order items')).toBeNull();
  });
});

describe('CustomerCreateOrderModal — opened on a saved draft', () => {
  it('shows a loading screen, then the draft itself with no chooser in between', async () => {
    renderWizard({ editDraft: { draftKey: 42 } });

    expect(screen.getByText('Loading your draft…')).toBeTruthy();
    expect(screen.getByText('Edit draft')).toBeTruthy();

    // Straight to the Items step, holding the draft's own line.
    expect(await screen.findByText('Order items')).toBeTruthy();
    expect(await screen.findByText('Gyoza · 6 pieces')).toBeTruthy();
    expect(screen.getByText('Edit draft')).toBeTruthy();
    expect(screen.queryByText('Add new order')).toBeNull();
    expect(fetchMyCustomerOrder).toHaveBeenCalledWith(42);
  });

  it("reads the catalog for the draft's own store, so its lines get that store's stock", async () => {
    renderWizard({ editDraft: { draftKey: 42 } });
    await screen.findByText('Gyoza · 6 pieces');

    await waitFor(() => {
      expect(fetchCustomerCatalogProducts).toHaveBeenCalledWith(expect.objectContaining({ per_page: 100, location_id: 3 }));
    });
    // The picker's own reads name the same store.
    const pickerReads = vi.mocked(fetchCustomerCatalogProducts).mock.calls
      .map(([params]) => params)
      .filter((params) => params?.per_page === 20);
    expect(pickerReads.length).toBeGreaterThan(0);
    expect(pickerReads[pickerReads.length - 1]?.location_id).toBe(3);

    // Two were saved, one is in stock at this store: Continue is held here.
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Only 1 of "Gyoza · 6 pieces" in stock — reduce the quantity to continue.')).toBeTruthy();
  });

  it('saves from any step through the save handler, with the draft exactly as loaded', async () => {
    const { onSaveDraft, onSubmit, onClose } = renderWizard({ editDraft: { draftKey: 42 } });
    await screen.findByText('Gyoza · 6 pieces');

    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    await waitFor(() => expect(onSaveDraft).toHaveBeenCalledTimes(1));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSaveDraft.mock.calls[0][0]).toMatchObject({
      service_type: 'package',
      fulfillment_type: 'takeaway',
      pickup_location_id: 3,
      pickup_address: '9 River Road, Springfield',
      dropoff_address: '12 Main Street, Springfield',
      delivery_type: 'standard',
      payment_method: 'cash',
      notes: 'Call when you arrive',
      items: [{ name: 'Gyoza · 6 pieces', quantity: 2, price: 8.5, product_id: 4, product_variant_id: 41, sku: 'GYO-6' }],
      dropoffs: [{ address: '12 Main Street, Springfield', lat: 39.78, lng: -89.65, full_name: 'Maria Garcia' }],
    });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('opens on the delivery step with the reason pinned above it when asked to', async () => {
    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({
      order: draftOrder({
        stops: [{ address: 'Pending address' }],
        dropoff_address: 'Pending address',
        draft: { ...draftOrder().draft!, has_delivery_address: false },
      }),
    });
    renderWizard({
      editDraft: { draftKey: 42, startStep: 'route', stepError: 'Add the delivery address to place this order.' },
    });

    expect(await screen.findByText('Add the delivery address to place this order.')).toBeTruthy();
    expect(screen.getByText('Pickup & destination')).toBeTruthy();
    // The placeholder is not shown as an address.
    expect(screen.queryByText('Pending address')).toBeNull();
    expect(screen.getByText('No address yet')).toBeTruthy();
  });

  it('marks the drop off as required but not the pickup card, which is not a field', async () => {
    renderWizard({ editDraft: { draftKey: 42, startStep: 'route' } });
    await screen.findByText('Pickup & destination');

    // The store-locked pickup card: its heading is the bare word.
    expect(screen.getByRole('heading', { level: 2, name: 'Pickup' }).textContent).toBe('Pickup');
    // The drop off is the customer's to fill in and keeps its mark.
    expect(screen.getByRole('heading', { level: 3, name: 'Drop off' }).textContent).toBe('Drop off*');
  });

  it('opens a store-pickup draft as a store pickup', async () => {
    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({
      order: draftOrder({ fulfillment_type: 'store_pickup', stops: [], dropoff_address: null }),
    });
    renderWizard({ editDraft: { draftKey: 42, startStep: 'route' } });

    expect(await screen.findByText('Collect at Riverside')).toBeTruthy();
  });

  it('says so when the draft cannot be read, and reads it again on request', async () => {
    vi.mocked(fetchMyCustomerOrder).mockRejectedValueOnce(new Error('Order not found'));
    const { onClose } = renderWizard({ editDraft: { draftKey: 42 } });

    expect(await screen.findByText("Couldn't open this draft")).toBeTruthy();
    expect(screen.getByText('Order not found')).toBeTruthy();
    expect(screen.queryByText('Order items')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Gyoza · 6 pieces')).toBeTruthy();
    expect(fetchMyCustomerOrder).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('holds the lines to the new store when the customer switches store', async () => {
    // Riverside (3) has five; Downtown (1) has none.
    vi.mocked(fetchCustomerCatalogProducts).mockImplementation(async (params) => ({
      ...catalog,
      products: [{
        ...catalog.products[0],
        variants: [{ ...catalog.products[0].variants[0], on_hand_quantity: params?.location_id === 1 ? 0 : 5 }],
      }],
    }) as never);
    renderWizard({ editDraft: { draftKey: 42, startStep: 'route' } });
    await screen.findByText('Pickup & destination');
    await waitFor(() => {
      expect(fetchCustomerCatalogProducts).toHaveBeenCalledWith(expect.objectContaining({ per_page: 100, location_id: 3 }));
    });

    fireEvent.click(screen.getByRole('button', { name: /Change/ }));
    fireEvent.change(screen.getByDisplayValue('Riverside - 9 River Road, Springfield'), { target: { value: '1' } });

    await waitFor(() => {
      expect(fetchCustomerCatalogProducts).toHaveBeenCalledWith(expect.objectContaining({ per_page: 100, location_id: 1 }));
    });
    // Continue from the Delivery step goes back to the quantity that no
    // longer fits, instead of on to an order the store would refuse.
    await waitFor(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      expect(screen.getByText('"Gyoza · 6 pieces" is out of stock — remove it to continue.')).toBeTruthy();
    });
    expect(screen.getByText('Order items')).toBeTruthy();
  });

  describe('placing it from the review step', () => {
    /** Enough stock for the two saved, so every step lets Continue through. */
    const stocked = {
      ...catalog,
      products: [{ ...catalog.products[0], variants: [{ ...catalog.products[0].variants[0], on_hand_quantity: 5 }] }],
    };
    const walkToReview = async () => {
      await screen.findByText('Gyoza · 6 pieces');
      await waitFor(() => {
        expect(fetchCustomerCatalogProducts).toHaveBeenCalledWith(expect.objectContaining({ per_page: 100 }));
      });
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      await screen.findByText('Pickup & destination');
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      await waitFor(() => expect(screen.queryByText('Pickup & destination')).toBeNull());
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      return screen.findByRole('button', { name: 'Place order' });
    };

    beforeEach(() => {
      vi.mocked(fetchCustomerCatalogProducts).mockResolvedValue(stocked as never);
    });

    it('hands the edited draft to the place handler and confirms like a new order', async () => {
      const { onSubmit, onSaveDraft } = renderWizard({ editDraft: { draftKey: 42 } });

      fireEvent.click(await walkToReview());

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSaveDraft).not.toHaveBeenCalled();
      expect(onSubmit.mock.calls[0][0]).toMatchObject({
        pickup_location_id: 3,
        dropoff_address: '12 Main Street, Springfield',
        items: [{ name: 'Gyoza · 6 pieces', quantity: 2, product_variant_id: 41 }],
      });
      // The same confirmation a new order ends on, with the number it was given.
      expect(await screen.findByText('#abc-0042')).toBeTruthy();
    });

    it('returns to the items step, with the message, when stock has run short', async () => {
      const onSubmit = vi.fn().mockRejectedValue(new Error('Only 1 of "Gyoza · 6 pieces" in stock.'));
      renderWizard({ editDraft: { draftKey: 42 }, onSubmit });

      fireEvent.click(await walkToReview());

      expect(await screen.findByText('Only 1 of "Gyoza · 6 pieces" in stock.')).toBeTruthy();
      expect(screen.getByText('Order items')).toBeTruthy();
    });

    it('returns to the delivery step, with the server message, when the draft is refused as incomplete', async () => {
      const onSubmit = vi.fn().mockRejectedValue(
        new OrderApiError("This draft has no delivery address, so it can't be placed.", 'draft_incomplete'),
      );
      renderWizard({ editDraft: { draftKey: 42 }, onSubmit });

      fireEvent.click(await walkToReview());

      expect(await screen.findByText("This draft has no delivery address, so it can't be placed.")).toBeTruthy();
      expect(screen.getByText('Pickup & destination')).toBeTruthy();
    });
  });

  it('offers only a way back when the draft has been placed since', async () => {
    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({ order: draftOrder({ status: 'pending' }) });
    const { onClose } = renderWizard({ editDraft: { draftKey: 42 } });

    expect(await screen.findByText('This order has already been placed, so it can no longer be edited.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Back to orders' }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('CustomerCreateOrderModal — reordering a finished order', () => {
  // The wizard mounts a lot at once; give its first paint room on a busy machine.
  const SLOW = { timeout: 5000 };

  /** A delivered order as its customer reads it back: no draft block, and the
   *  lines to repeat in the block the API adds for a finished order. */
  const finishedOrder = (overrides: Partial<CustomerOrderDetail> = {}) => draftOrder({
    status: 'delivered',
    draft: null,
    discount_code: 'WELCOME10',
    discount_amount: 2,
    reorder: {
      items: [{ name: 'Gyoza · 6 pieces', quantity: 1, price: 8.5, product_id: 4, product_variant_id: 41, sku: 'GYO-6' }],
      pickup_location_id: 3,
      payment_method_id: null,
      service_type: 'package',
      description: null,
      has_delivery_address: true,
      notes: 'Call when you arrive',
    },
    ...overrides,
  } as Partial<CustomerOrderDetail>);

  it('opens a new order filled in from it, with no chooser and nothing of a draft about it', async () => {
    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({ order: finishedOrder() });
    renderWizard({ reorderFrom: '#abc-0042' });

    expect(screen.getByText('Filling in your last order…')).toBeTruthy();
    expect(screen.getByText('Add new order')).toBeTruthy();

    // Straight to the Items step, holding the finished order's own line.
    expect(await screen.findByText('Order items', undefined, SLOW)).toBeTruthy();
    expect(await screen.findByText('Gyoza · 6 pieces', undefined, SLOW)).toBeTruthy();
    expect(screen.getByText('Add new order')).toBeTruthy();
    expect(screen.queryByText('Edit draft')).toBeNull();
    expect(fetchMyCustomerOrder).toHaveBeenCalledWith('#abc-0042');
    // Read for the store the order came from, so the line has that store's stock.
    await waitFor(() => {
      expect(fetchCustomerCatalogProducts).toHaveBeenCalledWith(expect.objectContaining({ per_page: 100, location_id: 3 }));
    });
  });

  it('says so, and offers another try, when the order cannot be read', async () => {
    vi.mocked(fetchMyCustomerOrder).mockRejectedValue(new Error('Check your connection and try again.'));
    renderWizard({ reorderFrom: '#abc-0042' });

    expect(await screen.findByText("Couldn't load that order", undefined, SLOW)).toBeTruthy();
    expect(screen.queryByText("Couldn't open this draft")).toBeNull();

    vi.mocked(fetchMyCustomerOrder).mockResolvedValue({ order: finishedOrder() });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Gyoza · 6 pieces', undefined, SLOW)).toBeTruthy();
  });

  it('ignores the order to repeat while a draft is open', async () => {
    renderWizard({ editDraft: { draftKey: 42 }, reorderFrom: '#abc-0042' });

    expect(await screen.findByText('Order items', undefined, SLOW)).toBeTruthy();
    expect(screen.getByText('Edit draft')).toBeTruthy();
    expect(fetchMyCustomerOrder).toHaveBeenCalledWith(42);
    expect(fetchMyCustomerOrder).not.toHaveBeenCalledWith('#abc-0042');
  });
});
