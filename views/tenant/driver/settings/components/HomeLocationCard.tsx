import React from 'react';
import AddressInput, { type AddressInputValue } from '../../../../../components/common/AddressInput';
import { isUsableCoordinate } from '../../../../../utils/coordinates';
import { DIRTY_RING_CLASS } from '../constants';
import EditingBadge from './EditingBadge';
import UnsavedReminder from './UnsavedReminder';
import ErrorBanner from './ErrorBanner';

/*
 * Home-address card — the saved location used as the route start and as the
 * map fallback when live GPS isn't available. Rendered on Settings > Profile
 * and as part of the verification flow's first step.
 */

interface Props {
  value: AddressInputValue;
  onChange: React.Dispatch<React.SetStateAction<AddressInputValue>>;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  onSave: () => void | Promise<void>;
  onDiscard: () => void;
}

const HomeLocationCard: React.FC<Props> = ({ value, onChange, dirty, saving, error, onSave, onDiscard }) => {
  // The "Your home location" requirement is met by the map pin, not the typed
  // street (routes and the map fallback need coordinates), so a saved address
  // without a pin left the step open with nothing saying why.
  const pinned = isUsableCoordinate(value.latitude, value.longitude);

  return (
    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${dirty ? DIRTY_RING_CLASS : ''}`}>
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-gray-900">Home location</h3>
            {dirty && <EditingBadge />}
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Used as your route starting point and as a map fallback when your GPS is off.
          </p>
        </div>
      </div>
      <div className="p-6 space-y-4">
        <AddressInput
          value={value}
          onChange={onChange}
          label="Home address"
          placeholder="Search your home address…"
          pinType="pickup"
          required
        />
        {!pinned && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800" role="status">
            Your home location needs a map pin. Pick your address from the search suggestions or use Pin on map, then save — a typed address on its own doesn't complete this step.
          </p>
        )}
        {error && <ErrorBanner message={error} />}
        {dirty && <UnsavedReminder />}
        <div className="flex items-center gap-2">
          <button
            onClick={() => void onSave()}
            disabled={saving}
            className="px-5 py-1.5 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save home address'}
          </button>
          {dirty && (
            <button
              onClick={onDiscard}
              disabled={saving}
              className="px-5 py-1.5 text-[12px] font-medium text-gray-700 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Discard
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default HomeLocationCard;
