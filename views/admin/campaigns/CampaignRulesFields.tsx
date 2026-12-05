import React from 'react';
import type { CampaignAudience, CampaignCountsOn, CampaignOption } from '../../../services/platformCampaigns';

interface CampaignRulesFieldsProps {
  audience: CampaignAudience;
  countsOn: CampaignCountsOn;
  audiences: CampaignOption<CampaignAudience>[];
  countsOnOptions: CampaignOption<CampaignCountsOn>[];
  /** A limit is set, so when a place counts actually matters. */
  hasLimit: boolean;
  /** Merchants already hold places, so the counting rule is fixed. */
  countsOnLocked: boolean;
  onAudienceChange: (value: CampaignAudience) => void;
  onCountsOnChange: (value: CampaignCountsOn) => void;
}

const legendClass = 'px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500';

/**
 * Who a campaign is for, and when one of its limited places is used up.
 *
 * The counting rule is the difference between "the first 20 to sign up" and
 * "the first 20 to pay": on the second, a place is reserved through the free
 * trial and handed back if the merchant leaves unpaid. It only means anything
 * with a limit, so without one it is explained rather than hidden, and once
 * merchants hold places it is locked — changing it then would reclassify
 * places they already have.
 */
export const CampaignRulesFields: React.FC<CampaignRulesFieldsProps> = ({
  audience,
  countsOn,
  audiences,
  countsOnOptions,
  hasLimit,
  countsOnLocked,
  onAudienceChange,
  onCountsOnChange,
}) => (
  <>
    <fieldset className="rounded-xl border border-slate-200 p-3">
      <legend className={legendClass}>Who can get it</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {audiences.map((option) => (
          <label
            key={option.value}
            className={`flex cursor-pointer flex-col rounded-lg border px-3 py-2 transition ${
              audience === option.value ? 'border-slate-900 bg-slate-50' : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span className="flex items-center gap-2 text-[13px] font-bold text-slate-800">
              <input
                type="radio"
                name="campaign-audience"
                value={option.value}
                checked={audience === option.value}
                onChange={() => onAudienceChange(option.value)}
              />
              {option.label}
            </span>
            {option.hint && <span className="mt-0.5 text-[11px] font-medium text-slate-500">{option.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>

    <fieldset className="rounded-xl border border-slate-200 p-3" disabled={countsOnLocked}>
      <legend className={legendClass}>When a place counts</legend>
      {!hasLimit && (
        <p className="mb-2 text-[12px] font-medium text-slate-500">
          Only matters with a limit on how many merchants can get it.
        </p>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {countsOnOptions.map((option) => (
          <label
            key={option.value}
            className={`flex flex-col rounded-lg border px-3 py-2 transition ${
              countsOnLocked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:bg-slate-50'
            } ${countsOn === option.value ? 'border-slate-900 bg-slate-50' : 'border-slate-200'}`}
          >
            <span className="flex items-center gap-2 text-[13px] font-bold text-slate-800">
              <input
                type="radio"
                name="campaign-counts-on"
                value={option.value}
                checked={countsOn === option.value}
                onChange={() => onCountsOnChange(option.value)}
              />
              {option.label}
            </span>
            {option.hint && <span className="mt-0.5 text-[11px] font-medium text-slate-500">{option.hint}</span>}
          </label>
        ))}
      </div>
      {countsOnLocked && (
        <p className="mt-2 text-[12px] font-semibold text-slate-500">
          Merchants already hold places, so this is fixed. Start a new campaign to count differently.
        </p>
      )}
    </fieldset>
  </>
);

export default CampaignRulesFields;
