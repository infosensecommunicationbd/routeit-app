import React from 'react';
import TagSelector from '../../../../../components/common/TagSelector';
import { inputClass, labelClass } from '../constants';

interface OptionalDetailsSectionProps {
  showOptionalDetails: boolean;
  setShowOptionalDetails: (updater: (v: boolean) => boolean) => void;
  dateOfBirth: string;
  setDateOfBirth: (v: string) => void;
  tagsRaw: string;
  setTagsRaw: (v: string) => void;
}

const OptionalDetailsSection: React.FC<OptionalDetailsSectionProps> = ({
  showOptionalDetails, setShowOptionalDetails,
  dateOfBirth, setDateOfBirth,
  tagsRaw, setTagsRaw,
}) => (
  <div className="border-t border-gray-100 pt-4">
    <button
      type="button"
      onClick={() => setShowOptionalDetails((v) => !v)}
      className="w-full flex items-center justify-between gap-3 text-left"
      aria-expanded={showOptionalDetails}
    >
      <div className="flex items-center gap-2">
        <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
        </svg>
        <span className="text-[12px] font-semibold text-gray-900">Optional details</span>
        <span className="text-[10px] text-gray-400 font-normal">Birthday and tags</span>
      </div>
      <svg
        className={`w-3 h-3 text-gray-400 transition-transform ${showOptionalDetails ? 'rotate-180' : ''}`}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </button>

    {showOptionalDetails && (
      <div className="mt-3 space-y-3">
        {/* Date of birth — native date input + max=today gives the merchant
            free locale-correct calendar UX without owning a date-picker. */}
        <div>
          <label className={labelClass}>Date of birth</label>
          <input
            type="date"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            max={new Date().toISOString().slice(0, 10)}
            className={inputClass}
          />
          <p className="mt-1 text-[10px] text-gray-400">For birthday offers - leave blank if not shared.</p>
        </div>

        {/* Tags — the same chip picker as the Add-order wizard (shared
            TagSelector + tag catalog). Stored as a comma string (tagsRaw) so
            the existing submit path is unchanged. These prefill a new order. */}
        <div>
          <label className={labelClass}>Tags</label>
          <TagSelector
            selected={tagsRaw.split(',').map((t) => t.trim()).filter(Boolean)}
            onChange={(next) => setTagsRaw(next.join(', '))}
            inputClass={inputClass}
          />
          <p className="mt-1 text-[10px] text-gray-400">Prefilled into a new order you create for this customer.</p>
        </div>

      </div>
    )}
  </div>
);

export default OptionalDetailsSection;
