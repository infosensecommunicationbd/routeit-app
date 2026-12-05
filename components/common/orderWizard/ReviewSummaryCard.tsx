import React from 'react';

/**
 * Shared "Order summary" card used by BOTH the merchant advanced create-order
 * wizard and the customer add-order wizard so the two review pages read as one
 * design. The outer shell is a rounded card with a tinted header strip; rows
 * are `ReviewSummaryRow`s stacked with hairline dividers. Each wizard fills the
 * rows with its own content (and keeps its own extras — the merchant's editable
 * fee + tags, the customer's coupon + receipt — outside this card).
 */
export const ReviewSummaryCard: React.FC<{
  title?: string;
  children: React.ReactNode;
}> = ({ title = 'Order summary', children }) => (
  <div className="overflow-hidden rounded-2xl border border-[#2548AB]/15 bg-white shadow-sm dark:border-[#2548AB]/25 dark:bg-slate-800/60">
    <div className="border-b border-[#2548AB]/10 bg-[#2548AB]/[0.04] px-5 py-3 dark:border-[#2548AB]/20 dark:bg-[#2548AB]/10">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#2548AB] dark:text-blue-300">{title}</p>
    </div>
    <div className="divide-y divide-gray-100 dark:divide-slate-700">{children}</div>
  </div>
);

/**
 * One section of `ReviewSummaryCard` — an uppercase label with an optional
 * inline "Edit" link (jumps back to the owning step), then the section body.
 */
export const ReviewSummaryRow: React.FC<{
  label: string;
  onEdit?: () => void;
  children: React.ReactNode;
}> = ({ label, onEdit, children }) => (
  <div className="px-5 py-4">
    <div className="mb-2 flex items-center justify-between gap-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">{label}</p>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="shrink-0 text-[11px] font-semibold text-[#2548AB] transition hover:text-[#1e3d8f] dark:text-blue-300 dark:hover:text-blue-200"
        >
          Edit
        </button>
      )}
    </div>
    {children}
  </div>
);

export default ReviewSummaryCard;
