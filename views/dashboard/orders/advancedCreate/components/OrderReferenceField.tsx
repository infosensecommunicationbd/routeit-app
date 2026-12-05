import React from 'react';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { labelClass, helperTextClass, helperErrorTextClass } from '../constants';
import { InfoHint } from './InfoHint';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Order ID strip — the read-only auto-allocated reference with a
// prefix-locked editable suffix behind "Use a custom ID". Merchant-only:
// ItemsStep renders this strictly behind its !isCustomerMode gate, so the
// customer wizard never gains an order-number input.
export const OrderReferenceField: React.FC<{
  reference: WizardGroups['reference'];
  isEditMode: boolean;
}> = ({ reference, isEditMode }) => {
  const {
    refId, setRefId,
    refIdServerError, setRefIdServerError,
    showCustomRef, setShowCustomRef,
    prefixStem, liveOrderNumbers, originalRefId,
  } = reference;
  return (
    <div className={`rounded-xl border border-gray-200 bg-gray-50/60 dark:border-slate-700 dark:bg-slate-900/30 ${showCustomRef ? 'p-3.5' : 'px-3.5 py-2.5'}`}>
      {(() => {
        // Order ID is now an input group: the merchant
        // cannot edit the per-merchant prefix
        // (`#alex-`), only the reference suffix. The
        // prefix is locked to whatever the backend
        // allocated as `tenants.code` so every order
        // under this merchant shares the same
        // visual stem.
        const prefixDisplay = prefixStem;
        const suffixValue = refId.startsWith(prefixDisplay)
          ? refId.slice(prefixDisplay.length)
          // Fallback for a value that doesn't lead with the
          // current stem (e.g. a mid-flow session swap):
          // strip everything up to the dash that precedes
          // the trailing digits, so the suffix box shows
          // just the sequence — never a duplicated prefix
          // and never a dropped middle segment.
          : refId.replace(/^#.*-(?=\d)/, '').replace(/^#/, '');
        const hasError = !!refIdServerError
          || (liveOrderNumbers.has(refId.trim().toLowerCase()) && refId.trim().toLowerCase() !== originalRefId.trim().toLowerCase());
        const handleSuffixChange = (value: string) => {
          setRefId(`${prefixDisplay}${value}`);
          // A keystroke clears any stale server-side
          // duplicate error so the merchant sees the
          // form react to their edits.
          if (refIdServerError) setRefIdServerError(null);
        };
        // Close the editable suffix back to read-only.
        // When creating, drop any typed reference and fall
        // back to the auto-allocated number (the mount effect
        // re-fetches the next sequential when refId is
        // cleared). When editing, there's no auto-allocation
        // to fall back to, so revert to the order's existing
        // reference instead of blanking it.
        const closeCustom = () => {
          setRefId(isEditMode ? originalRefId : '');
          setRefIdServerError(null);
          setShowCustomRef(false);
        };

        if (!showCustomRef) {
          // De-emphasized one-line bar: the auto-allocated ID is
          // rarely edited, so it sits as a slim secondary strip
          // above the items card rather than a full section. The
          // "shown on invoices/labels/reports" context that used
          // to be the card's InfoHint now lives in the tooltip.
          return (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
              <div className="flex min-w-0 items-center gap-2">
                <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-gray-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 7h.01M7 3h5a2 2 0 011.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
                </svg>
                <span className="shrink-0 text-[12px] font-medium text-gray-500 dark:text-slate-400">Order ID</span>
                <span data-no-sentence-case="true" title={refId.trim() || undefined} className="truncate text-[13.5px] font-semibold leading-5 text-gray-900 dark:text-slate-100">
                  {refId.trim() || 'Auto-generated'}
                </span>
                <InfoHint text={isEditMode
                  ? "This order's reference. Shown on invoices, labels, and reports."
                  : 'Auto-generated as the next sequential number for your merchant code. Shown on invoices, labels, and reports.'} />
              </div>
              <button
                type="button"
                onClick={() => setShowCustomRef(true)}
                className="shrink-0 text-[12px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] dark:text-blue-300 dark:hover:text-blue-200"
              >
                Use a custom ID
              </button>
            </div>
          );
        }

        return (
          <div>
            <label className={labelClass}>Order ID<RequiredMark /></label>
            <div
              className={`flex min-h-[40px] items-center overflow-hidden rounded-lg border bg-white transition-all dark:bg-slate-800 ${
                hasError
                  ? 'border-red-300 focus-within:border-red-400 focus-within:ring-2 focus-within:ring-red-200'
                  : 'border-gray-200 focus-within:border-[#2548AB]/40 focus-within:ring-2 focus-within:ring-[#2548AB]/20 dark:border-slate-600'
              }`}
            >
              <div
                // Opt out of the global sentence-case
                // pass so the merchant code stays
                // verbatim lowercase (`#alca-`, not the
                // sentence-cased `#Alca-`).
                data-no-sentence-case="true"
                className="flex shrink-0 items-center border-r border-gray-200 bg-gray-50 px-3 text-[15px] font-semibold leading-5 text-gray-600 select-none dark:border-slate-600 dark:bg-slate-900/60 dark:text-slate-300"
                aria-label="Order ID prefix (auto-set by your merchant code)"
                title="This prefix comes from your merchant code and can't be changed."
              >
                {prefixDisplay}
              </div>
              <input
                type="text"
                value={suffixValue}
                onChange={(e) => handleSuffixChange(e.target.value)}
                placeholder="0001"
                aria-label="Custom order reference"
                autoFocus
                className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[15px] font-semibold leading-5 text-gray-900 placeholder:text-gray-500 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400"
              />
              {/* Toggle back to the auto-allocated number — lives
                  inside the field, mirroring the "Use a custom ID"
                  affordance on the read-only state. */}
              <button
                type="button"
                onClick={closeCustom}
                className="shrink-0 whitespace-nowrap border-l border-gray-200 px-3 text-[12px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] dark:border-slate-600 dark:text-blue-300 dark:hover:text-blue-200"
              >
                {isEditMode ? 'Cancel' : 'Use auto-generated ID'}
              </button>
            </div>
            {refIdServerError ? (
              <p className={helperErrorTextClass}>{refIdServerError}</p>
            ) : (liveOrderNumbers.has(refId.trim().toLowerCase()) && refId.trim().toLowerCase() !== originalRefId.trim().toLowerCase()) ? (
              <p className={helperErrorTextClass}>This order reference already exists.</p>
            ) : (
              <p className={helperTextClass}>Prefix is set from your merchant code - edit just the suffix to use a custom reference.</p>
            )}
          </div>
        );
      })()}

    </div>
  );
};

export default OrderReferenceField;
