import React, { useEffect, useState } from 'react';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import {
  fetchMerchantLoyaltySettings,
  updateMerchantLoyaltySettings,
  type MerchantLoyaltySettings,
} from '../../../../services/loyalty';
import { orderStatusLabel } from '../../../../services/orderStatus';
import { earnRateCopy } from '../../../../services/loyaltyRate';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import { currencySymbol } from '../../../../utils/money';
import RewardCatalogSection from './rewards/RewardCatalogSection';
import PublicCodesSection from './rewards/PublicCodesSection';

/**
 * Merchant-facing rewards configuration. Lives in Settings as its own tab so
 * merchants can:
 *   - flip the rewards program on or off (master switch, saves immediately)
 *   - set the earn rate (rewards per $1)
 *   - exclude tax, tip, and delivery fee from the earnable subtotal
 *   - choose which order statuses earn rewards
 *   - set rewards / coupon expiry windows
 *   - author a reward catalog and public promo codes (managed lists below)
 *
 * Mirrors BannersTab's load + save feedback pattern: the master toggle
 * persists optimistically on click, the rest of the form saves on the
 * Save button and surfaces a success / error line.
 */

// The statuses a merchant can choose to award rewards on. Kept deliberately
// small — these two cover the common "earn on delivery" and "earn on pickup"
// cases without exposing the full lifecycle enum.
// Labels come from the canonical order-status vocabulary (services/orderStatus)
// so "Delivered" / "Picked up" here always match how the same status reads on
// every other surface; the backend keys stay lowercase.
const EARNING_STATUS_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'delivered', label: orderStatusLabel('delivered') },
  { key: 'picked_up', label: orderStatusLabel('picked_up') },
];

// Numeric fields are edited as strings so the inputs stay controlled while the
// merchant is mid-edit (empty, trailing decimal, etc.); coerced on save.
interface NumericDraft {
  points_per_dollar: string;
  spend_increment: string;
  points_expiry_days: string;
  coupon_expiry_days: string;
}

const toNumericDraft = (s: MerchantLoyaltySettings): NumericDraft => ({
  points_per_dollar: String(s.points_per_dollar),
  spend_increment: String(s.spend_increment),
  points_expiry_days: String(s.points_expiry_days),
  coupon_expiry_days: String(s.coupon_expiry_days),
});

