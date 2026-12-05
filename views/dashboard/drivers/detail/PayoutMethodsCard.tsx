import React, { useCallback, useEffect, useState } from 'react';
import {
  fetchDriverPayoutMethods,
  verifyDriverPayoutMethod,
  unverifyDriverPayoutMethod,
  type MerchantDriverPayoutMethod,
} from '../../../../services/drivers';
import { formatMerchantDate, parseServerDate } from '../../../../utils/date';

/*
 * Merchant review of the payout destinations a driver saved — the missing
 * "verify the driver's bank info before paying out to it" surface. Lists
 * each method masked (never the full number) with its verification stamp;
 * Verify / Withdraw are standing decisions recorded on the driver's
 * activity timeline. The payouts queue badges any request whose
 * destination is unverified, so this card is where that warning gets
 * resolved.
 */

interface PayoutMethodsCardProps {
  driverId: number;
}

const TYPE_BADGE: Record<string, string> = {
  bank: 'Bank',
  paypal: 'PayPal',
  card: 'Card',
  digital_wallet: 'Wallet',
  other: 'Other',
};

const formatStamp = (iso: string | null): string => {
  if (!iso) return '';
  return formatMerchantDate(parseServerDate(iso));
};

const PayoutMethodsCard: React.FC<PayoutMethodsCardProps> = ({ driverId }) => {
  const [methods, setMethods] = useState<MerchantDriverPayoutMethod[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null);

  const reload = useCallback(async () => {
    setLoadError(null);
    try {
      setMethods(await fetchDriverPayoutMethods(driverId));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load payout methods.');
    }
  }, [driverId]);

  useEffect(() => { void reload(); }, [reload]);

  const handleDecision = async (method: MerchantDriverPayoutMethod, verify: boolean) => {
    setBusyId(method.id);
    setRowError(null);
    try {
      const updated = verify
        ? await verifyDriverPayoutMethod(driverId, method.id)
        : await unverifyDriverPayoutMethod(driverId, method.id);
      setMethods((prev) => (prev ? prev.map((m) => (m.id === updated.id ? updated : m)) : prev));
    } catch (err) {
      setRowError({ id: method.id, message: err instanceof Error ? err.message : 'Could not save the decision.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold text-gray-400 tracking-wider">Payout methods</p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Review and verify where this driver gets paid. Unverified destinations are flagged on the payouts queue.
          </p>
        </div>
      </div>

      {loadError ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
          <span className="text-[12px] font-medium text-rose-700">{loadError}</span>
          <button type="button" onClick={() => void reload()} className="text-[11px] font-semibold text-rose-700 underline hover:text-rose-900">
            Retry
          </button>
        </div>
      ) : methods === null ? (
        <p className="text-[11px] text-gray-400 italic">Loading payout methods…</p>
      ) : methods.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 py-5 text-center text-[11px] text-gray-500">
          No payout methods yet — the driver adds them in their app under Settings → Bank accounts.
        </p>
      ) : (
        <div className="space-y-2.5">
          {methods.map((method) => {
            const label = method.card_type
              ? `${method.bank_name} ****${method.account_number_last4}`
              : method.bank_name;
            return (
              <div key={method.id} className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2548AB]/10 text-[#2548AB]">
                    <svg className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[12px] font-semibold text-gray-900">{label}</p>
                      <span className="rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-medium text-gray-600">
                        {TYPE_BADGE[method.type] ?? 'Other'}
                      </span>
                      {method.is_default && (
                        <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                          Default
                        </span>
                      )}
                      {method.is_verified ? (
                        <span
                          className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
                          title={`Verified${method.verified_by ? ` by ${method.verified_by}` : ''}${method.verified_at ? ` on ${formatStamp(method.verified_at)}` : ''}`}
                        >
                          Verified
                        </span>
                      ) : (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          Not verified
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-gray-500">
                      {method.holder_name} · {method.account_number_masked}
                      {method.type === 'bank' && method.routing_number ? ` · Routing ${method.routing_number}` : ''}
                    </p>
                    {method.is_verified && (method.verified_by || method.verified_at) && (
                      <p className="mt-0.5 text-[10px] text-emerald-700/80">
                        Verified{method.verified_by ? ` by ${method.verified_by}` : ''}{method.verified_at ? ` on ${formatStamp(method.verified_at)}` : ''}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0">
                    {method.is_verified ? (
                      <button
                        type="button"
                        onClick={() => void handleDecision(method, false)}
                        disabled={busyId === method.id}
                        className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50"
                      >
                        {busyId === method.id ? 'Saving…' : 'Withdraw'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleDecision(method, true)}
                        disabled={busyId === method.id}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {busyId === method.id ? 'Saving…' : 'Verify'}
                      </button>
                    )}
                  </div>
                </div>
                {rowError?.id === method.id && (
                  <p className="mt-2 ml-12 text-[11px] font-medium text-rose-600">{rowError.message}</p>
                )}
              </div>
            );
          })}
          <p className="text-[10px] text-gray-400">
            If the driver edits a verified method's details, the verification clears automatically and it returns here for review.
          </p>
        </div>
      )}
    </div>
  );
};

export default PayoutMethodsCard;
