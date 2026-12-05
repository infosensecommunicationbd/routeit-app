import React from 'react';
import { inputClass, labelClass, segmentedButtonClass, selectClass } from './tokens';
import { SelectChevron } from '../SelectChevron';

export type MeasurementMode = 'weight' | 'dimensions' | 'both';

/**
 * Shared, presentational package-details card used by BOTH the merchant
 * advanced create-order wizard and the customer add-order wizard so the two
 * flows render an identical Weight / Dimensions / package-type surface.
 *
 * It is deliberately state-free: every value + setter is a plain prop, and the
 * weight unit is typed as a string (the caller supplies `weightUnitOptions`),
 * so the component never reaches back into a wizard-specific constants/types
 * module. The merchant's "auto from items" affordances are optional props —
 * the customer wizard (whose items carry no weights) simply omits them.
 */
export const PackageDetailsCard: React.FC<{
  measurementMode: MeasurementMode;
  onMeasurementModeChange: (mode: MeasurementMode) => void;
  weightInput: string;
  onWeightInputChange: (value: string) => void;
  weightUnit: string;
  onWeightUnitChange: (unit: string) => void;
  weightUnitOptions: readonly string[];
  lengthCm: string;
  onLengthCmChange: (value: string) => void;
  widthCm: string;
  onWidthCmChange: (value: string) => void;
  heightCm: string;
  onHeightCmChange: (value: string) => void;
  packageType: string;
  onPackageTypeChange: (value: string) => void;
  /** Show the "· auto from items" hint on the Weight label (merchant only). */
  autoFromItems?: boolean;
  /** When provided, renders a "Reset to auto" link on the Weight row
   *  (merchant only — the customer wizard has no per-item weights). */
  onResetWeightToAuto?: () => void;
  /** Show the "· auto from items" hint on the Dimensions label (merchant only). */
  autoDimensionsFromItems?: boolean;
  /** When provided, renders a "Reset to auto" link on the Dimensions row
   *  (merchant only — the customer wizard has no per-item dimensions). */
  onResetDimensionsToAuto?: () => void;
}> = ({
  measurementMode,
  onMeasurementModeChange,
  weightInput,
  onWeightInputChange,
  weightUnit,
  onWeightUnitChange,
  weightUnitOptions,
  lengthCm,
  onLengthCmChange,
  widthCm,
  onWidthCmChange,
  heightCm,
  onHeightCmChange,
  packageType,
  onPackageTypeChange,
  autoFromItems = false,
  onResetWeightToAuto,
  autoDimensionsFromItems = false,
  onResetDimensionsToAuto,
}) => {
  return (
    <div className="mt-3 space-y-3 rounded-xl border border-gray-200 bg-gray-50/60 p-4 dark:border-slate-700 dark:bg-slate-900/40">
      <div className="flex items-center justify-between gap-2">
        <label className={`${labelClass} mb-0 block`}>Package details</label>
        {/* Segmented mode toggle — equal-width buttons, taller hit area,
            full-width on small screens so the active state is unmistakable. */}
        <div className="inline-flex w-full max-w-[280px] items-center rounded-lg bg-white p-1 ring-1 ring-gray-200 sm:w-auto dark:bg-slate-800 dark:ring-slate-600">
          {(['weight', 'dimensions', 'both'] as const).map((mode) => {
            const label = mode === 'weight' ? 'Weight' : mode === 'dimensions' ? 'Dimensions' : 'Both';
            const active = measurementMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onMeasurementModeChange(mode)}
                className={`${segmentedButtonClass} flex-1 ${
                  active
                    ? 'bg-[#2548AB] text-white shadow-sm dark:text-white'
                    : 'text-gray-500 hover:text-gray-800 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sizing inputs — full-width rows so each box is comfortable to read
          and tap. The unit suffix sits inside its own padded slot so the
          placeholder never collides with "kg"/"cm". */}
      <div className="space-y-2">
        {measurementMode !== 'dimensions' && (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className={`${labelClass} mb-0`}>
                Weight{autoFromItems ? <span className="ml-1.5 font-normal normal-case text-gray-400 dark:text-slate-500">· auto from items</span> : ''}
              </span>
              {onResetWeightToAuto && (
                <button
                  type="button"
                  onClick={onResetWeightToAuto}
                  className="shrink-0 text-[11px] font-medium normal-case text-[#2548AB] hover:text-[#1a3278] dark:text-blue-300"
                  title="Recalculate the weight from the added items"
                >
                  Reset to auto
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type="number" min={0} step="0.1"
                value={weightInput}
                onChange={(e) => onWeightInputChange(e.target.value)}
                placeholder="0.0"
                className={`${inputClass} pr-20`}
                aria-label={`Weight in ${weightUnit}`}
              />
              {/* Unit picker — native select styled as a pill inside the input.
                  Switching units is the caller's job (it converts the value). */}
              <select
                value={weightUnit}
                onChange={(e) => onWeightUnitChange(e.target.value)}
                aria-label="Weight unit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer appearance-none rounded-md bg-slate-100 py-1 pl-2 pr-6 text-[13px] font-semibold text-slate-600 hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
              >
                {weightUnitOptions.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
              <svg
                className="pointer-events-none absolute right-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        )}
        {measurementMode !== 'weight' && (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className={`${labelClass} mb-0`}>
                Dimensions (cm){autoDimensionsFromItems ? <span className="ml-1.5 font-normal normal-case text-gray-400 dark:text-slate-500">· auto from items</span> : ''}
              </span>
              {onResetDimensionsToAuto && (
                <button
                  type="button"
                  onClick={onResetDimensionsToAuto}
                  className="shrink-0 text-[11px] font-medium normal-case text-[#2548AB] hover:text-[#1a3278] dark:text-blue-300"
                  title="Recalculate the dimensions from the added items"
                >
                  Reset to auto
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="relative">
                <input
                  type="number" min={0} step="0.1"
                  value={lengthCm}
                  onChange={(e) => onLengthCmChange(e.target.value)}
                  placeholder="Length"
                  className={`${inputClass} pr-9`}
                  aria-label="Length in centimeters"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-slate-400 dark:text-slate-500">L</span>
              </div>
              <div className="relative">
                <input
                  type="number" min={0} step="0.1"
                  value={widthCm}
                  onChange={(e) => onWidthCmChange(e.target.value)}
                  placeholder="Width"
                  className={`${inputClass} pr-9`}
                  aria-label="Width in centimeters"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-slate-400 dark:text-slate-500">W</span>
              </div>
              <div className="relative">
                <input
                  type="number" min={0} step="0.1"
                  value={heightCm}
                  onChange={(e) => onHeightCmChange(e.target.value)}
                  placeholder="Height"
                  className={`${inputClass} pr-9`}
                  aria-label="Height in centimeters"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-slate-400 dark:text-slate-500">H</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Parcel metadata — package type. */}
      <div className="grid grid-cols-1 gap-2">
        <div className="relative">
          <select
            value={packageType}
            onChange={(e) => onPackageTypeChange(e.target.value)}
            className={selectClass}
          >
            <option value="">Package type</option>
            <option value="envelope">Envelope</option>
            <option value="small_box">Small box</option>
            <option value="large_box">Large box</option>
            <option value="bag">Bag</option>
            <option value="fragile">Fragile</option>
            <option value="food">Food</option>
            <option value="documents">Documents</option>
            <option value="electronics">Electronics</option>
          </select>
          <SelectChevron />
        </div>
      </div>

    </div>
  );
};

export default PackageDetailsCard;
