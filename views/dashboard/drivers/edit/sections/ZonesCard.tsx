import React from 'react';
import { INPUT_CLS } from './constants';

interface ZonesCardProps {
  zones: string[];
  newZone: string;
  availableZones: string[];
  onNewZoneChange: (v: string) => void;
  onAddZone: () => void;
  onRemoveZone: (zone: string) => void;
}

const ZonesCard: React.FC<ZonesCardProps> = ({
  zones,
  newZone,
  availableZones,
  onNewZoneChange,
  onAddZone,
  onRemoveZone,
}) => {
  const unattachedZones = availableZones.filter((z) => !zones.includes(z));

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h2 className="text-[13px] font-semibold text-gray-900">Assigned zones</h2>
        <p className="text-[11px] text-gray-500 mt-0.5">Areas this driver is allowed to deliver in.</p>
      </div>
      <div className="p-5 space-y-3">
        {zones.length === 0 ? (
          <p className="text-[12px] text-gray-400 italic">No zones assigned yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {zones.map((zone) => (
              <span key={zone} className="inline-flex items-center gap-1.5 text-[11px] bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg font-medium border border-blue-100">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /></svg>
                {zone}
                <button onClick={() => onRemoveZone(zone)} aria-label={`Remove ${zone}`} className="ml-0.5 text-blue-400 hover:text-red-500 transition-colors">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </span>
            ))}
          </div>
        )}

        {unattachedZones.length > 0 && (
          <div className="flex gap-2">
            <select
              value={availableZones.includes(newZone) ? newZone : ''}
              onChange={(e) => onNewZoneChange(e.target.value)}
              className={`${INPUT_CLS} cursor-pointer`}
            >
              <option value="">Pick from your delivery zones...</option>
              {unattachedZones.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
            <button
              type="button"
              onClick={onAddZone}
              disabled={!newZone.trim() || zones.includes(newZone.trim()) || !availableZones.includes(newZone.trim())}
              className="shrink-0 px-3 py-2 text-[11px] font-semibold bg-[#2548AB] text-white rounded-lg hover:bg-[#1e3d8f] transition-colors disabled:opacity-50"
            >
              Add
            </button>
          </div>
        )}

        <div className="flex gap-2">
          <input
            value={availableZones.includes(newZone) ? '' : newZone}
            onChange={(e) => onNewZoneChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAddZone();
              }
            }}
            placeholder="Or type a custom zone (e.g. Downtown)"
            className={INPUT_CLS}
          />
          <button
            type="button"
            onClick={onAddZone}
            disabled={!newZone.trim() || zones.includes(newZone.trim()) || availableZones.includes(newZone.trim())}
            className="shrink-0 px-3 py-2 text-[11px] font-semibold bg-[#2548AB] text-white rounded-lg hover:bg-[#1e3d8f] transition-colors disabled:opacity-50"
          >
            Add
          </button>
        </div>

        {availableZones.length === 0 && (
          <p className="text-[10px] text-gray-400 italic">
            Tip: define zones in Settings, Delivery pricing, Zones so the picker has options.
          </p>
        )}
      </div>
    </div>
  );
};

export default ZonesCard;
