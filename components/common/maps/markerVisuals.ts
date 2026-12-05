import { PIN_COLORS } from '../MapPins';

/**
 * Fallback colours for ad-hoc markers (warehouses, generic teardrop pins) and
 * the centre-pin overlay. Driver / pickup / dropoff visuals come from the
 * shared HTML factories in MapPins so the icons stay consistent across both
 * the Leaflet and Google Maps renderers.
 */
export const MARKER_COLORS: Record<string, string> = {
  driver: PIN_COLORS.driver,
  pickup: PIN_COLORS.pickup,
  dropoff: PIN_COLORS.dropoff,
  branch: PIN_COLORS.driver,
  'route-step': PIN_COLORS.driver,
  warehouse: '#f59e0b',
  default: '#6366f1',
};

const FALLBACK_TEARDROP_PATH =
  'M17 1 C8.163 1 1 8.163 1 16 C1 24 7 32 17 43 C27 32 33 24 33 16 C33 8.163 25.837 1 17 1 Z';

/**
 * SVG data URI for a generic teardrop pin with a single-letter label.
 * Matches the dimensions of the pickup / dropoff pins so it anchors flush at
 * the lat/lng with no visible gap.
 */
export const createFallbackMarkerSvg = (color: string, label?: string): string => {
  const text = label ? label.charAt(0).toUpperCase() : '';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="44" viewBox="0 0 34 44">` +
      `<path d="${FALLBACK_TEARDROP_PATH}" fill="${color}" stroke="white" stroke-width="1.5" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
      `<circle cx="17" cy="16" r="7" fill="white"/>` +
      `<text x="17" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="${color}" font-family="system-ui">${text}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};
