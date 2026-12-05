/**
 * Shared map pin / marker SVGs.
 *
 * Every map across the app (merchant deliveries, add order route, driver app,
 * customer tracking) imports its pin shapes from here so the visual language
 * stays consistent. Three pin families:
 *   - pickupPinSvg    — green teardrop with "P"
 *   - dropoffPinSvg   — red teardrop with stop number ("E" for single-stop end)
 *   - driverPinHtml   — blue circular badge showing the driver's photo with a
 *                       small vehicle badge (bottom-right, rotated to match
 *                       heading); falls back to the full-size vehicle icon
 *                       when no photo is available
 *
 * All shapes share the same outer dimensions and the same colour palette so
 * Leaflet anchors and z-order behave identically wherever they're used.
 */

import type { DriverVehicleType } from '../../services/drivers';

// ─── Palette ─────────────────────────────────────────────────────────────
// `pickup` / `dropoff` are the *deepest* (anchor / `to`) colour of each pin's
// gradient — used by the pin's tail, the fallback teardrop SVG, and the
// centre-pin placement overlay. The `*Gradient` entries below are the full
// two-stop definitions used by the head fill and the route line.
export const PIN_COLORS = {
  pickup: '#22C55E',
  dropoff: '#06b6d4',
  driver: '#2548AB',
  driverRing: '#FFFFFF',
} as const;

// Two-stop gradients used by `circlePinHtml` and the gradient route lines.
// The pin tail uses the second stop (anchor colour, closest to the lat/lng);
// the head's interior fill blends from `from` (top) to `to` (bottom) so the
// pin reads as one continuous colour with the route flowing out of it.
export const PIN_GRADIENTS = {
  pickup: { from: '#06b6d4', to: '#22C55E' }, // cyan → green
  dropoff: { from: '#2548AB', to: '#06b6d4' }, // brand blue → cyan
} as const;

// ─── Route line palette ──────────────────────────────────────────────────
// Driver → Pickup uses brand blue→cyan; pickup → first dropoff uses
// cyan→green so the line visually carries forward into the dropoff pin.
// Multi-stop legs reuse the cyan→emerald palette.
export const ROUTE_COLORS = {
  driverToPickup: '#2548AB',
  pickupToDropoff: '#22C55E',
  /** Upcoming / not-yet-active leg (slate-400). Single source — DeliveryMap,
   *  the add-order wizard, and the driver pane all import this instead of
   *  keeping parallel `#94A3B8` literals. */
  planned: '#94A3B8',
  multiStopLegs: ['#10B981', '#14B8A6', '#0EA5E9', '#22C55E'],
} as const;

// ─── Marker dimensions ──────────────────────────────────────────────────
// Pickup and dropoff pins are 40 px white-ringed circles holding the avatar
// (merchant logo / customer photo) with a small pointed tail extending 10 px
// below toward the lat/lng. Total bounding box 40 × 50, anchored at the tip
// (20, 50). Compact enough that multiple pins on a city-level zoom stay
// readable without overlapping.
//
// Driver markers stay as a centered 44 px circle (no tail) so the rotation
// animation reads cleanly when the driver moves.
export const PIN_DIMENSIONS = {
  pickup: { width: 40, height: 50, anchorX: 20, anchorY: 50 },
  dropoff: { width: 40, height: 50, anchorX: 20, anchorY: 50 },
  driver: { width: 44, height: 44, anchorX: 22, anchorY: 22 },
  branch: { width: 40, height: 50, anchorX: 20, anchorY: 50 },
  branchSm: { width: 32, height: 40, anchorX: 16, anchorY: 40 },
  routeStep: { width: 26, height: 26, anchorX: 13, anchorY: 13 },
} as const;

// HTML-safe escape for the avatar URL and fallback text — both can come
// from user-supplied values (merchant logo URL, customer name) and the
// strings end up unescaped inside Leaflet's divIcon HTML.
const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => (
    c === '&' ? '&amp;' :
    c === '<' ? '&lt;' :
    c === '>' ? '&gt;' :
    c === '"' ? '&quot;' :
    '&#39;'
  ));

// Compute "ED"-style initials from a label. Handles single-word labels by
// returning the first two chars ("Em") and pure-numeric labels (stop "2") by
// returning them unchanged. Mirrors ProfileAvatar's getInitials so the map
// pin and the customer card show the same letters when no photo is set.
const computeInitials = (label: string): string => {
  const trimmed = label.trim();
  if (!trimmed) return '';
  if (/^\d+$/.test(trimmed)) return trimmed.slice(0, 2);
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
};

