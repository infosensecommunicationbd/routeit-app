import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { CustomerOrder } from '../orderData';
import type { CustomerOrderDraft } from '../dialogs/createOrder/publicTypes';
import { DRAFT_NEEDS_ADDRESS_MESSAGE } from '../dialogs/createOrder/constants';
import { OrderApiError, publishCustomerDraft, updateCustomerDraft } from '../../../../services/orders';
import { draftToCreatePayload, placedOrderMessage } from './helpers';
import { draftNeedsAddress, useDraftEditing } from './useDraftEditing';

vi.mock('../../../../services/orders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/orders')>()),
  publishCustomerDraft: vi.fn(),
  updateCustomerDraft: vi.fn(),
}));

const publish = vi.mocked(publishCustomerDraft);
const update = vi.mocked(updateCustomerDraft);

const draftRow = (overrides: Partial<CustomerOrder> = {}): CustomerOrder => ({
  id: 42,
  orderNumber: '#abc-0042',
  date: '2026-11-29 10:00',
  status: 'draft',
  items: 1,
  total: 12,
  address: '12 Main Street',
  driver: null,
  eta: null,
  deliveryType: 'standard',
  paymentMethod: 'cash',
  priority: 'normal',
  isStorePickup: false,
  draftHasDeliveryAddress: true,
  ...overrides,
});

/** What the wizard hands to its save / place callbacks. */
const wizardDraft = (overrides: Partial<CustomerOrderDraft> = {}): CustomerOrderDraft => ({
  service_type: 'package',
  pickup_address: '1 Market Square',
  pickup_lat: null,
  pickup_lng: null,
  pickup_notes: '',
  dropoff_address: '12 Main Street',
  delivery_type: 'standard',
  payment_method: 'cash',
  priority: 'normal',
  notes: '',
  items: [{ name: 'Gyoza', quantity: 1, price: 8, product_id: 1, product_variant_id: 10 }],
  description: '',
  recipient_name: '',
  recipient_phone: '',
  scheduled_at: '',
  total: 8,
  routed_to: 'driver',
  dropoffs: [{ address: '12 Main Street', lat: null, lng: null, full_name: '', phone: '', notes: '', scheduled_at: '' }],
  ...overrides,
});

const setup = () => {
  const refresh = vi.fn();
  const showToast = vi.fn();
  const setSubmitting = vi.fn();
  const hook = renderHook(() => useDraftEditing({ refresh, showToast, setSubmitting }));
  return { ...hook, refresh, showToast, setSubmitting };
};

beforeEach(() => {
  publish.mockReset();
  update.mockReset();
});

describe('draftNeedsAddress', () => {
  it('is true only for a delivery draft that says it has no address', () => {
    expect(draftNeedsAddress(draftRow({ draftHasDeliveryAddress: false }))).toBe(true);
    expect(draftNeedsAddress(draftRow({ draftHasDeliveryAddress: true }))).toBe(false);
    // A store pickup has no address to give.
    expect(draftNeedsAddress(draftRow({ draftHasDeliveryAddress: false, isStorePickup: true }))).toBe(false);
    // An older API does not say: the server decides when it is placed.
    expect(draftNeedsAddress(draftRow({ draftHasDeliveryAddress: null }))).toBe(false);
    expect(draftNeedsAddress(draftRow({ status: 'pending', draftHasDeliveryAddress: false }))).toBe(false);
  });
});

describe('placedOrderMessage', () => {
  it('words a placed order the same way wherever it was placed from', () => {
    expect(placedOrderMessage(wizardDraft(), '#abc-0042')).toBe('Order #abc-0042 placed');
    expect(placedOrderMessage(wizardDraft({ routed_to: 'merchant' }), '#abc-0042')).toBe('Order #abc-0042 sent to merchant for review');
    expect(placedOrderMessage(wizardDraft({ scheduled_at: '2027-01-15T20:30:00.000Z' }), '#abc-0042')).toBe('Order #abc-0042 scheduled');
  });
});

