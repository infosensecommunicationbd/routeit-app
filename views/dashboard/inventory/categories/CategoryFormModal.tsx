import React, { useState } from 'react';
import ModalShell from '../../../../components/common/ModalShell';
import RequiredMark from '../../../../components/common/RequiredMark';
import type { ApiProductCategory } from '../../../../services/inventory';

interface Props {
  /** Category being renamed — null means create mode. */
  category: ApiProductCategory | null;
  /** Resolves true on success (the modal closes itself), false keeps it open. */
  onSubmit: (name: string) => Promise<boolean>;
  onClose: () => void;
  /** Failed-save message (e.g. a duplicate name). Shown here, inside the dialog:
   *  the page-level banner renders behind the overlay and was never seen. */
  error?: string | null;
}

/** Create / rename modal for product categories. */
export const CategoryFormModal: React.FC<Props> = ({ category, onSubmit, onClose, error }) => {
  const [name, setName] = useState(category?.name ?? '');
  const [isSaving, setIsSaving] = useState(false);

  const trimmed = name.trim();
  const canSave = trimmed.length > 0 && trimmed !== (category?.name ?? '');

  const handleSave = async () => {
    if (!canSave || isSaving) return;
    setIsSaving(true);
    const ok = await onSubmit(trimmed);
    setIsSaving(false);
    if (ok) onClose();
  };

  return (
    <ModalShell
      open
      title={category ? 'Rename category' : 'Add category'}
      maxWidthClass="max-w-sm"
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
            {isSaving ? 'Saving…' : category ? 'Save' : 'Add'}
          </button>
        </>
      }
    >
      <label className="block text-xs font-medium text-gray-600" htmlFor="category-name">
        Category name<RequiredMark />
      </label>
      <input
        id="category-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Category name"
        required
        autoFocus
        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleSave(); } }}
      />
      {error && (
        <p role="alert" className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
      )}
    </ModalShell>
  );
};
