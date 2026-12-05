import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OrderCardGrid } from './OrderCardGrid';
import type { CustomerOrder } from '../../orderData';

const order = (overrides: Partial<CustomerOrder> = {}): CustomerOrder => ({
  id: 42,
  orderNumber: '#abc-0042',
  date: '2026-11-29 10:00',
  status: 'draft',
  items: 2,
  total: 20,
  address: '12 Main Street',
  driver: null,
  eta: null,
  deliveryType: 'standard',
  paymentMethod: 'cash',
  priority: 'normal',
  ...overrides,
});

const renderGrid = (orders: CustomerOrder[]) => {
  const handlers = {
    onSelect: vi.fn(),
    onTrack: vi.fn(),
    onRate: vi.fn(),
    onEditDraft: vi.fn(),
    onPlaceDraft: vi.fn(),
    onCancel: vi.fn(),
  };
  // The driver cell on each card links to the driver's profile.
  render(
    <MemoryRouter>
      <OrderCardGrid ordersLoading={false} ordersTotal={orders.length} cardFilteredOrders={orders} {...handlers} />
    </MemoryRouter>,
  );
  return handlers;
};

describe('OrderCardGrid — a draft card', () => {
  it('offers Continue editing and Place order, each going to its own handler', () => {
    const draft = order();
    const { onEditDraft, onPlaceDraft, onSelect } = renderGrid([draft]);

    fireEvent.click(screen.getByRole('button', { name: 'Continue editing' }));
    expect(onEditDraft).toHaveBeenCalledWith(draft);

    fireEvent.click(screen.getByRole('button', { name: 'Place order' }));
    expect(onPlaceDraft).toHaveBeenCalledWith(draft);

    // Neither button also counts as a click on the card itself.
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('keeps both off an order that has been placed', () => {
    renderGrid([order({ status: 'pending' })]);

    expect(screen.queryByRole('button', { name: 'Continue editing' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Place order' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel order' })).toBeTruthy();
  });
});
