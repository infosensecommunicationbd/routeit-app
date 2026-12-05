import React from 'react';
import TypedConfirmationField, { isConfirmationTyped } from '../../../../components/common/TypedConfirmationField';
import { cardClass, GO_LIVE_WORD } from '../constants';
import {
  describeReadiness,
  type ModeSwitchResult,
  type StripeCredentialsPayload,
  type StripeMode,
} from '../../../../services/platformStripeCredentials';

interface StripeModeSwitchProps {
  payload: StripeCredentialsPayload;
  switching: boolean;
  lastSwitch: ModeSwitchResult | null;
  onSwitch: (mode: StripeMode, confirm?: string) => Promise<boolean>;
}

/**
 * Sandbox or live, for the whole platform.
 *
 * ## Why switching is not a toggle
 *
 * Every `prod_`, `price_`, `cus_` and `sub_` the platform has stored belongs to
 * one Stripe account. Flipping the switch makes all of them meaningless at
 * once: the plan catalog is re-pushed into the newly selected account, and
 * merchants who subscribed in the mode being left have no subscription in this
 * one. They keep the access their record grants — they did not stop paying
 * because we changed keys — but nothing can be cancelled or repriced through
 * Stripe until they check out again.
 *
 * That is worth a sentence on screen and a typed word, not a toggle somebody
 * flicks while looking for something else.
 */
const StripeModeSwitch: React.FC<StripeModeSwitchProps> = ({ payload, switching, lastSwitch, onSwitch }) => {
  const [confirmWord, setConfirmWord] = React.useState('');
  const target: StripeMode = payload.mode === 'live' ? 'test' : 'live';
  const targetReady = describeReadiness(payload.modes[target]).ready || payload.modes[target].has_secret_key;
  const goingLive = target === 'live';
  const unlocked = targetReady && (!goingLive || isConfirmationTyped(confirmWord, GO_LIVE_WORD));

  const handleSwitch = async () => {
    const ok = await onSwitch(target, goingLive ? GO_LIVE_WORD : undefined);
    if (ok) setConfirmWord('');
  };

  return (
    <section className={cardClass}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Current mode</p>
          <div className="mt-2 flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold ${
                payload.mode === 'live'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${payload.mode === 'live' ? 'bg-emerald-500' : 'bg-amber-500'}`}
                aria-hidden
              />
              {payload.mode === 'live' ? 'Live — real cards' : 'Sandbox — test cards only'}
            </span>
          </div>
          <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-slate-600 dark:text-slate-400">
            {payload.mode === 'live'
              ? 'Merchants are being charged for real. Moving back to sandbox stops that, and leaves every live subscription in place but unreachable from here.'
              : 'Nothing is being charged. Switch to live when the sandbox keys have proved the full flow — subscribe, cancel, and a webhook landing.'}
          </p>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Keys in use are read from{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {payload.active_source === 'database'
                ? 'this page'
                : payload.active_source === 'environment'
                  ? 'the server environment'
                  : 'nowhere — nothing is configured'}
            </span>
            {payload.active_source === 'environment' && ' — saving a key below takes over from it.'}
          </p>
        </div>

        <div className="w-full max-w-xs space-y-3">
          {!targetReady ? (
            <p className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-300">
              Add and check a {target} secret key below before switching to {target} mode.
            </p>
          ) : (
            <>
              {goingLive && (
                <>
                  <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-medium leading-relaxed text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300">
                    Going live charges real cards. Merchants who subscribed in sandbox will have no live
                    subscription until they check out again.
                  </p>
                  <TypedConfirmationField
                    id="stripe-go-live"
                    value={confirmWord}
                    onChange={setConfirmWord}
                    expected={GO_LIVE_WORD}
                    disabled={switching}
                  />
                </>
              )}

              <button
                type="button"
                onClick={handleSwitch}
                disabled={switching || !unlocked}
                className={`w-full rounded-lg px-4 py-2.5 text-[12px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  goingLive ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-slate-700 hover:bg-slate-800'
                }`}
              >
                {switching
                  ? 'Switching…'
                  : goingLive
                    ? 'Switch to live mode'
                    : 'Switch back to sandbox'}
              </button>
            </>
          )}
        </div>
      </div>

      {lastSwitch && (
        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
            Switched to <span className="font-semibold">{lastSwitch.mode}</span>. Re-pushed{' '}
            {lastSwitch.plans_resynced} {lastSwitch.plans_resynced === 1 ? 'plan' : 'plans'} into this account
            {lastSwitch.plans_failed > 0 && (
              <span className="font-semibold text-red-600 dark:text-red-400">
                {' '}
                — {lastSwitch.plans_failed} failed, check the Stripe health panel
              </span>
            )}
            .
            {lastSwitch.stranded_subscriptions > 0 && (
              <>
                {' '}
                {lastSwitch.stranded_subscriptions}{' '}
                {lastSwitch.stranded_subscriptions === 1 ? 'merchant subscription' : 'merchant subscriptions'} now
                sit in the other mode. They keep their access, but cannot be cancelled or repriced through Stripe
                from here.
              </>
            )}
          </p>
        </div>
      )}
    </section>
  );
};

export default StripeModeSwitch;
