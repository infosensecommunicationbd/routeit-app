/*
 * Driver presence vocabulary — the ONE place that decides what a presence
 * status is called and coloured on merchant surfaces.
 *
 * The backend derives presence (`DriverPresenceService`): a driver who goes on
 * duty and is free reads `online`, holds work → `busy`, sits free for 15 min →
 * `idle`, no device contact / on a break → `offline`. `available` is the legacy
 * spelling of `online` that older rows may still carry; it is shown as
 * "Online" everywhere, never as its own state — the driver tapped "Go online",
 * their own app says "Online", and the merchant must read the same word.
 */

/** The four real states. */
export type CanonicalDriverStatus = 'online' | 'busy' | 'idle' | 'offline';
/** What the API may carry — the four states plus the legacy spelling. */
export type DriverPresenceStatus = CanonicalDriverStatus | 'available';

/** Statuses a merchant can hand-pick for a driver. `available` is deliberately
 *  absent — it is the same state as `online`. */
export const DRIVER_STATUS_OPTIONS: Array<CanonicalDriverStatus> = ['online', 'busy', 'idle', 'offline'];

/** Collapses the legacy spelling so every consumer keys on one value. */
export const normalizeDriverStatus = (status: string | null | undefined): CanonicalDriverStatus => {
  if (status === 'available') return 'online';
  if (status === 'online' || status === 'busy' || status === 'idle' || status === 'offline') return status;
  return 'offline';
};

/** On duty and free — `online`, or its legacy spelling. */
export const isDriverOnline = (status: string | null | undefined): boolean =>
  status === 'online' || status === 'available';

const LABELS: Record<CanonicalDriverStatus, string> = {
  online: 'Online',
  busy: 'Busy',
  idle: 'Idle',
  offline: 'Offline',
};

export const driverStatusLabel = (status: string | null | undefined): string => LABELS[normalizeDriverStatus(status)];

/** Solid dot / bar colour. */
const DOTS: Record<CanonicalDriverStatus, string> = {
  online: 'bg-emerald-500',
  busy: 'bg-amber-500',
  idle: 'bg-orange-400',
  offline: 'bg-gray-400',
};

export const driverStatusDotClass = (status: string | null | undefined): string => DOTS[normalizeDriverStatus(status)];

/** Tinted pill (text + background + ring). */
const BADGES: Record<CanonicalDriverStatus, string> = {
  online: 'text-emerald-700 bg-emerald-50 ring-1 ring-emerald-600/20',
  busy: 'text-amber-700 bg-amber-50 ring-1 ring-amber-600/20',
  idle: 'text-orange-700 bg-orange-50 ring-1 ring-orange-600/20',
  offline: 'text-gray-600 bg-gray-100 ring-1 ring-gray-300/60',
};

export const driverStatusBadgeClass = (status: string | null | undefined): string => BADGES[normalizeDriverStatus(status)];

/** Plain text colour, for inline mentions next to a dot. */
const TEXT: Record<CanonicalDriverStatus, string> = {
  online: 'text-emerald-600',
  busy: 'text-amber-600',
  idle: 'text-orange-600',
  offline: 'text-gray-400',
};

export const driverStatusTextClass = (status: string | null | undefined): string => TEXT[normalizeDriverStatus(status)];
