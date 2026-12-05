/**
 * TrackingHeader — the white "Tracking · #order · customer · status" strip
 * rendered above every focused-on-one-order map surface in the app.
 *
 * Used by:
 *   - TrackOrderModal (Orders → Track)
 *   - DeliveriesView fullmap mode
 *   - PublicTrackView (customer-facing tracking link page)
 *   - CustomerOrderTrackingView (logged-in customer's tracked orders)
 *   - DriverDeliveriesPane selected mode
 *
 * Why a shared component: the map chrome below (Route summary card, Map
 * layers, route line, pins) is already identical across surfaces via the
 * DeliveryMap → MapShell stack. The white "Tracking · …" strip lived
 * inline on TrackOrderModal + DeliveriesView fullmap and was missing on
 * the customer/driver/public maps. Centralising it here means the merchant
 * Track modal and the customer's public tracking link look like the same
 * product — same prefix, same order number formatting, same status pill
 * styling — and one edit propagates everywhere.
 *
 * Pin captions and Route summary card are handled by DeliveryMap; this
 * component only owns the parent header strip. Callers that mount this
 * MUST pass `hideHeader` to DeliveryMap so the inner blue "LIVE tracking"
 * bar doesn't stack underneath.
 */

import React, { useState } from 'react';
import { ORDER_STATUS_BADGE, ORDER_STATUS_LABELS, type OrderStatus } from '../../services/orderStatus';

export type TrackingHeaderStatus = OrderStatus | null;

export interface TrackingHeaderProps {
  /** Displayed bold after the "Tracking" prefix. Pass already-uppercased
   *  (e.g. via `normalizeOrderNumber`) so every surface renders the same
   *  case across the app. */
  orderNumber: string;
  /** Recipient name. Joined to the order number with ` · ` when present. */
  customerName?: string | null;
  /** Status drives the pill colour + label. Pass null to omit the pill. */
  status?: TrackingHeaderStatus;
  /** Public tracking URL. When supplied, the "Copy tracking link"
   *  button renders. Omit on surfaces that don't have a shareable link
   *  (e.g. the public tracking page itself — the customer is already on
   *  the link). */
  trackingUrl?: string | null;
  /** When supplied, renders a "Collapse" button on the right (used by
   *  Deliveries fullmap mode to drop back to split view, and by the
   *  customer tracking page's fullscreen overlay). */
  onCollapse?: () => void;
  /** When supplied, renders an "Expand" button on the right (used by
   *  inline maps that can promote themselves to a viewport-filling
   *  fullscreen overlay — e.g. customer tracking inline map). */
  onExpand?: () => void;
  /** When supplied, renders a "Close" button on the right (used by the
   *  Track modal to dismiss the modal). */
  onClose?: () => void;
  /** Override the "Tracking" prefix (e.g. "Live tracking"). */
  prefix?: string;
  /** When supplied, renders a chevron Show/Hide toggle (matches the
   *  merchant Order Details "Delivery route" card). Toggling collapses
   *  the map area underneath while keeping this header visible.
   *  `collapsed=true` shows the down chevron ("Show map"); false shows
   *  the up chevron ("Hide map"). */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

const CopyTrackingLink: React.FC<{ url: string }> = ({ url }) => {
  const [copied, setCopied] = useState(false);
  const hasUrl = typeof url === 'string' && url.length > 0;
  const handleCopy = async () => {
    if (!hasUrl) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { /* swallow */ }
      document.body.removeChild(ta);
    }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!hasUrl}
      title={hasUrl ? url : 'Tracking link not ready yet'}
      className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
    >
      {copied ? (
        <>
          <svg className="h-3.5 w-3.5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          Link copied
        </>
      ) : (
        <>
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          Copy tracking link
        </>
      )}
    </button>
  );
};

const TrackingHeader: React.FC<TrackingHeaderProps> = ({
  orderNumber,
  customerName,
  status = null,
  trackingUrl,
  onCollapse,
  onExpand,
  onClose,
  prefix = 'Tracking',
  collapsed,
  onToggleCollapsed,
}) => {
  const statusStyle = status ? ORDER_STATUS_BADGE[status] : null;
  const statusLabel = status ? ORDER_STATUS_LABELS[status] : '';
  return (
    <div className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-white px-5 py-3.5">
      {/* One line always: the order + name truncate, the prefix and the status
          chip keep their shape (they used to wrap to three lines at 390 px). */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <p className="shrink-0 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-400">{prefix}</p>
        <h2 translate="no" className="notranslate min-w-0 truncate text-[14px] font-semibold text-gray-900">
          {orderNumber}{customerName ? ` · ${customerName}` : ''}
        </h2>
        {statusStyle && (
          <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-[3px] text-[11px] font-semibold ${statusStyle.bg} ${statusStyle.text}`}>
            <span className={`h-[6px] w-[6px] rounded-full ${statusStyle.dot}`} />
            {statusLabel}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {trackingUrl && <CopyTrackingLink url={trackingUrl} />}
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Show map' : 'Hide map'}
            title={collapsed ? 'Show map' : 'Hide map'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition-colors hover:border-gray-300 hover:bg-gray-50"
          >
            <svg
              className={`h-4 w-4 transition-transform ${collapsed ? '' : 'rotate-180'}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        )}
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            title="Expand map"
            aria-label="Expand map"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-medium text-gray-600 hover:bg-gray-50"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
            </svg>
            Expand
          </button>
        )}
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            title="Collapse"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-medium text-gray-600 hover:bg-gray-50"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9 3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5 5.25 5.25" />
            </svg>
            Collapse
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-medium text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            Close
          </button>
        )}
      </div>
    </div>
  );
};

export default TrackingHeader;