const numberOr = (value: string, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

export const RewardsTab: React.FC = () => {
  // The earn rate is a money rule — the increment adornment and the preview
  // line render in the merchant's own currency, not a hardcoded "$".
  const { currency } = useMerchantBrand();
  const [settings, setSettings] = useState<MerchantLoyaltySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Master switch saves immediately (mirrors BannersTab); the rest of the form
  // is staged in `draft` and persisted via the Save button.
  const [enabledSaving, setEnabledSaving] = useState(false);
  // The master switch flips the whole program, so it waits for confirmation in
  // the shared ConfirmDialog before the mutation fires.
  const [confirmToggle, setConfirmToggle] = useState(false);
  const [numericDraft, setNumericDraft] = useState<NumericDraft | null>(null);
  const [excludeTax, setExcludeTax] = useState(false);
  const [excludeTip, setExcludeTip] = useState(false);
  const [excludeDeliveryFee, setExcludeDeliveryFee] = useState(false);
  const [earningStatuses, setEarningStatuses] = useState<string[]>(['delivered']);

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  // Drives the save-line color: green only when the last message reports success.
  const [saveOk, setSaveOk] = useState(false);

  const hydrate = (s: MerchantLoyaltySettings) => {
    setSettings(s);
    setNumericDraft(toNumericDraft(s));
    setExcludeTax(s.exclude_tax);
    setExcludeTip(s.exclude_tip);
    setExcludeDeliveryFee(s.exclude_delivery_fee);
    setEarningStatuses(s.earning_statuses.length > 0 ? s.earning_statuses : ['delivered']);
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchMerchantLoyaltySettings();
      hydrate(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load rewards settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const handleToggleEnabled = async () => {
    if (!settings) return;
    const next = !settings.enabled;
    setEnabledSaving(true);
    setSaveMsg('');
    setSaveOk(false);
    // Optimistic flip so the toggle feels instant; roll back on failure.
    setSettings((prev) => (prev ? { ...prev, enabled: next } : prev));
    try {
      const updated = await updateMerchantLoyaltySettings({ enabled: next });
      setSettings((prev) => (prev ? { ...prev, enabled: updated.enabled } : prev));
    } catch (e) {
      setSettings((prev) => (prev ? { ...prev, enabled: !next } : prev));
      setSaveMsg(e instanceof Error ? e.message : 'Failed to update rewards program');
      setSaveOk(false);
    } finally {
      setEnabledSaving(false);
    }
  };

  const toggleEarningStatus = (key: string) => {
    setEarningStatuses((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleSave = async () => {
    if (!settings || !numericDraft) return;
    if (earningStatuses.length === 0) {
      setSaveMsg('Select at least one order status that earns rewards.');
      setSaveOk(false);
      return;
    }
    setSaving(true);
    setSaveMsg('');
    setSaveOk(false);
    try {
      const patch: Partial<MerchantLoyaltySettings> = {
        points_per_dollar: numberOr(numericDraft.points_per_dollar, settings.points_per_dollar),
        spend_increment: Math.max(0.01, numberOr(numericDraft.spend_increment, settings.spend_increment)),
        points_expiry_days: numberOr(numericDraft.points_expiry_days, settings.points_expiry_days),
        coupon_expiry_days: numberOr(numericDraft.coupon_expiry_days, settings.coupon_expiry_days),
        exclude_tax: excludeTax,
        exclude_tip: excludeTip,
        exclude_delivery_fee: excludeDeliveryFee,
        earning_statuses: earningStatuses,
      };
      const updated = await updateMerchantLoyaltySettings(patch);
      hydrate(updated);
      setSaveMsg('Rewards settings saved successfully.');
      setSaveOk(true);
    } catch (e) {
      setSaveMsg(e instanceof Error ? e.message : 'Failed to save rewards settings');
      setSaveOk(false);
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all';
  const labelClass = 'block text-xs font-medium text-gray-700 mb-1.5 tracking-wide';
  // Same look as inputClass but fixed-width for the inline "N points per $X" row.
  const inlineNumberClass =
    'w-24 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all';

  return (
    <div className="space-y-6">
      {/* Master switch — collapses the whole rewards program with one click.
          Saves immediately, like the banners master switch. */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900">Rewards program</p>
          <p className="mt-0.5 text-xs text-gray-500">
            {settings?.enabled
              ? 'Customers earn and redeem rewards on their orders. Toggle off to pause the program.'
              : 'The program is off — customers do not earn or redeem rewards. Your configuration below stays saved.'}
          </p>
        </div>
        <ToggleSwitch
          checked={!!settings?.enabled}
          onChange={() => setConfirmToggle(true)}
          disabled={enabledSaving || loading || !settings}
          label="Rewards program"
        />
      </div>

      {loading && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-[12px] font-medium text-blue-700">
          Loading rewards settings...
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && settings?.enabled && numericDraft && (
        <>
          {/* Earning */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h4 className="text-sm font-semibold text-gray-900">Earning</h4>
              <p className="text-xs text-gray-500 mt-0.5">Set how many rewards customers earn for the amount they spend</p>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <label className={labelClass}>Rewards earned</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    // Fractional rates ("1 reward per $400" = 0.0025) are valid, so
                    // the stepper must not reject anything finer than a tenth.
                    step="any"
                    value={numericDraft.points_per_dollar}
                    onChange={(e) => setNumericDraft((d) => (d ? { ...d, points_per_dollar: e.target.value } : d))}
                    className={inlineNumberClass}
                    aria-label="Rewards earned"
                  />
                  <span className="text-sm text-gray-600">rewards per</span>
                  <span className="text-sm text-gray-600">{currencySymbol(currency)}</span>
                  <input
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={numericDraft.spend_increment}
                    onChange={(e) => setNumericDraft((d) => (d ? { ...d, spend_increment: e.target.value } : d))}
                    className={inlineNumberClass}
                    aria-label="Spend increment in dollars"
                  />
                  <span className="text-sm text-gray-600">spent</span>
                </div>
                {(() => {
                  const rate = Number(numericDraft.points_per_dollar);
                  const increment = Number(numericDraft.spend_increment);
                  if (!Number.isFinite(rate) || rate <= 0) {
                    return (
                      <p className="mt-1.5 text-[11px] text-gray-500">Set a rate above 0 to start rewarding customers.</p>
                    );
                  }
                  // Same sentence the customer reads on their Rewards page — one
                  // wording, one rounding rule, from services/loyaltyRate.
                  const inc = Number.isFinite(increment) && increment > 0 ? increment : 1;
                  return (
                    <p className="mt-1.5 text-[11px] text-gray-500">
                      <span>{earnRateCopy(rate, inc, currency).sentence}</span> <span>Customers see this on their rewards page.</span>
                    </p>
                  );
                })()}
              </div>

              <div>
                <p className={labelClass}>Order statuses that earn rewards</p>
                <div className="flex flex-wrap gap-4">
                  {EARNING_STATUS_OPTIONS.map((option) => (
                    <label key={option.key} className="inline-flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={earningStatuses.includes(option.key)}
                        onChange={() => toggleEarningStatus(option.key)}
                        className="h-4 w-4 rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <p className={labelClass}>Exclude from earnable total</p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                    <span className="text-sm text-gray-700">Tax</span>
                    <ToggleSwitch checked={excludeTax} onChange={setExcludeTax} label="Exclude tax from rewards" />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                    <span className="text-sm text-gray-700">Tip</span>
                    <ToggleSwitch checked={excludeTip} onChange={setExcludeTip} label="Exclude tip from rewards" />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                    <span className="text-sm text-gray-700">Delivery fee</span>
                    <ToggleSwitch checked={excludeDeliveryFee} onChange={setExcludeDeliveryFee} label="Exclude delivery fee from rewards" />
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-gray-500">Anything excluded here does not count toward the rewards a customer earns on an order.</p>
              </div>
            </div>
          </div>

          {/* Reward catalog + public codes — each manages its own data, loading,
              and add/edit/delete dialog. They only render while the program is on. */}
          <RewardCatalogSection />
          <PublicCodesSection />

          {/* Expiry */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h4 className="text-sm font-semibold text-gray-900">Expiry</h4>
              <p className="text-xs text-gray-500 mt-0.5">Control how long earned rewards and redeemed coupons stay valid</p>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Rewards expiry (days)</label>
                  <input
                    type="number"
                    min={0}
                    max={3650}
                    step="1"
                    value={numericDraft.points_expiry_days}
                    onChange={(e) => setNumericDraft((d) => (d ? { ...d, points_expiry_days: e.target.value } : d))}
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-gray-500">Set 0 for rewards that never expire.</p>
                </div>
                <div>
                  <label className={labelClass}>Coupon expiry (days)</label>
                  <input
                    type="number"
                    min={1}
                    step="1"
                    value={numericDraft.coupon_expiry_days}
                    onChange={(e) => setNumericDraft((d) => (d ? { ...d, coupon_expiry_days: e.target.value } : d))}
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-gray-500">How long a redeemed coupon stays usable.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Save */}
          <div className="flex items-center justify-end gap-3">
            {saveMsg && (
              <p className={`text-xs font-medium ${saveOk ? 'text-emerald-600' : 'text-red-600'}`}>
                {saveMsg}
              </p>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2.5 bg-[#2548AB] text-white text-xs font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save rewards settings'}
            </button>
          </div>
        </>
      )}

      {/* Surface the master-switch save error even when the config form is hidden. */}
      {!loading && !error && !settings?.enabled && saveMsg && (
        <p className="text-xs font-medium text-red-600">{saveMsg}</p>
      )}

      <ConfirmDialog
        open={confirmToggle}
        title={settings?.enabled ? 'Turn off the rewards program?' : 'Turn on the rewards program?'}
        message={settings?.enabled
          ? 'Customers stop earning and redeeming rewards immediately. Balances are kept.'
          : 'Customers start earning and redeeming rewards on their orders right away.'}
        confirmLabel={settings?.enabled ? 'Turn off' : 'Turn on'}
        variant={settings?.enabled ? 'danger' : 'primary'}
        onConfirm={() => { setConfirmToggle(false); void handleToggleEnabled(); }}
        onCancel={() => setConfirmToggle(false)}
      />
    </div>
  );
};

export default RewardsTab;
