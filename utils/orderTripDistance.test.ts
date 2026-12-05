import { describe, expect, it } from 'vitest';
import { haversineTotalKm } from '../services/routing';
import { formatRouteDistance } from './formatRouteSummary';
import { planTripWaypoints, resolveTripDistance } from './orderTripDistance';

const pickup = { lat: 51.5, lng: -0.1 };
const stopA = { lat: 51.55, lng: -0.1 };
const stopB = { lat: 51.6, lng: -0.15 };

describe('planTripWaypoints', () => {
  it('runs pickup then every stop in order', () => {
    const plan = planTripWaypoints({ status: 'pending', pickup, stops: [stopA, stopB] });
    expect(plan).toEqual([pickup, stopA, stopB]);
  });

  it('leaves the driver approach out, whatever the status', () => {
    const order = { status: 'assigned', pickup, dropoff: stopA, driver: { lat: 40, lng: 10 } };
    expect(planTripWaypoints(order)).toEqual([pickup, stopA]);
  });

  it('prefers the warehouse as the collection point', () => {
    const warehouse = { lat: 51.4, lng: -0.2 };
    expect(planTripWaypoints({ status: 'pending', warehouse, pickup, dropoff: stopA })).toEqual([warehouse, stopA]);
  });

  it('returns nothing without usable coordinates or for ended orders', () => {
    expect(planTripWaypoints({ status: 'pending', pickup: { lat: null, lng: null }, dropoff: stopA })).toBeNull();
    expect(planTripWaypoints({ status: 'pending', pickup, dropoff: { lat: 0, lng: 0 } })).toBeNull();
    expect(planTripWaypoints({ status: 'delivered', pickup, dropoff: stopA })).toBeNull();
  });
});

describe('resolveTripDistance', () => {
  it('sums the trip over multiple stops, not just the last hop', () => {
    const waypoints = planTripWaypoints({ status: 'pending', pickup, stops: [stopA, stopB] })!;
    const result = resolveTripDistance(waypoints)!;
    expect(result.km).toBeCloseTo(haversineTotalKm(waypoints), 1);
    expect(result.km).toBeGreaterThan(resolveTripDistance([stopA, stopB])!.km);
  });

  it('uses the road distance when known and does not mark it approximate', () => {
    const result = resolveTripDistance([pickup, stopA], 7.26)!;
    expect(result).toEqual({ km: 7.3, approximate: false });
    expect(formatRouteDistance(result.km, result.approximate)).toBe('7.3 km');
  });

  it('falls back to the straight line and marks it with ≈', () => {
    const result = resolveTripDistance([pickup, stopA])!;
    expect(result.approximate).toBe(true);
    expect(formatRouteDistance(result.km, result.approximate)).toMatch(/^≈ /);
  });

  it('gives no figure for missing waypoints or an implausible pair', () => {
    expect(resolveTripDistance(null)).toBeNull();
    expect(resolveTripDistance([pickup])).toBeNull();
    expect(resolveTripDistance([pickup, { lat: -33.9, lng: 151.2 }])).toBeNull();
  });
});
