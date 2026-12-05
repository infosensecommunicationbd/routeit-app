import React, { useState } from 'react';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';

/**
 * Settings -> Business profile: "Reset all settings".
 *
 * One owner-only action that puts every preference back to the platform
 * default. It is deliberately explicit about the line it draws — what resets
 * and what stays — on the card and again in the confirmation, because "reset
 * everything" reads to some people as "wipe my account" and to others as
 * "just the toggles", and neither guess should be the one that costs them.
 *
 * The parent owns the request and the refresh (it has to remount the tabs and
 * drop the client caches); this component owns the warning and the error.
 */
interface Props {
  /** Performs the reset. A rejection keeps the dialog open with its message. */
  onReset: () => Promise<void>;
}

const RESETS = [
  'Branding: color, portal name, favicon, sender and support details',
  'Delivery rates, pricing strategy and delivery types',
  'Dispatch rules',
  'Notification preferences',
  'Phone login and verification channels',
  'Map provider',
  'Rewards program and driver referral reward',
  'Customer banner switch',
];

const STAYS = [
  'Business profile, logo, order and product-code prefixes',
  'Locations',
  'Team members and roles',
  'Custom domains',
  'Integration, MCP and OTP credentials',
  'WhatsApp and Telegram alert destinations',
  'Banners, reward catalog and discount codes',
  'Plan and billing',
];

export const ResetSettingsCard: React.FC<Props> = ({ onReset }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onReset();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset your settings. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-rose-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-rose-100 bg-rose-50/60">
        <h3 className="text-[13px] font-semibold text-rose-700">Reset all settings</h3>
        <p className="text-[11px] text-rose-700/80 mt-0.5">
          Put every preference back to the platform default. Your data and connections stay.
        </p>
      </div>
      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">What resets</p>
          <ul className="space-y-1 text-[12px] text-gray-700 list-disc pl-4">
            {RESETS.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">What stays</p>
          <ul className="space-y-1 text-[12px] text-gray-700 list-disc pl-4">
            {STAYS.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <div className="md:col-span-2 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={() => { setError(null); setOpen(true); }}
            className="px-4 py-2 text-[12px] font-semibold text-rose-700 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 transition-colors"
          >
            Reset all settings…
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={open}
        variant="danger"
        title="Reset all settings to default?"
        message={
          <>
            This cannot be undone. Branding, delivery rates, dispatch rules, notifications, phone login, map provider,
            rewards and the banner switch go back to their defaults for everyone on this account, and your customers
            see the change on their next visit.
            <span className="block mt-2">
              Locations, team, domains, integrations, banners, the reward catalog, discount codes and your plan are
              not touched.
            </span>
          </>
        }
        error={error}
        confirmLabel="Reset everything"
        isBusy={busy}
        onConfirm={() => { void confirm(); }}
        onCancel={() => { if (!busy) setOpen(false); }}
      />
    </div>
  );
};
