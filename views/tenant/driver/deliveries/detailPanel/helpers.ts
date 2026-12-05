import type { Delivery } from '../../../../../data/mockDashboardData';

export const openNavigation = (lat: number, lng: number) => {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};

/**
 * Opens Google Maps with the full order route so the driver gets turn-by-turn
 * navigation for the entire job in one tap.
 *
 * When status is 'assigned' the driver still needs to visit the pickup first,
 * so we add it as a waypoint (current location → pickup → dropoff). Once the
 * parcel is collected (picked_up / in_transit) the route collapses to just the
 * dropoff destination. Google Maps uses the device's current location as origin
 * in both cases.
 */
export const openFullRouteInGoogleMaps = (delivery: Delivery) => {
  const { pickup, dropoff, status } = delivery;
  const base = 'https://www.google.com/maps/dir/?api=1';
  const mode = 'travelmode=driving';
  const url =
    status === 'assigned'
      ? `${base}&waypoints=${pickup.lat},${pickup.lng}&destination=${dropoff.lat},${dropoff.lng}&${mode}`
      : `${base}&destination=${dropoff.lat},${dropoff.lng}&${mode}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};
