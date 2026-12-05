import React from 'react';
import StripeModeCard from './components/StripeModeCard';
import StripeModeSwitch from './components/StripeModeSwitch';
import StripeWebhookSetup from './components/StripeWebhookSetup';
import { useStripeCredentials } from './hooks/useStripeCredentials';
import { cardClass } from './constants';

/**
 * The platform's Stripe keys, from the console.
 *
 * ## Why this page exists
 *
 * These three values used to live in `.env` on the server, which meant an SSH
 * session to change a key, a `config:clear` somebody always forgot, and no
 * record of who changed what. Now they are rows in the database, encrypted at
 * rest, and changing one takes effect on the next request.
 *
 * ## What it is careful about
 *
 * A saved key never comes back out — reads are masked, with the prefix kept
 * because `sk_live_` in the sandbox slot is the mistake worth catching. A key
 * is checked against Stripe before it is trusted, and the account it belongs
 * to is shown, so the wrong account's keys are caught here instead of at a
 * merchant's checkout.
 *
 * The `.env` values stay as a fallback and are never removed. If a row is
 * wrong, or unreadable because APP_KEY was rotated, an operator with SSH can
 * still get billing working — otherwise the only route to fix billing would
 * run through a console that billing state can lock.
 */
const AdminStripeKeysView: React.FC = () => {
  const {
    payload,
    loading,
    error,
    toast,
    busyMode,
    switching,
    fieldErrors,
    lastSwitch,
    save,
    verify,
    switchMode,
  } = useStripeCredentials();

  return (
    <div className="space-y-6">
      <header className={cardClass}>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Revenue</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">Stripe keys</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          The keys Routeit uses to charge merchants, and the switch between sandbox and live. Stored encrypted and
          never shown again after saving — change one here instead of editing the server.
        </p>
      </header>

      {toast && (
        <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-700">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className={`${cardClass} text-center text-sm text-slate-500`}>Loading the Stripe keys…</div>
      ) : !payload ? (
        <div className={`${cardClass} text-center text-sm text-slate-500`}>
          The Stripe keys could not be loaded.
        </div>
      ) : (
        <>
          {!payload.billing_enabled && (
            <div className="rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-[12px] font-medium leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-300">
              Subscription billing is switched off for this deployment, so these keys are not in use yet. The keys
              can be set up here in advance — billing itself is turned on server-side.
            </div>
          )}

          <StripeModeSwitch
            payload={payload}
            switching={switching}
            lastSwitch={lastSwitch}
            onSwitch={switchMode}
          />

          <StripeWebhookSetup webhookUrl={payload.webhook_url} />

          <StripeModeCard
            mode="test"
            slot={payload.modes.test}
            active={payload.mode === 'test'}
            busy={busyMode === 'test'}
            fieldErrors={fieldErrors.test ?? {}}
            onSave={save}
            onVerify={verify}
          />

          <StripeModeCard
            mode="live"
            slot={payload.modes.live}
            active={payload.mode === 'live'}
            busy={busyMode === 'live'}
            fieldErrors={fieldErrors.live ?? {}}
            onSave={save}
            onVerify={verify}
          />
        </>
      )}
    </div>
  );
};

export default AdminStripeKeysView;
