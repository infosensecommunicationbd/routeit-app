import React, { useEffect } from 'react';
import type { AssignmentStatus, ServiceConfig } from './types';

interface AssignmentStatusOverlayProps {
  assignmentStatus: AssignmentStatus;
  /** Drives the class-based dark scope — the wizard reads the customer
   *  module's stored preference and forwards it so the overlay matches the
   *  rest of the flow (the shared shell scopes its own `.dark-mode` root, so
   *  this standalone overlay needs its own). */
  isDark?: boolean;
  currentService: ServiceConfig | null;
  /** Merchant-issued order number, set once the backend confirms the
   *  create call. Customers never edit this in the wizard, so showing it
   *  here is the first time they learn what their order is called. */
  orderNumber?: string | null;
  /** Human label for the chosen delivery time (e.g. "Wed, Jul 1 ·
   *  9:00 AM"). Shown on the `scheduled` confirmation state. */
  scheduledAtLabel?: string | null;
  /** True when this is a store-pickup order (customer collects at the
   *  store, no driver). Drives the transient "finding" subtitle so a
   *  pickup order never shows driver-dispatch copy — the terminal
   *  `store_pickup` state already has the correct no-delivery framing. */
  isStorePickup?: boolean;
  /** Dismiss the overlay manually. The order is already placed server-side by
   *  the time this overlay shows, so closing just stops the live assignment
   *  updates — the customer keeps tracking from their orders list. Wired for
   *  every state except the brief pre-create "finding" spinner. */
  onDismiss?: () => void;
}

const AssignmentStatusOverlay: React.FC<AssignmentStatusOverlayProps> = ({
  assignmentStatus,
  isDark = false,
  currentService,
  orderNumber,
  scheduledAtLabel,
  isStorePickup = false,
  onDismiss,
}) => {
  // Allow manual dismissal once the order exists (every state except the brief
  // pre-create "finding" spinner, where the create call is still in flight).
  const dismissible = !!onDismiss && assignmentStatus !== 'finding';
  useEffect(() => {
    if (!dismissible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dismissible, onDismiss]);
  const numberPill = orderNumber ? (
    <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1.5 dark:bg-slate-800">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">Order</span>
      <span className="text-[12px] font-bold text-gray-900 font-mono dark:text-slate-100">{orderNumber}</span>
    </div>
  ) : null;
  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm p-4 ${isDark ? 'dark-mode' : ''}`}
      onClick={dismissible ? (e) => { if (e.target === e.currentTarget) onDismiss?.(); } : undefined}
    >
      <div className="relative w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-2xl dark:bg-slate-900">
        {dismissible && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        {assignmentStatus === 'finding' && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2548AB]/10">
              <svg className="h-8 w-8 animate-spin text-[#2548AB]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
            <h3 className="mt-5 text-lg font-bold text-gray-900 dark:text-slate-100">Placing your order...</h3>
            <p className="mt-1.5 text-[13px] text-gray-500 dark:text-slate-400">
              {isStorePickup
                ? 'Sending your order to the store for collection.'
                : currentService?.routesTo === 'driver'
                  ? 'Confirming your order and arranging delivery.'
                  : 'Sending your order to the merchant team for review.'}
            </p>
          </>
        )}
        {assignmentStatus === 'placed' && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-900/20">
              <svg className="h-8 w-8 text-emerald-600 dark:text-emerald-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="mt-5 text-lg font-bold text-gray-900 dark:text-slate-100">Order placed</h3>
            <p className="mt-1.5 text-[13px] text-gray-500 dark:text-slate-400">
              We'll notify you as soon as a driver takes your order.
            </p>
            {numberPill}
            <p className="mt-3 text-[11px] text-gray-400 dark:text-slate-500">You can track it anytime from your orders list.</p>
          </>
        )}
        {assignmentStatus === 'scheduled' && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2548AB]/10">
              <svg className="h-8 w-8 text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="mt-5 text-lg font-bold text-gray-900 dark:text-slate-100">Order scheduled</h3>
            <p className="mt-1.5 text-[13px] text-gray-500 dark:text-slate-400">
              {scheduledAtLabel ? (
                <>We'll line up a driver for <span className="font-semibold text-gray-900 dark:text-slate-100">{scheduledAtLabel}</span>.</>
              ) : (
                "We'll line up a driver near your scheduled time."
              )}
            </p>
            {numberPill}
            <p className="mt-3 text-[11px] text-gray-400 dark:text-slate-500">You can track it from your orders list.</p>
          </>
        )}
        {assignmentStatus === 'store_pickup' && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-900/20">
              <svg className="h-8 w-8 text-emerald-600 dark:text-emerald-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 9l1-4h14l1 4M4 9v10a1 1 0 001 1h14a1 1 0 001-1V9M4 9h16M9 13h6" />
              </svg>
            </div>
            <h3 className="mt-5 text-lg font-bold text-gray-900 dark:text-slate-100">Order placed</h3>
            <p className="mt-1.5 text-[13px] text-gray-500 dark:text-slate-400">
              Your order will be prepared for collection at the store — no delivery needed.
            </p>
            {numberPill}
            <p className="mt-3 text-[11px] text-gray-400 dark:text-slate-500">We'll let you know when it's ready to collect.</p>
          </>
        )}
      </div>
    </div>
  );
};

export default AssignmentStatusOverlay;
