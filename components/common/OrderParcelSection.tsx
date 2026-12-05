import React from 'react';
import { HANDLING_OPTIONS } from './tagCatalog';

/** Shared "Parcel details" block. Promoted verbatim from the merchant order
 *  detail (`views/dashboard/orders/dialogs/orderDetail/components/ParcelSection.tsx`)
 *  so the merchant and the customer order-details pages render the same
 *  markup from the same source. Props are primitives on purpose — the
 *  customer payload has no `DummyOrder`, it carries `package_details`. */
export interface OrderParcelSectionProps {
  /** Weight in kilograms. Tile hidden when missing or <= 0. */
  weightKg?: number | null;
  /** Dimensions in centimetres. The three tiles render together as soon as
   *  ANY of the three is > 0, matching the merchant's OR gate. */
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  /** Volume in litres. Tile hidden when missing or <= 0. */
  volumeL?: number | null;
  packageType?: string | null;
  /** Backend handling codes (`fragile`, `keep_upright`, …). */
  handling?: string[] | null;
  /** OFF by default so the merchant keeps its current behaviour (the heading
   *  renders whenever a parcel record exists, even if every field is empty).
   *  Opt in to drop the whole section when there is nothing to show. */
  hideWhenEmpty?: boolean;
}

/** Labels come from the single tag vocabulary (`components/common/tagCatalog`),
 *  not a second hand-written map. The four built-in codes resolve to the same
 *  strings the merchant printed before; unknown codes keep the merchant's
 *  underscore-to-space fallback. */
const HANDLING_LABELS: Record<string, string> = Object.fromEntries(
  HANDLING_OPTIONS.map((h) => [h.value, h.label]),
);

const numOrZero = (value: number | null | undefined): number => (typeof value === 'number' ? value : 0);

export const OrderParcelSection: React.FC<OrderParcelSectionProps> = ({
  weightKg,
  lengthCm,
  widthCm,
  heightCm,
  volumeL,
  packageType,
  handling,
  hideWhenEmpty = false,
}) => {
  const hasWeight = numOrZero(weightKg) > 0;
  const hasDims = numOrZero(lengthCm) > 0 || numOrZero(widthCm) > 0 || numOrZero(heightCm) > 0;
  const hasVolume = typeof volumeL === 'number' && volumeL > 0;
  const hasMeta = Boolean(packageType);
  const hasHandling = Boolean(handling && handling.length > 0);
  if (hideWhenEmpty && !hasWeight && !hasDims && !hasVolume && !hasMeta && !hasHandling) return null;
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
        <h4 className="text-[13px] font-semibold text-gray-900">Parcel details</h4>
      </div>
      {(hasWeight || hasDims || hasVolume) && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {hasWeight && (
            <div className="bg-gray-50 rounded-xl p-3 text-center">
              <svg className="w-4 h-4 text-gray-400 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" /></svg>
              <p className="text-[12px] font-semibold text-gray-900">{numOrZero(weightKg)} kg</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Weight</p>
            </div>
          )}
          {hasDims && (
            <>
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <p className="text-[12px] font-semibold text-gray-900">{numOrZero(lengthCm)} cm</p>
                <p className="text-[10px] text-gray-400 mt-0.5">Length</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <p className="text-[12px] font-semibold text-gray-900">{numOrZero(widthCm)} cm</p>
                <p className="text-[10px] text-gray-400 mt-0.5">Width</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <p className="text-[12px] font-semibold text-gray-900">{numOrZero(heightCm)} cm</p>
                <p className="text-[10px] text-gray-400 mt-0.5">Height</p>
              </div>
            </>
          )}
          {hasVolume && (
            <div className="bg-gray-50 rounded-xl p-3 text-center">
              <p className="text-[12px] font-semibold text-gray-900">{volumeL} L</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Volume</p>
            </div>
          )}
        </div>
      )}
      {/* Metadata row — hidden when the package type is unset so the
          section stays compact for orders that only collected dimensions. */}
      {hasMeta && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-[10px] text-gray-400 mb-0.5">Package type</p>
            <p className="text-[12px] font-semibold text-gray-900 capitalize">{packageType!.replace(/_/g, ' ')}</p>
          </div>
        </div>
      )}
      {/* Handling badges — surfaces fragile / keep upright / temp
          sensitive / no stack as colored chips so the driver gets a
          visible operational signal beyond the icon-less dimensions. */}
      {handling && handling.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {handling.map((code) => (
            <span
              key={code}
              className="inline-flex items-center rounded-full bg-amber-50 px-2 py-[2px] text-[10px] font-semibold text-amber-700"
            >
              {HANDLING_LABELS[code] ?? code.replace(/_/g, ' ')}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default OrderParcelSection;
