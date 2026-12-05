import React from 'react';
import { INPUT_CLASS, LABEL_CLASS, DIRTY_RING_CLASS } from '../constants';
import type { AvailabilityState } from '../types';
import EditingBadge from './EditingBadge';
import UnsavedReminder from './UnsavedReminder';
import ErrorBanner from './ErrorBanner';
import ToggleRow from './ToggleRow';
import DriverPresenceToggle from '../../system/DriverPresenceToggle';
import { Chip } from '../../dashboardHome/shared/Chip';

interface Props {
  availability: AvailabilityState;
  setAvailability: React.Dispatch<React.SetStateAction<AvailabilityState>>;
  /** Merchant-assigned delivery zones from `/driver/me` — read-only here, the
   *  same list the merchant's driver detail shows under "Delivery zones". */
  assignedZones?: string[] | null;
  availabilityDirty: boolean;
  availabilitySaving: boolean;
  availabilityError: string | null;
  handleSaveAvailability: () => void | Promise<void>;
  discardAvailability: () => void;
}

const AvailabilityTab: React.FC<Props> = ({
  availability,
  setAvailability,
  assignedZones,
  availabilityDirty,
  availabilitySaving,
  availabilityError,
  handleSaveAvailability,
  discardAvailability,
}) => (
  <div className="space-y-6">
    {/* Deliberately its own card ahead of everything else, and deliberately
        NOT inside a card that carries the dirty ring: duty status is applied
        the moment it is flipped, while every other field on this tab is a
        draft until "Save". Putting it in with them would read as an unsaved
        change. Same shared control as the layout header. */}
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="text-[13px] font-semibold text-gray-900">Availability right now</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">Go offline to pause new deliveries without changing your working hours</p>
      </div>
      <div className="px-6 py-2">
        <DriverPresenceToggle variant="row" />
      </div>
    </div>

    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${availabilityDirty ? DIRTY_RING_CLASS : ''}`}>
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-gray-900">Working hours</h3>
            {availabilityDirty && <EditingBadge />}
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">Set the hours when you want to receive delivery assignments</p>
        </div>
      </div>
      <div className="p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className={LABEL_CLASS}>Start time</label>
            <input
              type="time"
              value={availability.workingHoursStart}
              onChange={(e) => setAvailability(a => ({ ...a, workingHoursStart: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>End time</label>
            <input
              type="time"
              value={availability.workingHoursEnd}
              onChange={(e) => setAvailability(a => ({ ...a, workingHoursEnd: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          {/* The merchant's assignment sits right above the driver's own wish
              list so the two zone ideas can't be confused: one is where they
              are cleared to deliver, the other is where they'd rather be. */}
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Assigned delivery zones</label>
            {(assignedZones ?? []).filter(Boolean).length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {(assignedZones ?? []).filter(Boolean).map((zone) => (
                  <Chip key={zone} tone="blue">{zone}</Chip>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-gray-400">No zones assigned yet</p>
            )}
            <p className="mt-1 text-[11px] text-gray-500">Set by your merchant — the areas you're cleared to deliver in.</p>
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Preferred zones</label>
            <input
              type="text"
              value={availability.preferredZones}
              onChange={(e) => setAvailability(a => ({ ...a, preferredZones: e.target.value }))}
              placeholder="Comma-separated zone names"
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </div>
    </div>

    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${availabilityDirty ? DIRTY_RING_CLASS : ''}`}>
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="text-[13px] font-semibold text-gray-900">Dispatch preferences</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">Control how jobs are matched to you</p>
      </div>
      <div className="p-6 divide-y divide-gray-100">
        <ToggleRow
          title="Auto-accept assignments"
          description="Automatically accept new deliveries that match your preferences"
          value={availability.autoAccept}
          onChange={(v) => setAvailability(a => ({ ...a, autoAccept: v }))}
        />
        <ToggleRow
          title="Voice navigation"
          description="Read turn-by-turn directions aloud"
          value={availability.voiceNavigation}
          onChange={(v) => setAvailability(a => ({ ...a, voiceNavigation: v }))}
        />
        <ToggleRow
          title="Share location when offline"
          description="Allow dispatch to see your last known location when you go offline"
          value={availability.shareOfflineLocation}
          onChange={(v) => setAvailability(a => ({ ...a, shareOfflineLocation: v }))}
        />

        <div className="py-3">
          <div className="flex items-center justify-between mb-2">
            <label className="text-[13px] font-semibold text-gray-900">Max delivery distance</label>
            <span className="text-[11px] font-semibold text-[#2548AB]">{availability.maxDistance} km</span>
          </div>
          <p className="text-[11px] text-gray-500 mb-3">Jobs farther than this will not be offered to you</p>
          <input
            type="range"
            min={1}
            max={50}
            step={1}
            value={availability.maxDistance}
            onChange={(e) => setAvailability(a => ({ ...a, maxDistance: parseInt(e.target.value, 10) }))}
            className="w-full h-1.5 appearance-none bg-gray-200 rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#2548AB] [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:cursor-pointer"
          />
          <div className="flex justify-between mt-1">
            <span className="text-[10px] text-gray-400">1 km</span>
            <span className="text-[10px] text-gray-400">50 km</span>
          </div>
        </div>
      </div>
    </div>

    <div className="space-y-2 pt-2">
      {availabilityError && <ErrorBanner message={availabilityError} />}
      {availabilityDirty && <UnsavedReminder />}
      <div className="flex items-center gap-3">
        <button
          onClick={() => void handleSaveAvailability()}
          disabled={availabilitySaving}
          className="px-6 py-2 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60"
        >
          {availabilitySaving ? 'Saving…' : 'Save'}
        </button>
        {availabilityDirty && (
          <button
            onClick={discardAvailability}
            disabled={availabilitySaving}
            className="px-6 py-2 text-[12px] font-medium text-gray-700 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Discard
          </button>
        )}
      </div>
    </div>
  </div>
);

export default AvailabilityTab;
