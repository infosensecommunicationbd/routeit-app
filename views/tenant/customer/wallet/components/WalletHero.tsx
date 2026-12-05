import React from 'react';
import { getTenantBrandName } from '../../../../../utils/tenantBranding';
import type { WalletState } from '../../../../../services/wallet';
import { formatMoney } from '../../../../../utils/money';
import { formatRelative } from '../helpers';

interface WalletHeroProps {
  wallet: WalletState;
  currency: string;
  holderName?: string;
  onTopUp: () => void;
  onRedeem: () => void;
}

/**
 * The wallet "card" — the page's hero. Grounded in the subject: a delivery
 * customer's spendable balance reads most naturally as a payment card, so this
 * leans into that (EMV chip glyph, holder line, brand wordmark) rather than the
 * generic big-number-on-a-gradient banner. Holds the two primary wallet actions
 * (top up, redeem) so they're reachable without digging into the tabs.
 */
const WalletHero: React.FC<WalletHeroProps> = ({
  wallet,
  currency,
  holderName,
  onTopUp,
  onRedeem,
}) => (
  <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[#2548AB]/15 bg-linear-to-br from-[#2548AB] via-[#2a55c5] to-[#3b6dde] p-6 text-white shadow-sm">
    {/* Decorative depth — soft blurred blobs + a faint guilloché arc */}
    <div aria-hidden className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
    <div aria-hidden className="absolute -bottom-16 -left-8 h-36 w-36 rounded-full bg-white/5 blur-2xl" />
    <div aria-hidden className="absolute -right-20 bottom-0 h-48 w-48 rounded-full border border-white/10" />

    {/* Top row — wordmark + EMV chip glyph */}
    <div className="relative flex items-start justify-between">
      <p className="text-[10px] font-black uppercase tracking-[0.24em] text-white/75">{getTenantBrandName()} wallet</p>
      <span
        aria-hidden
        className="flex h-7 w-9 shrink-0 items-center justify-center rounded-md bg-linear-to-br from-amber-200 to-amber-400 shadow-inner"
      >
        <span className="grid h-3.5 w-5 grid-cols-3 gap-px opacity-70">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className="rounded-[1px] bg-amber-700/40" />
          ))}
        </span>
      </span>
    </div>

    {/* Balance */}
    <div className="relative mt-5">
      <p className="text-[11px] font-medium tracking-wide text-white/70">Available balance</p>
      <div className="mt-1 flex flex-wrap items-end gap-2.5">
        <p className="text-4xl font-black leading-none tracking-tight">
          {formatMoney(wallet.balance, currency)}
        </p>
        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
          {currency}
        </span>
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-white/65">
        {holderName && <span className="font-semibold uppercase tracking-wide text-white/85">{holderName}</span>}
        {holderName && wallet.updated_at && <span aria-hidden>&middot;</span>}
        {wallet.updated_at && <span>Updated {formatRelative(wallet.updated_at)}</span>}
      </p>
    </div>

    {/* Actions */}
    <div className="relative mt-6 flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onTopUp}
        className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12px] font-bold text-[#2548AB] shadow-sm transition hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#2548AB]"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.25} d="M12 4v16m8-8H4" /></svg>
        Top up
      </button>
      <button
        type="button"
        onClick={onRedeem}
        className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/10 px-4 py-2.5 text-[12px] font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#2548AB]"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
        Redeem code
      </button>
    </div>
  </div>
);

export default WalletHero;
