import React from 'react';
import { InfoHint } from './InfoHint';

export interface InfoTileItem {
  label: string;
  /**
   * Tile body. `undefined` removes the tile entirely (see the filter below) —
   * that is how callers spread-gate optional rows without emitting blanks.
   */
  value?: React.ReactNode;
  /** Optional explainer rendered as an `InfoHint` bubble next to the value. */
  hint?: string;
}

interface InfoTileGridProps {
  items: InfoTileItem[];
  /**
   * Optional section heading. When provided the component renders the shared
   * "Order information" header row (info glyph + h3) above the grid, wrapped in
   * a bare <div> — byte-identical to the merchant order-detail section.
   * Omit it to render the grid on its own.
   */
  heading?: string;
}

/**
 * Shared 3-up information grid used by the order-detail surfaces.
 *
 * Primitive props only (no order type) so merchant and customer pages can both
 * feed it. The `value !== undefined` filter is load-bearing: callers build the
 * array with spread-gated entries and rely on undefined values disappearing.
 */
export const InfoTileGrid: React.FC<InfoTileGridProps> = ({ items, heading }) => {
  const grid = (
    <div className="grid grid-cols-3 gap-3">
      {items.filter(i => i.value !== undefined).map(item => (
        <div key={item.label} className="bg-gray-50 rounded-xl p-3">
          <p className="text-[11px] font-medium text-gray-500 tracking-wider mb-1">{item.label}</p>
          <p className="text-[12px] font-medium text-gray-900 flex items-center gap-1">
            {item.value}
            {item.hint && <InfoHint text={item.hint} />}
          </p>
        </div>
      ))}
    </div>
  );

  if (!heading) return grid;

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        <h3 className="text-[13px] font-semibold text-gray-900">{heading}</h3>
      </div>
      {grid}
    </div>
  );
};

export default InfoTileGrid;
