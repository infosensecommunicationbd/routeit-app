import React, { useId, useState } from 'react';
import { useTranslator } from '../../../../services/i18n';
import RequiredMark from '../../../../components/common/RequiredMark';
import { resendDeliveryCode, verifyDeliveryOtp } from '../../../../services/driverApp';

/*
 * The delivery-code step of proof of delivery.
 *
 * Shown only when the store asks for a code. The code is the customer's: they
 * were sent it when the order set off and read it out at the door. The driver
 * types what they are told — it is never shown here, which is what makes it
 * proof the order reached the right person.
 */

interface Props {
  orderId: number;
  /** The code was already accepted (on this visit or an earlier one). */
  confirmed: boolean;
  onConfirmed: () => void;
  disabled?: boolean;
}

const messageOf = (t: (key: string) => string, err: unknown, fallback: string): string => {
  const msg = err instanceof Error ? err.message : '';
  if (/failed to fetch|network|timed out|load failed/i.test(msg)) {
    return t('driver.code.offline');
  }
  return msg || fallback;
};

const DeliveryCodeSection: React.FC<Props> = ({ orderId, confirmed, onConfirmed, disabled = false }) => {
  const { t } = useTranslator();
  const inputId = useId();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const confirm = async () => {
    if (code.length !== 6 || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await verifyDeliveryOtp(orderId, code);
      onConfirmed();
    } catch (err) {
      setError(messageOf(t, err, t('driver.code.mismatch')));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { sent } = await resendDeliveryCode(orderId);
      setNotice(sent
        ? t('driver.code.resent')
        : t('driver.code.resentRecently'));
    } catch (err) {
      setError(messageOf(t, err, t('driver.code.resendFailed')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-t border-gray-100 pt-4">
      <label htmlFor={inputId} className="text-[12px] font-semibold text-gray-900">
        {t('driver.code.label')}<RequiredMark />
      </label>
      {confirmed ? (
        <p className="mt-2 text-[11px] font-semibold text-emerald-700">{t('driver.code.confirmed')}</p>
      ) : (
        <div className="mt-2 space-y-2">
          <p className="text-[11px] text-gray-500">
            {t('driver.code.ask')}
          </p>
          <div className="flex gap-2">
            <input
              id={inputId}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              onKeyDown={(e) => { if (e.key === 'Enter') void confirm(); }}
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              placeholder="------"
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-center font-mono tracking-widest text-[14px] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]"
            />
            <button
              type="button"
              onClick={() => { void confirm(); }}
              disabled={disabled || busy || code.length !== 6}
              className="px-4 py-2 bg-[#2548AB] text-white text-[12px] font-semibold rounded-lg hover:bg-[#1e3d8f] disabled:opacity-50"
            >
              {t('driver.code.confirm')}
            </button>
          </div>
          <button
            type="button"
            onClick={() => { void resend(); }}
            disabled={disabled || busy}
            className="text-[11px] font-semibold text-[#2548AB] hover:underline disabled:opacity-50"
          >
            {t('driver.code.resend')}
          </button>
          {notice && <p className="text-[11px] text-gray-600" role="status">{notice}</p>}
          {error && <p className="text-[11px] text-rose-600" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
};

export default DeliveryCodeSection;
