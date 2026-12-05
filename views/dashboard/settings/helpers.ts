import React from 'react';
import type { ApiTenantLocation } from '../../../services/settings';
import {
  COMPANY_LOGO_STORAGE_KEY,
  COMPANY_NAME_STORAGE_KEY,
  getDefaultOperatingHours,
  LOCATION_DAY_ORDER,
} from './constants';
import type { OperatingHours, UiLocation } from './types';
import { formatMerchantShortDate, formatOrderStamp } from '../../../utils/date';
import { IconStar, IconShield, IconKey, IconUsers } from './components/Icons';

/**
 * Cache the logo + name the dashboard chrome shows. Brand COLOURS are not
 * cached here: they live in the white-label settings on the API and reach
 * every surface through tenant-config, so a local copy would only drift.
 */
export const persistCompanyBrand = (logoUrl: string, companyName: string) => {
  if (typeof window === 'undefined') {
    return;
  }

  localStorage.setItem(COMPANY_LOGO_STORAGE_KEY, logoUrl);
  localStorage.setItem(COMPANY_NAME_STORAGE_KEY, companyName);
  window.dispatchEvent(new Event('routeit-company-brand-updated'));
};

/**
 * Map an `ApiTenantLocation` (the backend-canonical shape returned by the
 * merchant settings endpoint) into the UI's richer location shape.
 *
 * `deliveryRadius` and `autoAssign` are now persisted by the API, so we read
 * them straight off the row (falling back to the previous in-memory copy, then
 * a sensible default, for rows created before the columns existed).
 * `assignedDrivers` and `holidays` remain UI-only — we seed those from the
 * previous in-memory copy when re-mapping an existing row so the merchant
 * doesn't lose values they just edited.
 */
/**
 * Coerce a raw `operating_hours` map (possibly corrupted by an older save that
 * persisted `null` / non-string times) into the UI's `{ open, close, closed }`
 * shape. A null/blank/invalid open or close becomes '' and forces
 * `closed: true`, so already-broken rows heal on load and the next save
 * round-trips a clean shape. The backend normalizes on write; this is the
 * read-side defense that stops a malformed row from crashing the render.
 */
const normalizeOperatingHours = (
  raw: Record<string, unknown> | null | undefined,
): Record<string, OperatingHours> => {
  const source = raw && typeof raw === 'object' ? raw : {};
  const out: Record<string, OperatingHours> = {};
  for (const [day, value] of Object.entries(source)) {
    const v = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
    const open = isValidTime(v.open) ? v.open : '';
    const close = isValidTime(v.close) ? v.close : '';
    const closed = v.closed === true || open === '' || close === '';
    out[day] = { open, close, closed };
  }
  return out;
};

export const apiLocationToUi = (loc: ApiTenantLocation, previous?: UiLocation): UiLocation => {
  // Backend `location_type` may be one of the original three (warehouse /
  // store / office) or one of the UI's richer values; coerce anything we
  // don't render into 'warehouse' so the type narrows.
  const lt = loc.location_type;
  const uiType: UiLocation['locationType'] =
    lt === 'delivery_hub' || lt === 'pickup_point' || lt === 'hub_and_pickup' || lt === 'warehouse'
      ? lt
      : 'warehouse';
  const coords =
    typeof loc.latitude === 'number' && typeof loc.longitude === 'number'
      ? { lat: loc.latitude, lng: loc.longitude }
      : null;
  return {
    id: String(loc.id),
    name: loc.name,
    address: loc.address,
    phone: loc.phone || (previous?.phone ?? 'N/A'),
    isActive: loc.is_active,
    locationType: uiType,
    deliveryRadius: loc.delivery_radius ?? previous?.deliveryRadius ?? 10,
    assignedDrivers: previous?.assignedDrivers ?? [],
    autoAssign: loc.auto_assign ?? previous?.autoAssign ?? true,
    coordinates: coords,
    operatingHours: normalizeOperatingHours(loc.operating_hours ?? previous?.operatingHours ?? getDefaultOperatingHours()),
    holidays: previous?.holidays ?? [],
  };
};

export const getRoleColor = (role: string) => {
  switch (role) {
    case 'owner': return 'text-purple-700 bg-purple-50 border-purple-200';
    case 'admin': return 'text-blue-700 bg-blue-50 border-blue-200';
    case 'manager': return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    case 'staff': return 'text-gray-600 bg-gray-50 border-gray-200';
    default: return 'text-gray-600 bg-gray-50 border-gray-200';
  }
};

export const getRoleIcon = (role: string): React.ReactNode => {
  switch (role) {
    case 'owner': return React.createElement(IconStar, { className: 'w-3 h-3' });
    case 'admin': return React.createElement(IconShield, { className: 'w-3 h-3' });
    case 'manager': return React.createElement(IconKey, { className: 'w-3 h-3' });
    case 'staff': return React.createElement(IconUsers, { className: 'w-3 h-3' });
    default: return null;
  }
};

