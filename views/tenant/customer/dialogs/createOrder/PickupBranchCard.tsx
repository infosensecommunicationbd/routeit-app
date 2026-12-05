import React from 'react';
import type { CoveringBranch } from '../../../../../services/orders';
import { CompactSectionHeader } from '../../../../../components/common/CompactSectionHeader';
import { SelectChevron } from '../../../../../components/common/SelectChevron';
import { LABEL_CLASS, SECTION_CARD_CLASS, SELECT_CLASS } from './constants';
import { isUsableCoordinate } from '../../../../../utils/coordinates';

interface PickupBranchCardProps {
  /** The selected branch (the order's fixed pickup origin). */
  branch: CoveringBranch;
  /** Every active branch — when there's more than one, a read-only "Pickup
   *  location" dropdown lets the customer switch stores. */
  branches: CoveringBranch[];
  selectedBranchId: number | null;
  onSelectBranch: (id: number) => void;
}

const pickupIcon = (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 21s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z" />
    <circle cx="12" cy="9" r="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
  </svg>
);

/**
 * Read-only pickup card. The order always ships FROM the selected branch — the
 * backend treats it as the authoritative pickup origin — so the address is not
 * editable. Multi-branch merchants get a "Pickup location" dropdown to switch
 * stores; the card then shows the chosen branch's name + address and a "Pinned"
 * chip when it carries coordinates.
 */
const PickupBranchCard: React.FC<PickupBranchCardProps> = ({ branch, branches, selectedBranchId, onSelectBranch }) => {
  // A branch stuck at 0,0 was never geocoded, so it doesn't get the "Pinned" chip.
  const hasCoords = isUsableCoordinate(branch.latitude, branch.longitude);
  // Only offer the store switcher when there's a real choice to make. The
  // address itself is never editable here — the customer only picks which
  // store the order ships from (mirrors the merchant "Pickup location"
  // dropdown, but read-only).
  const showStorePicker = branches.length > 1;
  // Collapsed by default once a store is resolved — the pickup is fixed, so the
  // card only needs to prove WHERE it is. "Change" opens the store picker,
  // mirroring the merchant pickup card's labelled toggle.
  const [expanded, setExpanded] = React.useState(false);
  const summaryLine = [branch.name || 'Store', branch.address].filter(Boolean).join(' · ');
  return (
    <div className={SECTION_CARD_CLASS}>
      {/* No required mark: this card shows where the order ships from, it is
          not a field — there is nothing here for the customer to fill in. */}
      <CompactSectionHeader
        title="Pickup"
        info="Your order is collected from this store."
        iconTone="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
        icon={pickupIcon}
        actions={
          showStorePicker ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[12px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/5"
            >
              {expanded ? 'Hide' : 'Change'}
              <svg className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          ) : undefined
        }
      />

      {/* Collapsed: one muted line proving which store the order ships from. */}
      {!expanded && (
        <p className="truncate text-[12px] text-gray-600 dark:text-slate-300" title={summaryLine}>
          {summaryLine}
        </p>
      )}

      {expanded && showStorePicker && (
        <div className="mb-3">
          <label className={LABEL_CLASS}>Pickup location</label>
          <div className="relative">
            <select
              value={selectedBranchId != null ? String(selectedBranchId) : ''}
              onChange={(event) => {
                const id = Number(event.target.value);
                if (Number.isFinite(id)) onSelectBranch(id);
              }}
              className={SELECT_CLASS}
            >
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name || 'Store'}{b.address ? ` - ${b.address}` : ''}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
        </div>
      )}

      {expanded && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-slate-600 dark:bg-slate-900/40">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">{branch.name || 'Store'}</p>
              {branch.address ? (
                <p className="text-[12px] text-gray-600 dark:text-slate-300">{branch.address}</p>
              ) : null}
            </div>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              hasCoords
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700/40 dark:bg-emerald-900/20 dark:text-emerald-300'
                : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
            }`}>
              {hasCoords ? 'Pinned' : 'Will be matched on map'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default PickupBranchCard;
