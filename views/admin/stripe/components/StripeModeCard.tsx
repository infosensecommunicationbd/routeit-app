import React from 'react';
import StripeKeyField from './StripeKeyField';
import { cardClass, errorTextClass } from '../constants';
import {
  describeReadiness,
  describeVerification,
  type SaveCredentialsInput,
  type StripeCredentialSlot,
  type StripeMode,
} from '../../../../services/platformStripeCredentials';

interface StripeModeCardProps {
  mode: StripeMode;
  slot: StripeCredentialSlot;
  /** Whether this is the mode the platform is currently using. */
  active: boolean;
  busy: boolean;
  fieldErrors: Record<string, string[]>;
  onSave: (mode: StripeMode, input: SaveCredentialsInput) => Promise<boolean>;
  onVerify: (mode: StripeMode) => void;
}

const COPY: Record<StripeMode, { title: string; blurb: string; dashboard: string }> = {
  test: {
    title: 'Sandbox keys',
    blurb: 'Test cards only. Nothing here moves real money, so this is where a new setup is proved out.',
    dashboard: 'Stripe dashboard → test mode → Developers → API keys',
  },
  live: {
    title: 'Live keys',
    blurb: 'Real cards, real money. Merchants are charged the moment this mode is switched on.',
    dashboard: 'Stripe dashboard → Developers → API keys',
  },
};

/**
 * One mode's three keys, with what is stored, whether it has been proved, and
 * what is still missing.
 *
 * Both modes are editable at once and stored side by side, so going live is
 * not a one-way door: the sandbox keys survive, and reproducing a bug there
 * later does not mean fetching them from Stripe again.
 */
const StripeModeCard: React.FC<StripeModeCardProps> = ({
  mode,
  slot,
  active,
  busy,
  fieldErrors,
  onSave,
  onVerify,
}) => {
  const [publishable, setPublishable] = React.useState('');
  const [secret, setSecret] = React.useState('');
  const [webhook, setWebhook] = React.useState('');

  const copy = COPY[mode];
  const readiness = describeReadiness(slot);
  const dirty = publishable.trim() !== '' || secret.trim() !== '' || webhook.trim() !== '';

  const handleSave = async () => {
    const saved = await onSave(mode, {
      publishable_key: publishable.trim(),
      secret_key: secret.trim(),
      webhook_secret: webhook.trim(),
    });

    // Cleared only on success. A refused save keeps what was typed, so an
    // admin can fix a truncated paste instead of starting over.
    if (saved) {
      setPublishable('');
      setSecret('');
      setWebhook('');
    }
  };

  return (
    <section className={cardClass}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{copy.title}</h3>
            {active && (
              <span className="rounded-full border border-[#2548AB]/20 bg-[#2548AB]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#2548AB]">
                In use
              </span>
            )}
          </div>
          <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-slate-600 dark:text-slate-400">{copy.blurb}</p>
        </div>

        <div className="text-right">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{describeVerification(slot)}</p>
          {slot.account_name && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Account: <span className="font-medium text-slate-700 dark:text-slate-200">{slot.account_name}</span>
            </p>
          )}
        </div>
      </header>

      {slot.last_verification_error && (
        <p className="mb-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300">
          {slot.last_verification_error}
        </p>
      )}

      {fieldErrors._form && <p className={`${errorTextClass} mb-3`}>{fieldErrors._form[0]}</p>}

      <div className="space-y-4">
        <StripeKeyField
          id={`${mode}-secret`}
          label="Secret key"
          secret
          current={slot.secret_key}
          value={secret}
          onChange={setSecret}
          placeholder={`sk_${mode}_…`}
          help={`From ${copy.dashboard}. Checked against Stripe before it is saved, and stored encrypted — it is never shown again.`}
          error={fieldErrors.secret_key?.[0]}
          disabled={busy}
        />

        <StripeKeyField
          id={`${mode}-publishable`}
          label="Publishable key"
          current={slot.publishable_key}
          value={publishable}
          onChange={setPublishable}
          placeholder={`pk_${mode}_…`}
          help="Safe to be public — it ships to the browser so customers can enter a card for a wallet top-up."
          error={fieldErrors.publishable_key?.[0]}
          disabled={busy}
        />

        <StripeKeyField
          id={`${mode}-webhook`}
          label="Webhook signing secret"
          secret
          current={slot.webhook_secret}
          value={webhook}
          onChange={setWebhook}
          placeholder="whsec_…"
          help="From the webhook endpoint's own page in Stripe, under “Signing secret”. Without it payments still go through, but plans never activate — nothing tells us the checkout finished."
          error={fieldErrors.webhook_secret?.[0]}
          disabled={busy}
        />
      </div>

      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        {readiness.ready ? (
          <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            Everything this mode needs is set.
          </p>
        ) : (
          <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
            Still needed: {readiness.missing.join(', ').toLowerCase()}
          </p>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onVerify(mode)}
            disabled={busy || !slot.has_secret_key}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Check with Stripe
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={busy || !dirty}
            className="rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#1d3a8c] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Save keys'}
          </button>
        </div>
      </footer>
    </section>
  );
};

export default StripeModeCard;
