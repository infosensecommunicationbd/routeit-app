import type { Delivery } from '../../../../../data/mockDashboardData';
import { mockDrivers } from '../../../../../data/mockDashboardData';
import { formatRouteDistance, formatRouteDuration } from '../../../../../utils/formatRouteSummary';
import { ROUTE_COLORS } from '../../../../../components/common/MapPins';
import type { ReportIssueOption } from './types';

/** Status-driven solid leg colors — sourced from the shared ROUTE_COLORS
 *  palette (components/common/MapPins.ts) so the driver sees the exact
 *  same styling as the merchant Deliveries map and the Add-Order wizard
 *  when looking at the same delivery. */
export const LEG_COLOR_ACTIVE = ROUTE_COLORS.driverToPickup;   // brand blue
export const LEG_COLOR_UPCOMING = ROUTE_COLORS.planned;        // slate-400

// Distance/duration formatters live in `utils/formatRouteSummary` so
// every map surface (Add Order, Deliveries, Order Details, Track modal,
// Driver app) renders the same value identically. Local aliases keep
// existing call sites unchanged.
export const formatLegDistance = formatRouteDistance;
export const formatLegDuration = formatRouteDuration;

// Simulate signed-in driver
export const CURRENT_DRIVER_ID = mockDrivers[0]?.id ?? 'driver-1';

/**
 * Module-scoped fallback Driver row used by the API → Delivery mapper. Held
 * outside the component so its reference never changes between renders -
 * earlier this lived inline as `const fallbackDriver = ...`, which made the
 * `loadLive` useCallback unstable, which made the useEffect re-run on every
 * render, which fired a /driver/orders request per render and produced the
 * "shows then disappears" flicker reported in the driver Deliveries pane.
 */
export const FALLBACK_DRIVER: Delivery['driver'] = {
  id: CURRENT_DRIVER_ID,
  name: mockDrivers[0]?.name ?? 'Driver',
  phone: mockDrivers[0]?.phone ?? '',
  vehicle: 'Vehicle',
  photo: '',
};

export const REPORT_ISSUE_OPTIONS: ReportIssueOption[] = [
  { value: 'wrong_address', label: 'Wrong address' },
  { value: 'customer_unavailable', label: 'Customer not available' },
  { value: 'package_damaged', label: 'Package damaged' },
  { value: 'other', label: 'Other' },
];
