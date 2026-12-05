import React, { useEffect, useRef } from 'react';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import { useTranslator } from '../../../../services/i18n';
import { useDriverPresenceToggle } from '../hooks/useDriverPresenceToggle';

/*
 * The shared duty control. Lives next to its hook so the two stay one unit —
 * every surface that lets a driver go on or off duty renders this, nobody
 * re-implements the pill, the wording, or the optimistic update.
 *
 * Two presentations of the same control:
 *   - pill: the compact status chip used in the layout header and the
 *           dashboard-home greeting.
 *   - row:  a labelled settings row (Settings > Availability).
 */

/** Presence wording + colours — the same states the merchant roster/detail
 *  shows for this driver, so both sides read the same word. `label` is a
 *  dictionary key, resolved in the driver's language at render time. */
const STATUS_PILL: Record<string, { label: string; cls: string; dot: string }> = {
  online: { label: 'driver.status.online', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  available: { label: 'driver.status.online', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  busy: { label: 'driver.status.busy', cls: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  idle: { label: 'driver.status.idle', cls: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500' },
  offline: { label: 'driver.status.offline', cls: 'bg-gray-100 text-gray-500 border-gray-200', dot: 'bg-gray-400' },
};

const hintKeyFor = (isOffline: boolean) =>
  isOffline ? 'driver.status.goOnlineHint' : 'driver.status.goOfflineHint';

interface Props {
  variant?: 'pill' | 'row';
  /** Status the caller already holds; omit to read it from the driver profile. */
  status?: string | null;
  /** Lets a page keep its own copy of the profile in step with the control. */
  onStatusChange?: (status: string) => void;
  className?: string;
}

export const DriverPresenceToggle: React.FC<Props> = ({
  variant = 'pill',
  status: seedStatus,
  onStatusChange,
  className,
}) => {
  const { t } = useTranslator();
  const { status, isOffline, saving, error, toggle } = useDriverPresenceToggle(seedStatus);

  // Report only real transitions, never the value we were handed on mount.
  const lastReported = useRef<string | null>(status ?? null);
  useEffect(() => {
    if (status && status !== lastReported.current) {
      lastReported.current = status;
      onStatusChange?.(status);
    }
  }, [status, onStatusChange]);

  if (variant === 'row') {
    const known = status !== null;
    return (
      <div className={`flex items-start justify-between gap-4 py-3${className ? ` ${className}` : ''}`}>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-gray-900">{t('driver.status.duty')}</p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {known
              ? isOffline
                ? t('driver.status.offlineNote')
                : t('driver.status.onlineNote')
              : t('driver.status.checking')}
          </p>
          {/* Spelled out because everything else on this tab is a draft until
              "Save" — this one is not, and a driver must never think their
              break only starts once they remember to save. */}
          <p className="text-[11px] text-gray-400 mt-0.5">{t('driver.status.appliesNow')}</p>
          {error && <p className="text-[11px] text-red-600 mt-1">{error}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`text-[11px] font-semibold ${isOffline ? 'text-gray-500' : 'text-emerald-600'}`}>
            {known ? (isOffline ? t('driver.status.offline') : t('driver.status.online')) : '—'}
          </span>
          <ToggleSwitch
            checked={known && !isOffline}
            onChange={() => void toggle()}
            disabled={saving || !known}
            tone="success"
            label={t(hintKeyFor(isOffline))}
          />
        </div>
      </div>
    );
  }

  const pill = status ? STATUS_PILL[status] : undefined;
  if (!pill) return null;

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={saving}
      title={error ?? t(hintKeyFor(isOffline))}
      className={`inline-flex items-center gap-1.5 self-center rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-opacity hover:opacity-80 disabled:opacity-50 ${pill.cls}${className ? ` ${className}` : ''}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${pill.dot}`} />
      {t(pill.label)}
      <span aria-hidden="true" className="opacity-60">·</span>
      <span className="font-medium opacity-80">{isOffline ? t('driver.status.goOnline') : t('driver.status.goOffline')}</span>
    </button>
  );
};

export default DriverPresenceToggle;