// ─── Compact circle pin with downward tail ────────────────────────────────
// 40 px white-ringed circle holding the avatar, with a short pointed tail
// (12 px wide × 10 px tall) below pointing at the lat/lng. The white head
// ring keeps faces and logos legible; the tail and head fill carry the
// gradient (cyan→green for pickup, blue→cyan for dropoff) so the pin reads
// as one continuous colour the route line can flow out of.
//
// When no avatar is supplied, the inside of the head fills with the
// gradient and shows a short label ("P" / "E" / stop number) on top.
//
// Pure HTML+CSS (no SVG): keeps the avatar element as a normal <img> so the
// browser caches it and any storage-served photos don't trip CORS.
function circlePinHtml(opts: {
  /** Two-stop gradient. Tail uses the `to` (anchor) colour. */
  gradient: { from: string; to: string };
  avatar?: string | null;
  fallbackText: string;
  /** Small white pill rendered above the pin head — e.g. "Pickup ·
   *  Ice Age" or "Drop off · Yono Sara". Optional; pin renders
   *  unchanged when omitted. */
  caption?: string | null;
}): string {
  const { gradient, avatar, fallbackText, caption } = opts;
  const text = computeInitials(fallbackText) || fallbackText.slice(0, 2);
  const fontSize = text.length > 1 ? 11 : 14;
  const headGradient = `linear-gradient(180deg, ${gradient.from} 0%, ${gradient.to} 100%)`;
  // Always render the gradient + initials as the base layer. When an avatar
  // URL is supplied, an absolutely-positioned <img> is layered over it; if
  // the image fails to load (404, CORS, deleted), `onerror` removes the img
  // and the initials underneath stay visible — no broken-image icon ever
  // shows in the pin.
  const initialsLayer =
    `<span style="color:#FFFFFF;font-weight:700;font-size:${fontSize}px;font-family:system-ui;line-height:1">${escapeHtml(text)}</span>`;
  const avatarLayer = avatar
    ? `<img src="${escapeHtml(avatar)}" alt="" ` +
      `style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;background:#FFFFFF" ` +
      `onerror="this.remove()" />`
    : '';
  // Caption pill — sits above the head, centred, gracefully overflowing
  // the wrapper bounds (the renderer's wrapper has no `overflow:hidden`
  // so this paints fine). The pill is a soft white chip with a subtle
  // shadow so it reads on any basemap. Caption text is escaped to defend
  // against XSS via merchant/customer-supplied names.
  const captionLayer = caption && caption.trim().length > 0
    ? `<div style="position:absolute;left:50%;bottom:calc(100% + 4px);transform:translateX(-50%);` +
        `padding:3px 8px;border-radius:9999px;background:rgba(255,255,255,0.96);` +
        `border:1px solid rgba(15,23,42,0.08);box-shadow:0 2px 6px rgba(0,0,0,0.15);` +
        `font-size:11px;font-weight:600;color:#0f172a;line-height:1;font-family:system-ui;` +
        `white-space:nowrap;pointer-events:none">${escapeHtml(caption.trim())}</div>`
    : '';
  // 40 × 50 wrapper. Drop shadow on the wrapper unifies the head and tail
  // into one shape visually. Tail uses the standard CSS-triangle border
  // trick (single sharp point, sized 12 × 10) and takes the gradient's
  // anchor colour so it lines up with the route line about to flow out of
  // the pin tip.
  return (
    `<div style="position:relative;width:40px;height:50px;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.25))">` +
      captionLayer +
      `<div style="position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:0;height:0;` +
        `border-left:6px solid transparent;border-right:6px solid transparent;border-top:10px solid ${gradient.to}"></div>` +
      `<div style="position:absolute;top:0;left:0;width:40px;height:40px;border-radius:50%;background:#FFFFFF;padding:3px;box-sizing:border-box">` +
        `<div style="position:relative;width:100%;height:100%;border-radius:50%;background:${headGradient};display:flex;align-items:center;justify-content:center;overflow:hidden">` +
          initialsLayer +
          avatarLayer +
        `</div>` +
      `</div>` +
    `</div>`
  );
}

/**
 * HTML markup for the pickup pin — a white-ringed circle showing the
 * merchant logo with a cyan→green gradient tail pointing at the lat/lng.
 * Falls back to a gradient circle with "P" when no logo is uploaded.
 */