describe('useDraftEditing — the orders list', () => {
  it('opens the wizard on the draft for "Continue editing"', () => {
    const { result } = setup();

    act(() => result.current.openDraftEditor(draftRow()));

    expect(result.current.editingDraft).toEqual({ draftKey: 42 });
  });

  it('asks before placing a draft that has an address, then publishes it', async () => {
    publish.mockResolvedValue({ order: {} as never });
    const { result, refresh, showToast } = setup();

    act(() => result.current.requestPlaceDraft(draftRow()));
    expect(result.current.placeDraftTarget?.id).toBe(42);
    expect(publish).not.toHaveBeenCalled();

    await act(async () => { await result.current.confirmPlaceDraft(); });

    expect(publish).toHaveBeenCalledWith(42);
    expect(showToast).toHaveBeenCalledWith('#abc-0042 placed');
    expect(refresh).toHaveBeenCalled();
    expect(result.current.placeDraftTarget).toBeNull();
  });

  it('opens the wizard on Review for a draft paid by card, so the card is paid before the order is placed', () => {
    const { result } = setup();

    act(() => result.current.requestPlaceDraft(draftRow({ paymentMethod: 'card' })));

    expect(publish).not.toHaveBeenCalled();
    expect(result.current.placeDraftTarget).toBeNull();
    expect(result.current.editingDraft?.startStep).toBe('review');
  });

  it('passes the authorised card payment when the wizard places a card draft', async () => {
    publish.mockResolvedValue({ order: { order_number: '#abc-0042' } as never });
    update.mockResolvedValue({ order: {} as never });
    const { result } = setup();
    act(() => result.current.openDraftEditor(draftRow()));

    await act(async () => {
      await result.current.placeEditedDraft(wizardDraft({ payment_method: 'card', payment_intent_id: 'pi_123' }));
    });

    expect(publish).toHaveBeenCalledWith(42, 'pi_123');
  });

  it('never publishes a delivery draft with no address: it opens the wizard on the delivery step instead', () => {
    const { result } = setup();

    act(() => result.current.requestPlaceDraft(draftRow({ draftHasDeliveryAddress: false })));

    expect(publish).not.toHaveBeenCalled();
    expect(result.current.placeDraftTarget).toBeNull();
    expect(result.current.editingDraft).toEqual({
      draftKey: 42,
      startStep: 'route',
      stepError: DRAFT_NEEDS_ADDRESS_MESSAGE,
    });
    expect(DRAFT_NEEDS_ADDRESS_MESSAGE).toBe('Add the delivery address to place this order.');
  });

  it('opens the wizard with the server message when publishing is refused as incomplete', async () => {
    publish.mockRejectedValue(new OrderApiError("This draft has no delivery address, so it can't be placed.", 'draft_incomplete'));
    const { result, showToast } = setup();

    act(() => result.current.requestPlaceDraft(draftRow({ draftHasDeliveryAddress: null })));
    await act(async () => { await result.current.confirmPlaceDraft(); });

    expect(result.current.editingDraft).toEqual({
      draftKey: 42,
      startStep: 'route',
      stepError: "This draft has no delivery address, so it can't be placed.",
    });
    expect(showToast).not.toHaveBeenCalled();
  });

  it('reports any other refusal and leaves the list as it is', async () => {
    publish.mockRejectedValue(new Error('Only 2 of "Gyoza" in stock.'));
    const { result, showToast } = setup();

    act(() => result.current.requestPlaceDraft(draftRow()));
    await act(async () => { await result.current.confirmPlaceDraft(); });

    expect(showToast).toHaveBeenCalledWith('Only 2 of "Gyoza" in stock.', 'error');
    expect(result.current.editingDraft).toBeNull();
  });
});

describe('useDraftEditing — the wizard, open on a draft', () => {
  const open = () => {
    const ctx = setup();
    act(() => ctx.result.current.openDraftEditor(draftRow()));
    return ctx;
  };

  it('saves over the open draft with the body a new order is created with', async () => {
    update.mockResolvedValue({ order: {} as never });
    const { result, refresh, showToast } = open();
    const draft = wizardDraft();

    await act(async () => { await result.current.saveEditedDraft(draft); });

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(42, draftToCreatePayload(draft));
    expect(publish).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith('Draft saved.');
    expect(refresh).toHaveBeenCalled();
  });

  it('places an edited draft by saving it first, then publishing it', async () => {
    const calls: string[] = [];
    update.mockImplementation(async () => { calls.push('save'); return { order: {} as never }; });
    publish.mockImplementation(async () => { calls.push('publish'); return { order: { order_number: '#ABC-0042' } as never }; });
    const { result, showToast, refresh } = open();

    let placed: unknown;
    await act(async () => { placed = await result.current.placeEditedDraft(wizardDraft()); });

    expect(calls).toEqual(['save', 'publish']);
    expect(publish).toHaveBeenCalledWith(42);
    // The wizard shows this number on its confirmation, as for a new order.
    expect(placed).toEqual({ orderNumber: '#abc-0042' });
    expect(showToast).toHaveBeenCalledWith('Order #abc-0042 placed');
    expect(refresh).toHaveBeenCalled();
  });

  it('hands a stock refusal back to the wizard, with the saved changes kept', async () => {
    update.mockResolvedValue({ order: {} as never });
    const refusal = new Error('Only 2 of "Gyoza" in stock.');
    publish.mockRejectedValue(refusal);
    const { result, showToast, refresh } = open();

    await act(async () => {
      await expect(result.current.placeEditedDraft(wizardDraft())).rejects.toBe(refusal);
    });

    expect(showToast).toHaveBeenCalledWith('Only 2 of "Gyoza" in stock.', 'error');
    // Still open on the same draft, and the list re-reads the saved edits.
    expect(result.current.editingDraft).toEqual({ draftKey: 42 });
    expect(refresh).toHaveBeenCalled();
  });

  it('does not publish when the save is refused', async () => {
    update.mockRejectedValue(new Error('The delivery type is not available.'));
    const { result, refresh } = open();

    await act(async () => {
      await expect(result.current.placeEditedDraft(wizardDraft())).rejects.toThrow('The delivery type is not available.');
    });

    expect(publish).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(result.current.editingDraft).toEqual({ draftKey: 42 });
  });

  it('leaves the wizard when the draft turns out to be placed already', async () => {
    update.mockRejectedValue(new OrderApiError('This order has already been placed, so it can no longer be edited here.', 'not_a_draft'));
    const { result, showToast, refresh } = open();

    await act(async () => {
      await expect(result.current.saveEditedDraft(wizardDraft())).rejects.toThrow();
    });

    expect(showToast).toHaveBeenCalledWith('This order has already been placed, so it can no longer be edited here.', 'error');
    expect(result.current.editingDraft).toBeNull();
    expect(refresh).toHaveBeenCalled();
  });
});
