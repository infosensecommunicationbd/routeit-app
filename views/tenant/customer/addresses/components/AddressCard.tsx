import React from 'react';
import type { SavedAddress } from '../types';

interface AddressCardProps {
  addr: SavedAddress;
  onOpenDetail: (addr: SavedAddress) => void;
  onOpenMapView: (addr: SavedAddress) => void;
  onSetDefault: (id: number) => void;
  onDelete: (id: number) => void;
}

export const AddressCard: React.FC<AddressCardProps> = ({
  addr,
  onOpenDetail,
  onOpenMapView,
  onSetDefault,
  onDelete,
}) => {
  return (
    <article
      key={addr.id}
      // The whole card is intentionally NOT clickable — editing happens
      // only via the explicit Edit button below. The card-wide click was
      // too easy to trigger by accident (e.g. when reaching for the map
      // button), so it was removed.
      className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition-shadow duration-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-gray-900 dark:text-slate-100">{addr.label}</h3>
            {addr.isDefault && (
              <span className="dash-accent-chip rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                Default
              </span>
            )}
          </div>
          <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-slate-100">{addr.line1}</p>
          <p className="text-sm font-medium text-gray-600 dark:text-slate-300">{addr.city}</p>
          <p className="mt-1 text-xs font-medium text-gray-500 dark:text-slate-400">{addr.phone}</p>
        </div>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onOpenMapView(addr); }}
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-50 text-gray-400 transition-colors hover:bg-[#2548AB]/10 hover:text-[#2548AB] dark:bg-slate-800 dark:text-slate-400"
          aria-label={`View ${addr.label} on map`}
          title="View on map"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
        </button>
      </div>
      {/* Consistent action row across every card — default cards used
          to drop the Set-default / Delete buttons and leave Edit
          stretched across the whole row, which read as broken next
          to the non-default sibling card. Now every card renders
          Edit + a secondary slot (either "Default ✓" indicator for
          the default card, or "Set default" for the others) + an
          optional Delete on the right. */}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
        <button
          onClick={(e) => { e.stopPropagation(); onOpenDetail(addr); }}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-gray-300 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
          Edit
        </button>
        {addr.isDefault ? (
          <span
            className="dash-accent-chip inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
            title="This is your default delivery address"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
            Default
          </span>
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); onSetDefault(addr.id); }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-gray-300 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11.48 3.5a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.884a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" /></svg>
            Set default
          </button>
        )}
        {!addr.isDefault ? (
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(addr.id); }}
            className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400"
            aria-label="Move to trash"
            title="Move to trash"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        ) : (
          /* Empty placeholder so the grid columns stay aligned with the
             non-default cards — keeps every card the same shape even
             when delete is disabled. */
          <span className="w-9" />
        )}
      </div>
    </article>
  );
};
