import React, { useEffect, useState } from 'react';
import { useTranslator } from '../../../../../services/i18n';
import {
  DRIVER_OFFER_DECLINE_REASON_LABELS,
  type DriverOfferDeclineReason,
  type DriverOrder,
} from '../../../../../services/driverApp';
import { normalizeOrderNumber } from '../../../../../services/orders';
import { formatCentsAsCurrency, formatMoney, getMerchantCurrency } from '../../../../../utils/money';
import { haversineDistanceKm } from '../../../../../services/routing';
import { formatRouteDistance, IMPLAUSIBLE_ROUTE_KM } from '../../../../../utils/formatRouteSummary';
import { PAYMENT_METHOD_LABELS, paymentMethodLabel } from '../../deliveries/detailPanel/constants';

interface OfferModalProps {
  offer: DriverOrder;
  /** Total offers waiting (renders "1 of N" when more than one). */
  queueCount: number;
  onAccept: () => Promise<void>;
  onDecline: (reason: DriverOfferDeclineReason, notes?: string) => Promise<void>;
  onDismiss: () => void;
}

const REASONS = Object.keys(DRIVER_OFFER_DECLINE_REASON_LABELS) as DriverOfferDeclineReason[];

const fmtCountdown = (s: number): string => {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
};

/** Seconds until the offer lapses: the server's own figure when it sent one,
 *  else counted from the expiry instant. Null when the payload carries neither. */
const secondsLeft = (offer: DriverOrder): number | null => {
  if (typeof offer.seconds_to_expire === 'number') return Math.max(0, offer.seconds_to_expire);
  const at = offer.assignment_offer_expires_at ? new Date(offer.assignment_offer_expires_at).getTime() : NaN;
  return Number.isFinite(at) ? Math.max(0, Math.round((at - Date.now()) / 1000)) : null;
};

/** Straight-line pickup → drop-off distance, as the offer carries no routed
 *  figure. Null when either end has no coordinates or the pair is implausible,
 *  so an unknown distance is left out instead of printed as "0.0 km". */
const offerDistanceLabel = (offer: DriverOrder): string | null => {
  const { pickup_latitude: pLat, pickup_longitude: pLng, dropoff_latitude: dLat, dropoff_longitude: dLng } = offer;
  if (pLat == null || pLng == null || dLat == null || dLng == null) return null;
  const km = haversineDistanceKm({ lat: Number(pLat), lng: Number(pLng) }, { lat: Number(dLat), lng: Number(dLng) });
  if (!Number.isFinite(km) || km <= 0 || km > IMPLAUSIBLE_ROUTE_KM) return null;
  return formatRouteDistance(km, true);
};

/**
 * New-offer prompt for the web driver app. Surfaces orders the backend has
 * offered/broadcast to this driver (assignment_status 'offered'/'broadcasting')
 * and lets the driver Accept (race-guarded; a 409 means it was already taken)
 * or Decline with a reason — the round-trip the backend always supported but
 * the web app never called.
 */
