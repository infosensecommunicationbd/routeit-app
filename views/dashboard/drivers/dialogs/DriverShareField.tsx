import React, { useState } from 'react';
import { clampDriverSharePercent, MAX_DRIVER_SHARE_PERCENT, MIN_DRIVER_SHARE_PERCENT } from '../../../../services/drivers';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import { formatMoney } from '../../../../utils/money';

/** The delivery fee the worked example prices, in major units. A round figure
 *  keeps the arithmetic readable at any share ("A $5.00 fee pays $4.00"). */
const EXAMPLE_FEE = 5;

interface DriverShareFieldProps {
  value: number;
  onChange: (percent: number) => void;
}

/**
 * Tenant-wide driver share of the delivery fee, as a whole percentage.
 *
 * The input is kept as a string while the merchant types so clearing the box
 * to retype doesn't snap to 0 under them; the committed value is clamped into
 * the server's 0-100 range on every change, so what the parent holds is always
 * something the API will accept.
 */
export const DriverShareField: React.FC<DriverShareFieldProps> = ({ value, onChange }) => {
  const { currency } = useMerchantBrand();
  const [draft, setDraft] = useState(String(value));

  const commit = (raw: string) => {
    setDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(parsed)) return;
    onChange(clampDriverSharePercent(parsed));
  };

  // Re-sync the box on blur so a cleared or out-of-range draft ("", "250")
  // visibly settles on the value that will actually be saved.
  const settle = () => setDraft(String(value));

  // Worked in cents with a floor, mirroring the backend's intdiv — the example
  // must show the cent the driver actually receives, not a rounded-up one.
  const exampleTake = Math.floor((EXAMPLE_FEE * 100 * value) / 100) / 100;

  return (
    <div className="p-3 rounded-lg bg-gray-50">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="driver-share-percent" className="text-[11px] font-semibold text-gray-900">
          Driver share of the delivery fee
        </label>
        <div className="flex items-center gap-1">
          <input
            id="driver-share-percent"
            type="number"
            inputMode="numeric"
            min={MIN_DRIVER_SHARE_PERCENT}
            max={MAX_DRIVER_SHARE_PERCENT}
            step={1}
            value={draft}
            onChange={(e) => commit(e.target.value)}
            onBlur={settle}
            className="w-16 px-2 py-1 text-[11px] text-right font-semibold text-gray-900 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/30"
          />
          <span className="text-[11px] font-semibold text-gray-500">%</span>
        </div>
      </div>
      <p className="text-[11px] text-gray-500 mt-1">
        Applies to the base, distance and weight fees. Tips always go to the driver in full.
      </p>
      <p className="text-[11px] text-gray-500 mt-0.5">
        A {formatMoney(EXAMPLE_FEE, currency)} delivery fee pays the driver{' '}
        <span className="font-semibold text-gray-700">
          {formatMoney(exampleTake, currency)}
        </span>
        .
      </p>
    </div>
  );
};
