import React, { useState } from 'react';
import ModalShell from '../../../../components/common/ModalShell';
import RequiredMark from '../../../../components/common/RequiredMark';
import type { ApiProductAttribute, AttributeValueInput } from '../../../../services/inventory';

interface Props {
  /** Attribute being edited — null means create mode. */
  attribute: ApiProductAttribute | null;
  /** Resolves true on success (the modal closes itself), false keeps it open. */
  onSubmit: (name: string, values: AttributeValueInput[]) => Promise<boolean>;
  onClose: () => void;
  /** Failed-save message, shown inside the dialog (the page banner sits behind the overlay). */
  error?: string | null;
}

/** A value row while it's being edited. `id` is present for values that
 *  already exist server-side — sending it back makes a rename a rename
 *  rather than a delete + create, which would detach every product tagged
 *  with the old value. */
type ValueRow = { key: string; id?: number; value: string };

let nextKey = 0;
const newRow = (value = '', id?: number): ValueRow => ({ key: `av_${++nextKey}`, id, value });

/**
 * Create / edit modal for a product attribute and its values.
 *
 * Values live here rather than behind a second dialog because "Color" with
 * no values is not a usable record — the merchant would have to save, reopen,
 * and add them. One form, one save.
 */
export const AttributeFormModal: React.FC<Props> = ({ attribute, onSubmit, onClose, error }) => {
  const [name, setName] = useState(attribute?.name ?? '');
  const [rows, setRows] = useState<ValueRow[]>(() =>
    attribute && attribute.values.length > 0
      ? attribute.values.map((v) => newRow(v.value, v.id))
      : [newRow()],
  );
  const [isSaving, setIsSaving] = useState(false);

  const trimmedName = name.trim();
  const filledValues = rows.filter((r) => r.value.trim() !== '');

  // Duplicate values are rejected server-side; catching them here means the
  // merchant sees which row is wrong instead of a banner naming one string.
  const duplicateKeys = (() => {
    const seen = new Map<string, string>();
    const dupes = new Set<string>();
    for (const r of filledValues) {
      const k = r.value.trim().toLowerCase();
      const first = seen.get(k);
      if (first) { dupes.add(r.key); dupes.add(first); } else seen.set(k, r.key);
    }
    return dupes;
  })();

  const canSave = trimmedName.length > 0 && filledValues.length > 0 && duplicateKeys.size === 0;

  const updateRow = (key: string, value: string) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, value } : r)));

  const removeRow = (key: string) =>
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : [newRow()]));

  const handleSave = async () => {
    if (!canSave || isSaving) return;
    setIsSaving(true);
    const ok = await onSubmit(
      trimmedName,
      filledValues.map((r) => (r.id ? { id: r.id, value: r.value.trim() } : r.value.trim())),
    );
    setIsSaving(false);
    if (ok) onClose();
  };

  return (
    <ModalShell
      open
      title={attribute ? 'Edit attribute' : 'Add attribute'}
      maxWidthClass="max-w-md"
      isBusy={isSaving}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave || isSaving}
            className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1e3d8f] disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : attribute ? 'Save' : 'Add'}
          </button>
        </>
      }
    >
      <label className="block text-xs font-medium text-gray-600" htmlFor="attribute-name">
        Attribute name<RequiredMark />
      </label>
      <input
        id="attribute-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Color, Size, Flavor"
        required
        autoFocus
        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
      />

      <div className="mt-4">
        <label className="block text-xs font-medium text-gray-600">
          Values<RequiredMark />
        </label>
        <p className="mt-0.5 text-[11px] text-gray-400">
          The choices this attribute offers — Red, Black, Silver. You assign them to products and variants.
        </p>

        <div className="mt-2 space-y-2">
          {rows.map((row, i) => (
            <div key={row.key}>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={row.value}
                  onChange={(e) => updateRow(row.key, e.target.value)}
                  placeholder={i === 0 ? 'e.g. Red' : 'Another value'}
                  className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                    duplicateKeys.has(row.key)
                      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
                      : 'border-gray-300 focus:border-[#2548AB] focus:ring-[#2548AB]/20'
                  }`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setRows((prev) => [...prev, newRow()]);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => removeRow(row.key)}
                  aria-label={`Remove value ${row.value || i + 1}`}
                  className="shrink-0 rounded-lg border border-gray-200 p-2 text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              {duplicateKeys.has(row.key) && (
                <p className="mt-1 text-[11px] text-rose-600">This value is already in the list.</p>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setRows((prev) => [...prev, newRow()])}
          className="mt-2 text-[12px] font-medium text-[#2548AB] hover:underline"
        >
          <span aria-hidden="true">+</span> <span>Add value</span>
        </button>

        {/* Removing a value is a real edit, not a cosmetic one — say so before
            they save rather than after products lose their tags. */}
        {attribute && filledValues.length < attribute.values.length && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-700">
            Removing a value also removes it from every product and variant using it.
          </p>
        )}

        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
        )}
      </div>
    </ModalShell>
  );
};