export const OfferModal: React.FC<OfferModalProps> = ({ offer, queueCount, onAccept, onDecline, onDismiss }) => {
  const { t } = useTranslator();
  const [mode, setMode] = useState<'view' | 'declining'>('view');
  const [reason, setReason] = useState<DriverOfferDeclineReason | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(() => secondsLeft(offer));

  // Reset the per-offer UI only when the offer itself changes (queue advances).
  // Keyed on offer.id ALONE: the offers poll re-sends the same offer with a
  // fresh seconds_to_expire every 15s, so keying this on seconds_to_expire too
  // would wipe an in-progress decline (reason/notes) mid-selection each cycle.
  useEffect(() => {
    setMode('view');
    setReason(null);
    setNotes('');
    setBusy(false);
    setError(null);
  }, [offer.id]);

  // Re-sync the countdown from the server whenever the offer's remaining time
  // changes, without disturbing the decline form state.
  useEffect(() => {
    setRemaining(secondsLeft(offer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer.seconds_to_expire, offer.assignment_offer_expires_at]);

  // Local countdown so the timer ticks between polls.
  useEffect(() => {
    if (remaining === null) return;
    if (remaining <= 0) return;
    const iv = setInterval(() => setRemaining((r) => (r === null ? null : Math.max(0, r - 1))), 1000);
    return () => clearInterval(iv);
  }, [remaining]);

  const orderLabel = normalizeOrderNumber(offer.order_number) || `#${offer.id}`;
  const pickup = offer.pickup_address || t('driver.delivery.pickup');
  const dropoff = offer.customer?.address || offer.stops?.[offer.stops.length - 1]?.address || t('driver.delivery.dropoff');
  // Show the DRIVER'S take, never the customer's order total. `driver_take_cents`
  // is the driver's earnings for this delivery (fee share + full tip).
  const takeCents = offer.fee_components?.driver_take_cents;
  const amount = typeof takeCents === 'number' ? formatCentsAsCurrency(takeCents, offer.currency || getMerchantCurrency()) : '';
  const distanceLabel = offerDistanceLabel(offer);
  const isCash = offer.payment_method === 'cash';
  const paymentLabel = offer.payment_method in PAYMENT_METHOD_LABELS ? paymentMethodLabel(offer.payment_method, t) : null;
  // Cash orders collect the merchant's COD figure (which can differ from the
  // total), falling back to the total when the payload predates cod_amount.
  const collectAmount = offer.cod_amount != null && offer.cod_amount > 0 ? offer.cod_amount : Number(offer.total) || 0;
  const cashLabel = isCash && collectAmount > 0 ? formatMoney(collectAmount, offer.currency ?? undefined) : null;
  const expired = remaining !== null && remaining <= 0;

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      await onAccept();
    } catch {
      setError(t('driver.offer.unavailable'));
      setBusy(false);
    }
  };

  const confirmDecline = async () => {
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      await onDecline(reason, notes);
    } catch {
      setError(t('driver.offer.declineFailed'));
      setBusy(false);
    }
  };

  return (
    // z-[1300]: above the guided tour (z-[1200]) — an incoming offer always wins.
    <div className="fixed inset-0 z-[1300] flex items-end justify-center bg-gray-900/40 backdrop-blur-[1px] p-4 sm:items-center">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white dark:bg-gray-900 shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between px-5 py-3 text-white" style={{ backgroundColor: 'var(--dash-accent, #2548AB)' }}>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">{t('driver.offer.title')}</span>
            {queueCount > 1 && (
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">{t('driver.offer.queue', { count: queueCount })}</span>
            )}
          </div>
          {remaining !== null && (
            <span className={`text-[12px] font-bold tabular-nums ${remaining <= 15 ? 'text-amber-200' : ''}`}>
              {expired ? t('driver.offer.expired') : t('driver.offer.expiresIn', { time: fmtCountdown(remaining) })}
            </span>
          )}
        </div>

        <div className="px-5 py-4">
          <p className="text-[15px] font-bold text-gray-900 dark:text-gray-100">{orderLabel} · {offer.customer?.name ?? t('driver.delivery.customer')}</p>
          {amount && (
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">{t('driver.offer.earnings')}</span>
              <span className="text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">{amount}</span>
            </div>
          )}

          {(distanceLabel || paymentLabel) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {distanceLabel && (
                <span className="rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:text-gray-300">{distanceLabel}</span>
              )}
              {paymentLabel && (
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${isCash ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}>
                  {isCash && cashLabel ? t('driver.offer.collectCash', { amount: cashLabel }) : paymentLabel}
                </span>
              )}
            </div>
          )}

          <div className="relative mt-3 pl-4">
            <div className="absolute left-[5px] top-1.5 bottom-1.5 w-px border-l border-dashed border-gray-300 dark:border-gray-700" />
            <div className="mb-2 flex items-start gap-2">
              <span className="absolute left-0 top-1 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-gray-900 bg-emerald-500 shadow-sm" />
              <p className="text-[12px] leading-tight text-gray-600 dark:text-gray-400">{pickup}</p>
            </div>
            <div className="flex items-start gap-2">
              <span className="absolute left-0 bottom-1 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-gray-900 bg-rose-500 shadow-sm" />
              <p className="text-[12px] leading-tight text-gray-600 dark:text-gray-400">{dropoff}</p>
            </div>
          </div>

          {error && <p className="mt-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-[12px] font-medium text-rose-700 dark:text-rose-300">{error}</p>}

          {mode === 'view' ? (
            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={accept}
                disabled={busy || expired}
                className="flex-1 rounded-lg py-2.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:opacity-90 disabled:opacity-60"
                style={{ backgroundColor: 'var(--dash-accent, #2548AB)' }}
              >
                {busy ? t('driver.offer.accepting') : t('driver.action.accept')}
              </button>
              <button
                onClick={() => setMode('declining')}
                disabled={busy}
                className="flex-1 rounded-lg border border-gray-200 dark:border-gray-800 py-2.5 text-[13px] font-semibold text-gray-600 dark:text-gray-300 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-60"
              >
                {t('driver.action.decline')}
              </button>
            </div>
          ) : (
            <div className="mt-4">
              <p className="mb-2 text-[12px] font-semibold text-gray-700 dark:text-gray-300">{t('driver.offer.whyDecline')}</p>
              <div className="flex flex-wrap gap-1.5">
                {REASONS.map((r) => (
                  <button
                    key={r}
                    onClick={() => setReason(r)}
                    className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                      reason === r
                        ? 'border-[var(--dash-accent)] bg-[var(--dash-accent-soft)] text-[var(--dash-accent)]'
                        : 'border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    {t(`driver.offer.reason.${r}`)}
                  </button>
                ))}
              </div>
              {reason === 'other' && (
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('driver.offer.noteHint')}
                  rows={2}
                  maxLength={500}
                  className="mt-2 w-full rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 px-3 py-2 text-[12px] text-gray-900 dark:text-gray-100 focus:border-[var(--dash-accent)] focus:outline-none"
                />
              )}
              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={confirmDecline}
                  disabled={busy || !reason || (reason === 'other' && notes.trim() === '')}
                  className="flex-1 rounded-lg bg-rose-600 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-rose-700 disabled:opacity-50"
                >
                  {busy ? t('driver.offer.declining') : t('driver.offer.confirmDecline')}
                </button>
                <button
                  onClick={() => { setMode('view'); setReason(null); setError(null); }}
                  disabled={busy}
                  className="rounded-lg border border-gray-200 dark:border-gray-800 px-4 py-2.5 text-[13px] font-semibold text-gray-600 dark:text-gray-300 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-60"
                >
                  {t('common.back')}
                </button>
              </div>
            </div>
          )}

          <button
            onClick={onDismiss}
            disabled={busy}
            className="mt-2 w-full py-1.5 text-[11px] font-medium text-gray-400 dark:text-gray-500 transition-colors hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-60"
          >
            {t('driver.offer.remindLater')}
          </button>
        </div>
      </div>
    </div>
  );
};
