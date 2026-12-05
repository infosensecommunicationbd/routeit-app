import React from 'react';
import { Link } from 'react-router-dom';
import type { ScanVerification } from '../../../../services/scanning';
import { orderStatusLabel } from '../../../../services/orderStatus';
import { SCAN_TONES, scanStageLabel, scanTime, scanTone } from './scanDisplay';

const Row: React.FC<{ label: string; children: React.ReactNode; verbatim?: boolean }> = ({ label, children, verbatim }) => (
  <div className="flex justify-between gap-3">
    <dt className="shrink-0 text-gray-500">{label}</dt>
    <dd
      className="min-w-0 truncate text-right font-semibold text-gray-900"
      // Numbers, names and addresses are shown as stored — the sentence-case
      // pass must not rewrite pieces of them.
      data-no-sentence-case={verbatim ? 'true' : undefined}
    >
      {children}
    </dd>
  </div>
);

/** The answer to the scan that was just made. */
export const ScanResultCard: React.FC<{ verification: ScanVerification }> = ({ verification }) => {
  const tone = SCAN_TONES[scanTone(verification)];
  const { order, label, scan } = verification;
  const code = scan.code.length > 44 ? `${scan.code.slice(0, 43)}…` : scan.code;

  return (
    <div className={`rounded-xl border p-4 ${tone.card}`} role="status" aria-live="polite">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tone.chip}`}>
            {tone.label}
          </span>
          <p className="mt-2 text-[14px] font-semibold text-gray-900" data-no-sentence-case="true">{verification.message}</p>
        </div>
        <span className="shrink-0 font-mono text-[11px] text-gray-500" title={scan.code} data-no-sentence-case="true">{code}</span>
      </div>

      {order && (
        <dl className="mt-3 grid gap-x-8 gap-y-1.5 border-t border-black/5 pt-3 text-[12px] sm:grid-cols-2">
          <Row label="Order" verbatim>
            <Link to={`/dashboard/orders/${order.id}`} className="font-mono text-[#2548AB] hover:underline">
              {order.order_number}
            </Link>
          </Row>
          <Row label="Status">{order.archived ? 'Archived' : orderStatusLabel(order.status)}</Row>
          <Row label="Customer" verbatim>{order.customer_name || '-'}</Row>
          {order.customer_phone ? <Row label="Phone" verbatim>{order.customer_phone}</Row> : null}
          <Row label={order.store_pickup ? 'Collect at' : 'Deliver to'} verbatim>
            <span title={order.dropoff_address ?? undefined}>{order.dropoff_address || '-'}</span>
          </Row>
          {order.driver_name ? <Row label="Driver" verbatim>{order.driver_name}</Row> : null}
          {typeof order.item_count === 'number' && order.item_count > 0 ? <Row label="Items">{order.item_count}</Row> : null}
          {label ? (
            <Row label="Label" verbatim>
              <span className="font-mono">{label.label_number}</span>
              {label.in_trash ? <span className="font-sans font-medium text-gray-500"> (in trash)</span> : null}
            </Row>
          ) : null}
          {scan.distance_from_dropoff_m !== null && (
            <Row label="From the address"><span className="tabular-nums">{scan.distance_from_dropoff_m} m</span></Row>
          )}
          {verification.previous_scan_at ? (
            <Row label={`Last ${scanStageLabel(scan.stage).toLowerCase()} scan`}>{scanTime(verification.previous_scan_at)}</Row>
          ) : null}
        </dl>
      )}

      {!order && label && (
        <dl className="mt-3 grid gap-x-8 gap-y-1.5 border-t border-black/5 pt-3 text-[12px] sm:grid-cols-2">
          <Row label="Label" verbatim><span className="font-mono">{label.label_number}</span></Row>
          <Row label="Tracking code" verbatim><span className="font-mono">{label.tracking_code}</span></Row>
          {label.order_reference ? <Row label="Reference" verbatim>{label.order_reference}</Row> : null}
          <Row label="Customer" verbatim>{label.customer_name || '-'}</Row>
          {label.customer_phone ? <Row label="Phone" verbatim>{label.customer_phone}</Row> : null}
          <Row label="Deliver to" verbatim>
            <span title={label.dropoff_address ?? undefined}>{label.dropoff_address || '-'}</span>
          </Row>
          {verification.previous_scan_at ? (
            <Row label={`Last ${scanStageLabel(scan.stage).toLowerCase()} scan`}>{scanTime(verification.previous_scan_at)}</Row>
          ) : null}
        </dl>
      )}
    </div>
  );
};

export default ScanResultCard;