export const formatDate = (date: Date) => formatOrderStamp(date);

/** "17:30" → "5:30 pm" — operating hours are stored 24-hour, shown 12-hour like the clock. */
export const formatClock12 = (t: string): string => {
  const [h, m] = t.trim().split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return t;
  const suffix = h >= 12 ? 'pm' : 'am';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
};

/** An in-app path: starts with a single "/" (not a protocol-relative "//host"). */
export const isInAppPath = (value: string): boolean => /^\/(?!\/)\S*$/.test(value.trim());

/** A web address a banner can open: absolute http(s) URL with a host. */
export const isHttpUrl = (value: string): boolean => {
  try {
    const u = new URL(value.trim());
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.includes('.');
  } catch {
    return false;
  }
};

/** `#RGB` or `#RRGGBB`. An empty value is not invalid — it means "use the default". */
export const isValidHexColor = (value: string): boolean => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());

export const getInitials = (name: string) =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase();

export const getAvatarGradient = (name: string) => {
  const gradients = [
    'from-blue-500 to-indigo-600',
    'from-emerald-500 to-teal-600',
    'from-violet-500 to-purple-600',
    'from-amber-500 to-orange-600',
    'from-rose-500 to-pink-600',
    'from-cyan-500 to-sky-600',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return gradients[Math.abs(hash) % gradients.length];
};

/**
 * True when `t` looks like an `HH:MM` clock string. A malformed / blank
 * operating-hours entry is treated as "Closed" instead of rendering a broken
 * (or crashing) schedule bar.
 */
export const isValidTime = (t: unknown): t is string =>
  typeof t === 'string' && /^\d{1,2}:\d{2}$/.test(t.trim());

/* Compute schedule bar position for a given day's hours. Null/format-safe: a
   corrupted row that saved a null/blank time must not throw — a `null.split`
   here previously bricked the whole Settings page via the error boundary. */
export const getScheduleBarStyle = (open: string, close: string) => {
  // An invalid open/close collapses to a zero-width bar rather than NaN.
  if (!isValidTime(open) || !isValidTime(close)) {
    return { left: '0%', width: '0%' };
  }
  const toMinutes = (t: string) => {
    const [h, m] = (typeof t === 'string' ? t : '').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const dayStart = 6 * 60;   // 6 AM
  const dayEnd = 24 * 60;    // midnight
  const span = dayEnd - dayStart;
  // Clamp both ends into the visible 6AM–midnight axis so a pre-6AM open time
  // (or a close past midnight) can't push the bar's left/width past 100% and
  // overflow the track. The label reads its paddingLeft off `left`, so keeping
  // it clamped also keeps the "HH:MM - HH:MM" caption inside the bar.
  const startMin = Math.min(Math.max(toMinutes(open), dayStart), dayEnd);
  const endMin = Math.min(Math.max(toMinutes(close), startMin), dayEnd);
  const left = ((startMin - dayStart) / span) * 100;
  const width = ((endMin - startMin) / span) * 100;
  return { left: `${left}%`, width: `${width}%` };
};

/**
 * Compress a weekly operating-hours map into one readable line by grouping
 * consecutive days that share the same schedule:
 * "Mon–Fri 09:00–18:00 · Sat 10:00–16:00 · Sun closed".
 * Malformed times collapse to "closed" (same rule the schedule bars use).
 */
export const summarizeWeeklyHours = (hours: Record<string, OperatingHours>): string => {
  const dayLabel = (d: string) => d.charAt(0).toUpperCase() + d.slice(1, 3);
  const segments: Array<{ start: string; end: string; text: string }> = [];
  for (const day of LOCATION_DAY_ORDER) {
    const h = hours[day];
    const text = !h || h.closed || !isValidTime(h.open) || !isValidTime(h.close)
      ? 'closed'
      : `${formatClock12(h.open)}–${formatClock12(h.close)}`;
    const last = segments[segments.length - 1];
    if (last && last.text === text) last.end = day;
    else segments.push({ start: day, end: day, text });
  }
  if (segments.length === 1 && segments[0].text === 'closed') return 'Closed all week';
  return segments
    .map((s) => {
      const range = s.start === s.end ? dayLabel(s.start) : `${dayLabel(s.start)}–${dayLabel(s.end)}`;
      return `${range} ${s.text}`;
    })
    .join(' · ');
};

export const maskPhoneNumber = (phone: string) => {
  if (!phone || phone.length < 4) return phone || '***';
  return '***' + phone.slice(-4);
};

export const maskEmailAddress = (email: string) => {
  if (!email) return '***@***.com';
  const [local, domain] = email.split('@');
  return local.slice(0, 2) + '***@' + (domain || '***.com');
};

export const formatRelativeTime = (date: Date) => {
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / (1000 * 60));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatMerchantShortDate(date);
};

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