export function pickupPinHtml(opts: { avatar?: string | null; fallbackText?: string; caption?: string | null } = {}): string {
  return circlePinHtml({
    gradient: PIN_GRADIENTS.pickup,
    avatar: opts.avatar ?? null,
    fallbackText: opts.fallbackText ?? 'P',
    caption: opts.caption ?? null,
  });
}

/**
 * HTML markup for the dropoff pin — a white-ringed circle showing the
 * customer's avatar with a brand-blue→cyan gradient tail pointing at the
 * lat/lng. Falls back to a gradient circle with the recipient's initial or
 * the stop number when no avatar is available.
 */
export function dropoffPinHtml(opts: { avatar?: string | null; fallbackText?: string | number; caption?: string | null } = {}): string {
  const fallback = opts.fallbackText !== undefined ? String(opts.fallbackText) : 'E';
  return circlePinHtml({
    gradient: PIN_GRADIENTS.dropoff,
    avatar: opts.avatar ?? null,
    fallbackText: fallback || 'E',
    caption: opts.caption ?? null,
  });
}

/**
 * HTML markup for a branch (merchant location) pin — a white-ringed circle
 * showing the merchant logo with a brand-blue tail pointing at the lat/lng.
 * Falls back to the merchant's initials when no logo is uploaded.
 *
 * When `badge` is provided (e.g. "1", "2"), a small numbered chip is drawn at
 * the top-right of the head so multi-branch merchants can disambiguate
 * locations on the map. Single-branch merchants pass `undefined` and the chip
 * is omitted.
 *
 * The `size` flag picks between the standard 40 × 50 footprint and a compact
 * 32 × 40 footprint used in dense settings panels where the regular pin would
 * dominate the preview map.
 */
export function branchPinHtml(opts: {
  avatar?: string | null;
  fallbackText?: string;
  badge?: string | null;
  size?: 'md' | 'sm';
} = {}): string {
  const { avatar, fallbackText = 'B', badge = null, size = 'md' } = opts;
  const dims = size === 'sm' ? PIN_DIMENSIONS.branchSm : PIN_DIMENSIONS.branch;
  const headSize = size === 'sm' ? 32 : 40;
  const tailHeight = size === 'sm' ? 8 : 10;
  const tailHalf = size === 'sm' ? 5 : 6;
  const padding = size === 'sm' ? 2 : 3;
  const text = computeInitials(fallbackText) || fallbackText.slice(0, 2);
  const fontSize = size === 'sm' ? (text.length > 1 ? 9 : 12) : (text.length > 1 ? 11 : 14);
  const headFill = PIN_COLORS.driver; // brand blue
  const tailFill = PIN_COLORS.driver;
  const initialsLayer =
    `<span style="color:#FFFFFF;font-weight:700;font-size:${fontSize}px;font-family:system-ui;line-height:1">${escapeHtml(text)}</span>`;
  const avatarLayer = avatar
    ? `<img src="${escapeHtml(avatar)}" alt="" ` +
      `style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;background:#FFFFFF" ` +
      `onerror="this.remove()" />`
    : '';
  const badgeText = badge != null ? String(badge).trim() : '';
  const badgeSize = size === 'sm' ? 14 : 16;
  const badgeFontSize = size === 'sm' ? 9 : 10;
  const badgeLayer = badgeText
    ? `<div style="position:absolute;top:-2px;right:-2px;min-width:${badgeSize}px;height:${badgeSize}px;padding:0 4px;` +
      `border-radius:999px;background:#EF4444;color:#FFFFFF;font-weight:700;font-size:${badgeFontSize}px;` +
      `font-family:system-ui;line-height:${badgeSize}px;text-align:center;` +
      `border:2px solid #FFFFFF;box-shadow:0 1px 2px rgba(0,0,0,0.25);box-sizing:content-box">${escapeHtml(badgeText)}</div>`
    : '';
  return (
    `<div style="position:relative;width:${dims.width}px;height:${dims.height}px;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.25))">` +
      `<div style="position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:0;height:0;` +
        `border-left:${tailHalf}px solid transparent;border-right:${tailHalf}px solid transparent;border-top:${tailHeight}px solid ${tailFill}"></div>` +
      `<div style="position:absolute;top:0;left:0;width:${headSize}px;height:${headSize}px;border-radius:50%;background:#FFFFFF;padding:${padding}px;box-sizing:border-box">` +
        `<div style="position:relative;width:100%;height:100%;border-radius:50%;background:${headFill};display:flex;align-items:center;justify-content:center;overflow:hidden">` +
          initialsLayer +
          avatarLayer +
        `</div>` +
        badgeLayer +
      `</div>` +
    `</div>`
  );
}

