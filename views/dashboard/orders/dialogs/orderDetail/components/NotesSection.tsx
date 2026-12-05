import React from 'react';
import { OrderNotesSection } from '../../../../../../components/common/OrderNotesSection';
import type { DummyOrder } from '../../../types';

interface NotesSectionProps {
  order: DummyOrder;
}

/**
 * Merchant adapter over the shared {@link OrderNotesSection}. Maps the
 * `DummyOrder` shape onto the shared component's primitive props and opts
 * into the two merchant-only affordances (ops-only dispatch notes and the
 * internal "Notify customer" flag chip), so merchant output is unchanged.
 */
export const NotesSection: React.FC<NotesSectionProps> = ({ order }) => (
  <OrderNotesSection
    notes={order.notes}
    driverInstructions={order.specialInstructions}
    dispatchNotes={order.dispatchNotes}
    // Single-stop dropoff note: StopsSection renders per-stop notes only for
    // multi-stop orders, so surface a lone stop's "Notes for driver" here. These
    // live in this full-width section (under Order information) rather than the
    // compact Route card, where a long note would blow out the top-row alignment.
    dropoffNote={order.stops.length === 1 ? order.stops[0].notes?.trim() : undefined}
    pickupNote={order.pickup?.notes}
    tags={order.tags}
    deliveryOptions={order.deliveryOptions}
    showDispatchNotes
    showNotifyCustomerFlag
  />
);
