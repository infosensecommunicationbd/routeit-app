import React, { useEffect, useState } from 'react';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import { currencySymbol } from '../../../../utils/money';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import {
  fetchMerchantReferralSettings,
  updateMerchantReferralSettings,
  type ReferralSettings,
} from '../../../../services/referrals';

/**
 * Compact referral-program settings bar. Lives in the top-right of the Driver
 * payouts header (beside the tabs) on the Referrals tab. Self-contained: it
 * fetches and saves its own settings and shows an inline "Saved" state, so the
 * Referrals tab below stays purely stats + table.
 */
export const ReferralSettingsBar: React.FC = () => {
  const { currency } = useMerchantBrand();
  const [reward, setReward] = useState('25');
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchMerchantReferralSettings()
      .then((cfg: ReferralSettings) => {
        if (cancelled) return;
        setReward(String(cfg.reward_per_driver));
        setEnabled(cfg.enabled);
      })
      .catch(() => { /* keep defaults; a save still writes real values */ });
    return () => { cancelled = true; };
  }, []);

  const parsedReward = parseFloat(reward);
  // Blank / NaN / negative reward must NOT silently save as $0 — a $0 reward
  // disables payouts server-side. Block the save and flag the field instead.
  const rewardInvalid = reward.trim() === '' || Number.isNaN(parsedReward) || parsedReward < 0;

  const handleSave = async () => {
    if (rewardInvalid || saving) return;
    setSaving(true);
    try {
      const updated = await updateMerchantReferralSettings({ reward_per_driver: parsedReward, enabled });
      setReward(String(updated.reward_per_driver));
      setEnabled(updated.enabled);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      // Leave the form as-is so the merchant can retry.
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 rounded-xl border border-gray-100 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center gap-2">
        <label htmlFor="referral-reward" className="text-[11px] font-medium text-gray-500 dark:text-slate-400">Reward per driver</label>
        <div className={`flex items-center gap-1 rounded-lg border bg-gray-50 px-2 py-1.5 dark:bg-slate-900 ${rewardInvalid ? 'border-rose-300' : 'border-gray-200 dark:border-slate-700'}`}>
          <span className="text-[12px] font-semibold text-gray-500">{currencySymbol(currency)}</span>
          <input
            id="referral-reward"
            type="number"
            min={0}
            step={0.01}
            value={reward}
            onChange={(e) => setReward(e.target.value)}
            className="w-14 bg-transparent text-right text-[13px] font-semibold text-gray-900 focus:outline-none dark:text-white"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ToggleSwitch checked={enabled} onChange={setEnabled} label="Program enabled" />
        <span className="text-[11px] font-medium text-gray-500 dark:text-slate-400">Enabled</span>
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saving || rewardInvalid}
        className={`rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
          saved ? 'bg-emerald-600 text-white' : 'bg-[#2548AB] text-white hover:bg-[#1e3d8f]'
        } disabled:opacity-60`}
      >
        {saving ? 'Saving…' : saved ? 'Saved' : 'Save'}
      </button>

      {rewardInvalid && <p className="w-full text-right text-[10px] text-rose-600">Enter a reward of $0 or more.</p>}
    </div>
  );
};
