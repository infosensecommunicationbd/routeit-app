import React from 'react';
import { FIELD_LABEL_CLASS, FIELD_INPUT_CLASS, FIELD_ERROR_TEXT } from '../../inputSanitisers';
import type { FieldErrors, ManualItem } from '../types';

interface ManualItemsEditorProps {
  manualItems: ManualItem[];
  addManualItem: () => void;
  removeManualItem: (idx: number) => void;
  updateManualItem: (idx: number, patch: Partial<ManualItem>) => void;
  errors: FieldErrors;
}

export const ManualItemsEditor: React.FC<ManualItemsEditorProps> = ({
  manualItems,
  addManualItem,
  removeManualItem,
  updateManualItem,
  errors,
}) => (
  <div>
    <div className="flex items-center justify-between mb-1.5">
      <label className={FIELD_LABEL_CLASS}>Items</label>
      <button
        type="button"
        onClick={addManualItem}
        className="text-[11px] font-semibold text-[#2548AB] hover:underline"
      >
        + Add item
      </button>
    </div>
    <div className="space-y-2">
      {manualItems.map((it, idx) => (
        <div key={idx} className="grid grid-cols-12 gap-2 items-center">
          <input
            value={it.name}
            onChange={(e) => updateManualItem(idx, { name: e.target.value })}
            placeholder="Description"
            className={`${FIELD_INPUT_CLASS} col-span-6`}
          />
          <input
            type="number"
            min={1}
            step={1}
            value={it.quantity}
            onChange={(e) => updateManualItem(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
            placeholder="Qty"
            className={`${FIELD_INPUT_CLASS} col-span-2`}
          />
          <input
            type="number"
            min={0}
            step="any"
            value={it.price}
            onChange={(e) => updateManualItem(idx, { price: Math.max(0, Number(e.target.value) || 0) })}
            placeholder="Price"
            className={`${FIELD_INPUT_CLASS} col-span-3`}
          />
          <button
            type="button"
            onClick={() => removeManualItem(idx)}
            disabled={manualItems.length === 1}
            className="col-span-1 flex items-center justify-center text-gray-400 hover:text-rose-600 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Remove item"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}
    </div>
    {errors.items && <p className={FIELD_ERROR_TEXT}>{errors.items}</p>}
  </div>
);
