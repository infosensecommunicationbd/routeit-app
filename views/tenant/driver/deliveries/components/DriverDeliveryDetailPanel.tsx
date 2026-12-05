import React from 'react';
import { useTranslator } from '../../../../../services/i18n';
import { getOrderById } from '../../../../../data/mockDashboardData';
import type { DriverPanelOrder, DriverDeliveryDetailPanelProps } from '../detailPanel/types';
import { STATUS_ORDER } from '../detailPanel/constants';
import HeaderCard from '../detailPanel/components/HeaderCard';
import RouteSection from '../detailPanel/components/RouteSection';
import RecipientSection from '../detailPanel/components/RecipientSection';
import StopsSection from '../detailPanel/components/StopsSection';
import CustomerReviewSection from '../detailPanel/components/CustomerReviewSection';
import ItemsSection from '../detailPanel/components/ItemsSection';
import OrderInfoSection from '../detailPanel/components/OrderInfoSection';
import ProofSection from '../detailPanel/components/ProofSection';
import PaymentCallout from '../detailPanel/components/PaymentCallout';
import TipHighlight from '../detailPanel/components/TipHighlight';
import DeliveryNotes from '../detailPanel/components/DeliveryNotes';
import ParcelSection from '../detailPanel/components/ParcelSection';
import EarningsBreakdown from '../detailPanel/components/EarningsBreakdown';
import CustomerCard from '../detailPanel/components/CustomerCard';
import MessageDispatchButton from '../detailPanel/components/MessageDispatchButton';
import StatusProgress from '../detailPanel/components/StatusProgress';
import ActionButtons from '../detailPanel/components/ActionButtons';
import { tagChipLabel } from '../../../../../components/common/tagCatalog';
import { LifecycleTimeline } from '../../../../../components/common/LifecycleTimeline';
import { formatOrderStamp, parseServerDate } from '../../../../../utils/date';

