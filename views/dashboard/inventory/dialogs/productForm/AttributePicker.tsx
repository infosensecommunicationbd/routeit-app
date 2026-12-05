import React from 'react';
import type { ApiProductAttribute } from '../../../../../services/inventory';

interface AttributePickerProps {
  /** The tenant's active attributes. Empty renders the hint (or nothing). */
  attributes: ApiProductAttribute[];
  /** Currently attached value ids across every attribute. */
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  /** Denser type + spacing for the variant card, which is already busy. */
  compact?: boolean;
  /** Shown instead of the picker when the merchant has no attributes yet.
   *  Omit to render nothing at all. */
  emptyHint?: React.ReactNode;
}

/**
 * Toggleable value chips, grouped by attribute.
 *
 * Chips rather than a dropdown because the whole vocabulary is short and
 * merchant-defined — seeing "Red Black Silver" at a glance is the point, and
 * a select would hide it behind a click. Multiple values of the same
 * attribute are allowed (a multipack really is both Vanilla and Mango), so
 * these are toggles, not radio buttons.
 */
export const AttributePicker: React.FC<AttributePickerProps> = ({
  attributes,
  selectedIds,
  onChange,
  compact = false,
  emptyHint,
}) => {
  if (attributes.length === 0) return emptyHint ? <>{emptyHint}</> : null;

  const selected = new Set(selectedIds);
  const toggle = (valueId: number) => {
    const next = new Set(selected);
    if (next.has(valueId)) next.delete(valueId); else next.add(valueId);
    onChange([...next]);
  };

  const labelCls = compact
    ? 'text-[11px] font-medium text-slate-600'
    : 'text-xs font-medium text-slate-700';

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      {attributes.map((attr) => (
        <div key={attr.id}>
          <p className={labelCls} data-no-sentence-case="true">{attr.name}</p>
          {attr.values.length === 0 ? (
            <p className="mt-1 text-[11px] text-slate-400">No values yet.</p>
          ) : (
            <div className="mt-1 flex flex-wrap gap-1.5" data-no-sentence-case="true">
              {attr.values.map((v) => {
                const on = selected.has(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(v.id)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      on
                        ? 'border-[#2548AB] bg-[#2548AB]/10 text-[#2548AB]'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {v.value}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
