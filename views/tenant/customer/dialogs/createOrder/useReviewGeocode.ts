import type React from 'react';
import { useEffect, useRef } from 'react';
import {
  formatAddressString,
  type AddressData,
} from '../../../../../components/common/AddressFields';
import { searchAddresses } from '../../../../../services/geocoding';
import type { DropoffStop, StepKey } from './types';

interface Args {
  currentStepKey: StepKey;
  pickupAddress: AddressData;
  pickupLat: number | null;
  pickupLng: number | null;
  dropoffs: DropoffStop[];
  setPickupLat: React.Dispatch<React.SetStateAction<number | null>>;
  setPickupLng: React.Dispatch<React.SetStateAction<number | null>>;
  updateDropoff: (index: number, patch: Partial<DropoffStop>) => void;
}

// Forward-geocode any pickup/dropoff that has address text but no pinned
// coords so the map can plot a marker for it (and the order submits real
// coords). Only fills NULL coords — saved/pinned addresses are left untouched.
// Runs from the Delivery (route) step onward, because the map preview is
// offered on the route step: without geocoding there, opening the map on that
// step showed an empty map with no line until the customer advanced to Options
// and came back (the "route line doesn't show when the map opens" report).
// Resolving here also lets the fee preview carry the distance component the
// backend will bill. Each address string is attempted once; failures stay
// silent (the backend still geocodes the text at submit).
export const useReviewGeocode = ({
  currentStepKey,
  pickupAddress,
  pickupLat,
  pickupLng,
  dropoffs,
  setPickupLat,
  setPickupLng,
  updateDropoff,
}: Args) => {
  const geocodeAttemptedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (currentStepKey !== 'route' && currentStepKey !== 'options' && currentStepKey !== 'review') return;
    let cancelled = false;
    const resolveCoords = async (
      text: string,
      key: string,
      apply: (lat: number, lng: number) => void,
    ) => {
      const q = text.trim();
      if (!q) return;
      const attemptKey = `${key}|${q}`;
      if (geocodeAttemptedRef.current.has(attemptKey)) return;
      geocodeAttemptedRef.current.add(attemptKey);
      try {
        const [hit] = await searchAddresses(q, { limit: 1 });
        if (!cancelled && hit) apply(hit.lat, hit.lng);
      } catch {
        /* backend geocodes the address text at submit */
      }
    };
    if (pickupLat == null || pickupLng == null) {
      void resolveCoords(formatAddressString(pickupAddress), 'pickup', (lat, lng) => {
        setPickupLat(lat);
        setPickupLng(lng);
      });
    }
    dropoffs.forEach((stop, idx) => {
      if (stop.lat == null || stop.lng == null) {
        void resolveCoords(formatAddressString(stop.address), `drop-${idx}`, (lat, lng) => {
          updateDropoff(idx, { lat, lng });
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentStepKey, pickupAddress, pickupLat, pickupLng, dropoffs, setPickupLat, setPickupLng, updateDropoff]);
};
