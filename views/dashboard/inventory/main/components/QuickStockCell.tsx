import React, { useState } from 'react';
import { adjustStock, type ApiProductVariant } from '../../../../../services/inventory';
import { useActiveBranch } from '../../../../../components/common/ActiveBranchProvider';

interface Props {
  variant: ApiProductVariant;
  disabled?: boolean;
  onSaved: () => void;
}

/**
 * Inline stock fix for the products table — for simple (single-variant)
 * products, the "In stock" number itself is the editor: click it, type
 * the counted quantity, save. No dialog round-trip for the most common
 * inventory task there is.
 *
 * Safety rails:
 * - Only active while a concrete branch is selected in the dashboard.
 *   In the all-branches view the number is a multi-branch total and no
 *   single branch owns it, so the cell stays read-only (the title says
 *   why) and the adjust dialog — which carries its own branch picker —
 *   is the path.
 * - The save journals a normal `adjusted` movement with reason
 *   "Quick stock fix", so the history shows exactly what happened.
 */
export const QuickStockCell: React.FC<Props> = ({ variant, disabled = false, onSaved }) => {
  const { activeLocationId, activeLocation } = useActiveBranch();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = activeLocationId == null
    ? variant.on_hand_quantity
    : (variant.stock_by_location?.find((s) => s.location_id === activeLocationId)?.on_hand_quantity ?? 0);

  const canEdit = !disabled && activeLocationId != null;

  const startEdit = () => {
    setValue(String(current));
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    const target = Number(value);
    if (!Number.isInteger(target) || target < 0) {
      setError('Whole number, 0 or more');
      return;
    }
    const delta = target - current;
    if (delta === 0) { setEditing(false); return; }
    setSaving(true);
    setError(null);
    try {
      await adjustStock(variant.id, {
        delta,
        type: 'adjusted',
        reason: 'Quick stock fix',
        notes: null,
        location_id: activeLocationId,
      });
      setEditing(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        disabled={!canEdit}
        onClick={startEdit}
        title={canEdit
          ? `Quick-fix the count at ${activeLocation?.name ?? 'this branch'}`
          : disabled ? undefined
          : 'Select a single branch above to quick-fix stock here — in the all-branches view, use Adjust stock from the row menu'}
        className={`group inline-flex items-center gap-1 font-medium ${canEdit ? 'text-gray-900 hover:text-[#2548AB]' : 'cursor-default text-gray-900'}`}
      >
        {current}
        {canEdit && (
          <svg className="h-3 w-3 text-gray-300 transition-colors group-hover:text-[#2548AB]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
          </svg>
        )}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-col gap-0.5">
      <span className="inline-flex items-center gap-1">
        <input
          type="number"
          min={0}
          step={1}
          value={value}
          autoFocus
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); void save(); }
            if (e.key === 'Escape') setEditing(false);
          }}
          className="w-20 rounded-md border border-[#2548AB] px-2 py-1 text-sm font-medium focus:outline-none focus:ring-1 focus:ring-[#2548AB]"
          aria-label={`New quantity for ${variant.sku}`}
        />
        <button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="rounded-md bg-[#2548AB] px-2 py-1 text-xs font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
        >
          {saving ? '…' : 'Save'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => setEditing(false)}
          className="rounded-md px-1.5 py-1 text-xs text-gray-500 hover:bg-gray-100"
        >
          Cancel
        </button>
      </span>
      {error && <span className="text-[11px] text-rose-600">{error}</span>}
    </span>
  );
};
