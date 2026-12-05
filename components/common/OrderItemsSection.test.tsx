import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import OrderItemsSection from './OrderItemsSection';
import { ProofOfDeliverySection } from './ProofOfDeliverySection';

const receipt = (overrides: Partial<React.ComponentProps<typeof OrderItemsSection>> = {}) => (
  <OrderItemsSection
    items={[{ name: 'Gyoza', quantity: 2, price: 10 }]}
    subtotal={20}
    deliveryFee={0}
    total={20}
    deliveryTypeLabel="Standard"
    currency="USD"
    {...overrides}
  />
);

describe('OrderItemsSection — the delivery fee row', () => {
  it('always shows for the merchant, a zero fee included', () => {
    render(receipt());

    expect(screen.getByText('Delivery fee (Standard)')).toBeTruthy();
  });

  it('is left off a store pickup that was charged nothing for delivery', () => {
    render(receipt({ hideZeroDeliveryFee: true }));

    expect(screen.queryByText('Delivery fee (Standard)')).toBeNull();
    // The rest of the receipt is untouched.
    expect(screen.getByText('Subtotal')).toBeTruthy();
    expect(screen.getByText('Total')).toBeTruthy();
  });

  it('still shows a fee that was actually charged', () => {
    render(receipt({
      hideZeroDeliveryFee: true,
      deliveryFee: 3.5,
      total: 23.5,
      deliveryFeeBreakdown: [{ label: 'Base', amount: 2 }, { label: 'Distance', amount: 1.5 }],
    }));

    expect(screen.getByText('Delivery fee (Standard)')).toBeTruthy();
    expect(screen.getByText('Distance')).toBeTruthy();
  });
});

describe('ProofOfDeliverySection — the heading', () => {
  it('is "Proof of delivery" unless the caller says otherwise', () => {
    render(<ProofOfDeliverySection photoUrl="https://cdn.example.com/pod.jpg" />);

    expect(screen.getByRole('heading', { name: 'Proof of delivery' })).toBeTruthy();
    expect(screen.getByAltText('Proof of delivery')).toBeTruthy();
  });

  it('takes the pickup wording for an order that was collected', () => {
    render(<ProofOfDeliverySection photoUrl="https://cdn.example.com/pod.jpg" title="Proof of collection" />);

    expect(screen.getByRole('heading', { name: 'Proof of collection' })).toBeTruthy();
    expect(screen.getByAltText('Proof of collection')).toBeTruthy();
    expect(screen.queryByText('Proof of delivery')).toBeNull();
  });
});