/**
 * Compact numbered chip placed on top of route legs. It is deliberately a
 * circle rather than a pin so it reads as a route-order annotation, not a
 * stop location.
 */
export function routeStepPinHtml(opts: { badge: string | number; color?: string } = { badge: 1 }): string {
  const text = String(opts.badge).trim() || '1';
  const color = opts.color || PIN_COLORS.driver;
  return (
    `<div style="width:26px;height:26px;border-radius:9999px;background:${color};` +
      `border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.35);` +
      `display:flex;align-items:center;justify-content:center;color:#FFFFFF;` +
      `font-family:system-ui;font-size:11px;font-weight:800;line-height:1">` +
      `${escapeHtml(text.slice(0, 2))}` +
    `</div>`
  );
}

// ─── Vehicle SVG paths (24x24 coordinate space, fill="currentColor") ─────
// Hand-drawn so we don't have to bring in a new icon library — they match the
// pen-stroke aesthetic of the existing dashboard icons.
const VEHICLE_PATHS: Record<DriverVehicleType, string> = {
  bicycle:
    `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
    `<circle cx="6" cy="17" r="3.4"/><circle cx="18" cy="17" r="3.4"/>` +
    `<path d="M6 17l3-7h6l3 7M9 10l-1-2h2M14 10l2-3h2"/>` +
    `</g>`,
  bike:
    // Motorbike — chunkier wheels + tank
    `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
    `<circle cx="6" cy="17" r="3.2"/><circle cx="18" cy="17" r="3.2"/>` +
    `<path d="M6 17l4-6h5l3 6M10 11l-2-2h-2M15 11l2-3h3"/>` +
    `<path d="M11 11h4v2h-4z" fill="currentColor"/>` +
    `</g>`,
  car:
    `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M3 13l1.5-4a2 2 0 0 1 1.9-1.4h11.2a2 2 0 0 1 1.9 1.4L21 13v4a1 1 0 0 1-1 1h-1.5"/>` +
    `<path d="M5.5 18H4a1 1 0 0 1-1-1v-4"/><path d="M3 13h18"/>` +
    `<circle cx="7" cy="18" r="1.6" fill="currentColor"/>` +
    `<circle cx="17" cy="18" r="1.6" fill="currentColor"/>` +
    `</g>`,
  van:
    `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M3 8h11v9H3z"/><path d="M14 11h4l3 3v3h-7"/>` +
    `<circle cx="7" cy="18" r="1.6" fill="currentColor"/>` +
    `<circle cx="17" cy="18" r="1.6" fill="currentColor"/>` +
    `</g>`,
  truck:
    `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M2 7h11v10H2z"/><path d="M13 11h5l3 3v3h-8"/>` +
    `<circle cx="6.5" cy="18" r="1.7" fill="currentColor"/>` +
    `<circle cx="17.5" cy="18" r="1.7" fill="currentColor"/>` +
    `</g>`,
};

/**
 * HTML markup for a driver pin. Renders as a circular badge with the vehicle
 * icon. The whole thing is wrapped in a `<div>` whose inline transform lets
 * Leaflet's `divIcon` rotate it to match the driver's heading without
 * fighting Leaflet's own icon-positioning transform.
 */
