import React, { useState } from 'react';

interface SaveAddressRowProps {
  /** Whether the current custom address has enough to save (a street line
   *  or a dropped pin). The label is validated locally. */
  canSave: boolean;
  /** Persist the address under `label`. Resolves on success; rejects with a
   *  message that's surfaced inline. The parent anchors the section to the
   *  newly saved address on success, so this row typically unmounts then. */
  onSave: (label: string) => Promise<void>;
  /** Label copy for the input — defaults to the customer wording. The
   *  merchant Add Order flow saves into the *selected customer's* book, so
   *  it overrides this to "Save to customer's address book". */
  title?: string;
}

/**
 * Inline "Save this address" affordance shown beneath the AddressInput in
 * the create-order wizards' custom-address mode. Lets the user name a
 * one-off address and add it to an address book for next time — persisted
 * immediately by the parent through `onSave` (the customer flow saves to
 * the signed-in customer's book; the merchant flow to the selected
 * customer's). Shared by the customer Pickup/Drop off cards and the
 * merchant AddressSection.
 */
export const SaveAddressRow: React.FC<SaveAddressRowProps> = ({
  canSave,
  onSave,
  title = 'Save this address for later (optional)',
}) => {
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const ready = canSave && label.trim().length > 0 && !saving;

  const handleSave = async () => {
    if (!ready) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(label.trim());
      setLabel('');
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this address.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full min-w-0 px-3 py-2 bg-white border border-gray-200 rounded-xl text-[12px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40 transition-all dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';

  return (
    <div className="mt-3 rounded-xl border border-dashed border-gray-300 p-3 dark:border-slate-600">
      <label className="block text-[11px] font-semibold text-gray-700 mb-1.5 uppercase tracking-wide dark:text-slate-300">
        {title}
      </label>
      <div className="flex items-stretch gap-2">
        <input
          type="text"
          value={label}
          onChange={(e) => { setLabel(e.target.value); setSaved(false); }}
          placeholder="Home, Work, Mom's place…"
          className={`${inputClass} flex-1`}
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={!ready}
          className="shrink-0 rounded-xl bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      {!canSave && (
        <p className="mt-1.5 text-[11px] text-gray-400">Enter an address or pin it on the map first.</p>
      )}
      {error && <p className="mt-1.5 text-[11px] text-rose-600">{error}</p>}
      {saved && !error && <p className="mt-1.5 text-[11px] text-emerald-600">Saved to the address book.</p>}
    </div>
  );
};

export default SaveAddressRow;