const DriverDeliveryDetailPanel: React.FC<DriverDeliveryDetailPanelProps> = ({
  delivery,
  order,
  onStatusChange,
  onReportIssue,
  onCancelOrder,
  onNavigateNextStop,
  formatTime,
}) => {
  const { t } = useTranslator();
  // Terminal-negative states are distinct: 'failed' = attempted and didn't
  // complete, 'cancelled' = called off. Both leave the happy-path stepper, but
  // they must never be worded as each other.
  const endedStatus =
    delivery.status === 'failed' || delivery.status === 'cancelled' ? delivery.status : null;
  const isDone = delivery.status === 'delivered';
  const currentStepIndex = endedStatus ? -1 : STATUS_ORDER.indexOf(delivery.status);
  // Cast through `DriverPanelOrder` so the optional `priority` and
  // `package_details` fields (present on the real driver API payload but
  // not on the legacy mock `Order` interface) type-check. `getOrderById`
  // returns the mock shape; the intersection just widens the read side.
  const orderData = (order ?? getOrderById(delivery.orderId) ?? null) as DriverPanelOrder | null;
  const customer = orderData?.customer ?? null;
  const packageDetails = orderData?.package_details ?? null;
  // Relabel handling codes (temp_sensitive → "Temperature sensitive") so the
  // driver reads the same words the merchant picked, not raw enum values.
  const handlingFlags = (Array.isArray(packageDetails?.handling) ? packageDetails!.handling! : []).map(tagChipLabel);
  // Reporting tags (Heavy, Notify customer, …) the merchant set — surfaced so
  // the driver sees the same tag set as the merchant order detail.
  const reportingTags = Array.isArray(orderData?.tags) ? orderData!.tags! : [];
  // Per-delivery earnings breakdown the backend emits on each driver
  // order payload. Collapsed by default so the panel stays compact -
  // the headline (driver take) is enough at a glance, and the driver
  // can tap to see the component-level breakdown.
  const feeComponents = orderData?.fee_components ?? null;
  const [feeOpen, setFeeOpen] = React.useState(false);
  // A cancelled / failed run is never credited (the ledger only writes on
  // `delivered`), so its live fee quote + tip must not read as money earned.
  const showEarnings = endedStatus === null;
  // Why / when / by whom an ended run stopped — the merchant's cancelled and
  // failed banners, worded from the driver's side ("by you" = this driver).
  const endedAtIso = endedStatus === 'cancelled'
    ? orderData?.cancelled_at ?? null
    : endedStatus === 'failed'
      ? orderData?.failed_at ?? null
      : null;
  const endedDetail = endedStatus
    ? {
        reason: endedStatus === 'cancelled' ? orderData?.cancellation_reason ?? null : orderData?.failure_reason ?? null,
        notes: endedStatus === 'failed' ? orderData?.failure_notes ?? null : null,
        byLabel: endedStatus === 'cancelled' && orderData?.cancelled_by ? t(`driver.cancelledBy.${orderData.cancelled_by}`) : null,
        at: endedAtIso ? formatOrderStamp(endedAtIso) || null : null,
      }
    : null;
  // The timeline's terminal stamp: delivered_at on a happy path, else the
  // instant the run was cancelled / failed (an ended run has no delivered_at).
  const completedAtIso = orderData?.delivered_at ?? endedAtIso;

  const nextStop =
    delivery.status === 'assigned'
      ? { label: 'pickup', lat: delivery.pickup.lat, lng: delivery.pickup.lng }
      : { label: 'dropoff', lat: delivery.dropoff.lat, lng: delivery.dropoff.lng };

  return (
    <div className="w-full bg-white dark:bg-gray-900/95 overflow-hidden border-t border-gray-100 dark:border-gray-800">
      {/* Header - order number + (optional) priority pill */}
      <HeaderCard orderData={orderData} />

      {/* Scheduled window — when the merchant scheduled this order, show the
          due time in the merchant timezone (the same clock the merchant +
          customer detail views read), so a scheduled run isn't just an
          unexplained "Scheduled" delivery type. */}
      {orderData?.scheduled_at && (
        <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2 bg-sky-50/60 dark:bg-sky-500/5">
          <svg className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-[11px] font-medium text-sky-800 dark:text-sky-200">
            {t('driver.panel.scheduledFor', { time: formatOrderStamp(orderData.scheduled_at) })}
          </span>
        </div>
      )}

      {/* Route */}
      <RouteSection delivery={delivery} isDone={isDone} formatTime={formatTime} />

      {/* Recipient - only when the parcel goes to someone other than the
          ordering customer (gift / office / family). Multi-stop runs list
          each recipient in Stops below instead. */}
      <RecipientSection orderData={orderData} />

      {/* Stops - the full multi-stop run sheet (contact, notes, handoff,
          completion per dropoff). Hidden on single-stop orders where the
          Route section above already covers the one dropoff. */}
      <StopsSection orderData={orderData} />

      {/* Payment - top-of-panel callout so the driver sees the payment method
          and (for cash) the amount-to-collect before anything else. */}
      <PaymentCallout orderData={orderData} isDone={isDone} isEnded={endedStatus !== null} />

      {/* Tip highlight - surfaces a positive tip prominently near the top
          of the panel so the driver doesn't have to expand the earnings
          breakdown to see it. */}
      {showEarnings && <TipHighlight orderData={orderData} feeComponents={feeComponents} isDone={isDone} />}

      {/* Notes for driver - driver instructions, the per-dropoff instruction
          ("Leave at door", "Ring buzzer 4B"), the pickup note, any order-level
          note, and the handling toggles (contactless / fragile / return if
          away). The dropoff + pickup notes ride on `delivery` (mapped from the
          DriverOrder in toDelivery); omitted entirely when empty so we don't
          render dead space. Handling + reporting chips already shown in the
          Parcel section are skipped here so nothing prints twice. */}
      <DeliveryNotes delivery={delivery} orderData={orderData} skipFlagLabels={[...handlingFlags, ...reportingTags]} />

      {/* Parcel - items count plus the structured package_details captured
          at order creation: weight, dimensions, type, handling flags. */}
      <ParcelSection orderData={orderData} packageDetails={packageDetails} handlingFlags={handlingFlags} tags={reportingTags} />

      {/* Items - the manifest behind the Parcel section's "N items" chip:
          each line item with quantity × price, closed by the order total. */}
      <ItemsSection orderData={orderData} />

      {/* Earnings breakdown - per-delivery transparency on the driver's cut.
          Hidden on a cancelled / failed run, which is never credited. */}
      {showEarnings && (
        <EarningsBreakdown
          feeComponents={feeComponents}
          isDone={isDone}
          feeOpen={feeOpen}
          setFeeOpen={setFeeOpen}
          currency={orderData?.currency ?? undefined}
        />
      )}

      {/* Customer card - mirrors the Driver card in the customer module. */}
      <CustomerCard
        delivery={delivery}
        orderData={orderData}
        customer={customer}
        isDone={isDone}
        isEnded={endedStatus !== null}
      />

      {/* The customer's review of this delivery - the same "Order review"
          block the merchant sees on the driver card, shown back to its
          subject once the run is finished. */}
      <CustomerReviewSection orderData={orderData} />

      {/* Message dispatch - THIS order's merchant ↔ driver thread, separate
          from the customer chat above. API-backed orders only (mock rows
          have no numeric id for the conversation endpoints). */}
      {(() => {
        // The database id of the order, never the digits of its number.
        const dispatchOrderId = Number(orderData?.api_order_id) || 0;
        // A cancelled / failed run is no longer this driver's: the API refuses
        // its dispatch thread (403), so don't request it or offer the button.
        return dispatchOrderId > 0 && endedStatus === null ? (
          <MessageDispatchButton
            orderId={dispatchOrderId}
            orderNumber={orderData?.orderNumber ? (orderData.orderNumber.startsWith('#') ? orderData.orderNumber : `#${orderData.orderNumber}`) : undefined}
          />
        ) : null;
      })()}

      {/* Order information - created stamp, delivery type, payment method.
          The same reference metadata the merchant info grid shows. */}
      <OrderInfoSection orderData={orderData} />

      {/* Status progress - the stepper, or the cancelled / failed banner with
          the reason, actor and instant the merchant banners carry. */}
      <StatusProgress endedStatus={endedStatus} currentStepIndex={currentStepIndex} endedDetail={endedDetail} />

      {/* Time tracking — the same per-stage timeline the merchant + customer
          see, so the driver can confirm real stage timestamps (created →
          assigned → picked up → on the way → delivered). Hidden until the
          payload carries a created_at (mock rows don't). */}
      {orderData?.created_at && (
        <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
          <LifecycleTimeline
            createdAt={parseServerDate(orderData.created_at) ?? new Date()}
            assignedAt={parseServerDate(orderData.assigned_at)}
            pickedUpAt={parseServerDate(orderData.picked_up_at)}
            inTransitAt={parseServerDate(orderData.in_transit_at)}
            completedAt={parseServerDate(completedAtIso)}
            status={delivery.status}
            cancelReason={orderData.cancellation_reason ?? null}
            failureReason={orderData.failure_reason ?? null}
            failureNotes={orderData.failure_notes ?? null}
          />
        </div>
      )}

      {/* Proof of delivery - the POD photo + stamps once delivered, the same
          evidence the merchant order detail shows for this order. */}
      <ProofSection orderData={orderData} isDone={isDone} />

      {/* Actions */}
      <ActionButtons
        delivery={delivery}
        isDone={isDone}
        isEnded={endedStatus !== null}
        nextStop={nextStop}
        onStatusChange={onStatusChange}
        onReportIssue={onReportIssue}
        onCancelOrder={onCancelOrder}
        onNavigateNextStop={onNavigateNextStop}
      />
    </div>
  );
};

export default DriverDeliveryDetailPanel;