export function driverPinHtml(opts: {
  vehicleType?: DriverVehicleType | null;
  heading?: number | null;
  status?: 'online' | 'available' | 'busy' | 'idle' | 'offline' | string | null;
  /** Wraps the pin in a soft, animated halo so it stands out in a cluster. */
  pulse?: boolean;
  /** Renders the pin at reduced opacity (used for offline drivers). */
  dimmed?: boolean;
  /** Optional driver avatar URL. When provided, the pin's centre shows the
   *  driver's photo (with the first-letter initial as a fallback if the
   *  image fails to load) and the vehicle icon shrinks to a small
   *  bottom-right badge. When omitted, the pin keeps the full-size
   *  vehicle-icon appearance. Every surface passes the photo when it has
   *  one so the driver pin reads the same across merchant, driver, and
   *  customer maps. */
  avatar?: string | null;
  /** Used as the fallback initial when an avatar URL is requested but
   *  the image hasn't loaded yet (or is missing). Typically the driver's
   *  display name; the helper keeps only the first character. */
  fallbackText?: string | null;
  /** Small white pill rendered above the pin — e.g. "Rider · Sara" — so
   *  the merchant can identify which rider the pin belongs to without
   *  hovering. Mirrors the caption styling used on pickup / dropoff
   *  pins. Optional; pin renders unchanged when omitted. */
  caption?: string | null;
}): string {
  const { vehicleType = 'car', heading = null, status = 'online', pulse = false, dimmed = false, avatar = null, fallbackText = null, caption = null } = opts;
  const svgPaths = VEHICLE_PATHS[(vehicleType as DriverVehicleType) ?? 'car'] ?? VEHICLE_PATHS.car;
  const ringColor = status === 'busy'
    ? '#F59E0B'
    : status === 'offline'
      ? '#94A3B8'
      : status === 'available' || status === 'online' || status === 'idle'
        ? '#22C55E'
        : '#FFFFFF';
  // The vehicle icon rotates to match heading; the outer ring stays upright.
  // Avatar mode never rotates the photo — a tilted face would be jarring —
  // so the heading rotation applies to the small vehicle badge instead.
  const useAvatar = typeof avatar === 'string' && avatar.trim().length > 0;
  const rotation = typeof heading === 'number' ? heading : 0;
  const opacity = dimmed ? '0.55' : '1';
  // Soft ring uses the status colour so the pulsing halo reads as "this
  // online/busy/offline driver is primary" without recolouring the pin
  // itself. The halo is keyed off the shared `routeit-pulse` keyframes
  // injected once by the LeafletMap renderer.
  const pulseLayer = pulse
    ? `<span class="routeit-pulse" style="position:absolute;inset:-4px;border-radius:50%;` +
      `border:2px solid ${ringColor};box-shadow:0 0 0 0 ${ringColor}99;opacity:0.85;pointer-events:none"></span>`
    : '';

  // Centre-piece — the driver's photo (with initial fallback while/if the
  // image can't load) when an avatar URL exists, else the rotated vehicle
  // SVG. Photo mode keeps the vehicle visible as a small bottom-right badge
  // so the merchant/driver still reads the vehicle type at a glance.
  let centerLayer: string;
  let vehicleBadge = '';
  if (useAvatar) {
    const initial = (fallbackText && fallbackText.trim() ? fallbackText.trim().charAt(0).toUpperCase() : '?');
    const initialsLayer =
      `<span style="color:#FFFFFF;font-weight:700;font-size:16px;font-family:system-ui;line-height:1">${escapeHtml(initial)}</span>`;
    const avatarLayer =
      `<img src="${escapeHtml(avatar!)}" alt="" ` +
      `style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;background:${PIN_COLORS.driver}" ` +
      `onerror="this.remove()" />`;
    centerLayer =
      `<div style="position:relative;width:34px;height:34px;border-radius:50%;background:${PIN_COLORS.driver};` +
        `display:flex;align-items:center;justify-content:center;overflow:hidden">` +
        initialsLayer +
        avatarLayer +
      `</div>`;
    vehicleBadge =
      `<div style="position:absolute;right:-3px;bottom:-3px;width:16px;height:16px;border-radius:50%;background:${PIN_COLORS.driver};` +
        `border:2px solid #FFFFFF;box-shadow:0 1px 3px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;` +
        `color:#FFFFFF;box-sizing:content-box;pointer-events:none">` +
        `<div style="width:11px;height:11px;transform:rotate(${rotation}deg);transition:transform 320ms ease-out">` +
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="11" height="11">${svgPaths}</svg>` +
        `</div>` +
      `</div>`;
  } else {
    centerLayer =
      `<div style="color:white;width:24px;height:24px;transform:rotate(${rotation}deg);transition:transform 320ms ease-out">` +
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">${svgPaths}</svg>` +
      `</div>`;
  }

  const captionLayer = caption && caption.trim().length > 0
    ? `<div style="position:absolute;left:50%;bottom:calc(100% + 4px);transform:translateX(-50%);` +
        `padding:3px 8px;border-radius:9999px;background:rgba(255,255,255,0.96);` +
        `border:1px solid rgba(15,23,42,0.08);box-shadow:0 2px 6px rgba(0,0,0,0.15);` +
        `font-size:11px;font-weight:600;color:#0f172a;line-height:1;font-family:system-ui;` +
        `white-space:nowrap;pointer-events:none">${escapeHtml(caption.trim())}</div>`
    : '';

  return (
    `<div style="position:relative;width:44px;height:44px;overflow:visible;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.25));opacity:${opacity}">` +
      captionLayer +
      pulseLayer +
      `<div style="position:absolute;inset:0;border-radius:50%;background:${PIN_COLORS.driver};border:3px solid ${ringColor};display:flex;align-items:center;justify-content:center">` +
        centerLayer +
      `</div>` +
      vehicleBadge +
    `</div>`
  );
}
