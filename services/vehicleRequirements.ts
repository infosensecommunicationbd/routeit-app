// What each vehicle type actually needs, in one place.
//
// A bicycle has no licence plate, no fuel tank, no registration certificate and
// no insurance policy — asking a bicycle courier for all of that (and blocking
// their approval on it) is nonsense. Every surface that renders or validates
// driver vehicle details reads its rules from here rather than assuming a car.
//
// Consumed by the driver's own Settings → Vehicle & docs tab
// (`views/tenant/driver/settings/**`). Wording/colors for order status live in
// `orderStatus.ts`; this is the same idea for vehicles.

import type { DriverDocumentType } from './driverApp';

/** How one vehicle-detail field behaves for a given vehicle type.
 *  `hidden` means the field does not exist for that vehicle: it isn't rendered,
 *  it's never validated, and it's explicitly cleared server-side on save so a
 *  driver who switches car → bicycle doesn't leave a stale licence plate behind
 *  on the record dispatch and customers read. */
export type FieldRule = 'required' | 'optional' | 'hidden';

export interface VehicleDocumentSlot {
  id: DriverDocumentType;
  label: string;
  hint: string;
  icon: string;
}

export interface VehicleRequirements {
  plate: FieldRule;
  make: FieldRule;
  model: FieldRule;
  year: FieldRule;
  color: FieldRule;
  fuelType: FieldRule;
  /** Governs the whole Insurance card (policy number + expiry date). */
  insurance: FieldRule;
  /** How many photos must be on file before approval can be requested. The
   *  gallery is open-ended — this is a floor, never a cap, and there are no
   *  prescribed angles. */
  minPhotos: number;
  /** Identity / compliance documents that apply to this vehicle. */
  documents: VehicleDocumentSlot[];
  /** Lowercase noun for hints and copy — "car", "bicycle", "motorbike". */
  noun: string;
  makePlaceholder: string;
  modelPlaceholder: string;
}

/* ------------------------------------------------------------------ */
/* Building blocks                                                      */
/* ------------------------------------------------------------------ */

const DOC_ID_CARD: VehicleDocumentSlot =
  { id: 'id_card', label: 'National ID', hint: 'Front and back as one image or PDF', icon: '🪪' };
const DOC_DRIVERS_LICENSE: VehicleDocumentSlot =
  { id: 'drivers_license', label: "Driver's license", hint: 'Clear photo of both sides', icon: '🪪' };
const DOC_REGISTRATION: VehicleDocumentSlot =
  { id: 'vehicle_registration', label: 'Vehicle registration', hint: 'Certificate of ownership', icon: '📋' };
const DOC_INSURANCE: VehicleDocumentSlot =
  { id: 'vehicle_insurance', label: 'Vehicle insurance', hint: 'Valid insurance certificate', icon: '🛡️' };

/** Cars, vans and trucks are identical: registered, insured, fuelled, plated. */
const motorVehicle = (
  noun: string,
  makePlaceholder: string,
  modelPlaceholder: string,
): VehicleRequirements => ({
  plate: 'required',
  make: 'required',
  model: 'required',
  year: 'optional',
  color: 'optional',
  fuelType: 'optional',
  insurance: 'optional',
  minPhotos: 2,
  documents: [DOC_ID_CARD, DOC_DRIVERS_LICENSE, DOC_INSURANCE, DOC_REGISTRATION],
  noun,
  makePlaceholder,
  modelPlaceholder,
});

/* ------------------------------------------------------------------ */
/* The table — one entry per vehicle type                               */
/* ------------------------------------------------------------------ */

const REQUIREMENTS: Record<string, VehicleRequirements> = {
  // Unregistered, unlicensed, unfuelled. Identity is the only compliance
  // document that means anything, and make/model are nice-to-have — the photos
  // and colour are what a customer actually recognises at the door.
  bicycle: {
    plate: 'hidden',
    make: 'optional',
    model: 'optional',
    year: 'optional',
    color: 'optional',
    fuelType: 'hidden',
    insurance: 'hidden',
    minPhotos: 1,
    documents: [DOC_ID_CARD],
    noun: 'bicycle',
    makePlaceholder: 'e.g. Trek, Giant, Btwin',
    modelPlaceholder: 'e.g. Marlin 5, Escape 3',
  },

  // Registered and plated like a car, and it needs a licence to ride — but the
  // sides are left/right, not driver/passenger.
  bike: {
    plate: 'required',
    make: 'required',
    model: 'required',
    year: 'optional',
    color: 'optional',
    fuelType: 'optional',
    insurance: 'optional',
    minPhotos: 2,
    documents: [DOC_ID_CARD, DOC_DRIVERS_LICENSE, DOC_INSURANCE, DOC_REGISTRATION],
    noun: 'motorbike',
    makePlaceholder: 'e.g. Honda, Yamaha, Bajaj',
    modelPlaceholder: 'e.g. CB150, FZ-S, Pulsar',
  },

  car:   motorVehicle('car',   'e.g. Toyota, Honda, Ford',           'e.g. Corolla, Civic, F-150'),
  van:   motorVehicle('van',   'e.g. Ford, Mercedes-Benz, Toyota',   'e.g. Transit, Sprinter, Hiace'),
  truck: motorVehicle('truck', 'e.g. Isuzu, Hino, Tata',             'e.g. N-Series, 300 Series, LPT 709'),
};

/** Rules for a vehicle type. Unknown/empty types fall back to the car profile —
 *  the strictest, and the default a driver row is created with. */
export function getVehicleRequirements(vehicleType: string | null | undefined): VehicleRequirements {
  return REQUIREMENTS[vehicleType ?? ''] ?? REQUIREMENTS.car;
}

/** Every doc_type that belongs in the vehicle photo gallery. `vehicle_photo` is
 *  what we upload now; the four fixed-angle types are legacy rows (and what the
 *  Flutter driver app still posts) that must keep showing up in the gallery. */
export const VEHICLE_PHOTO_DOC_TYPES: DriverDocumentType[] = [
  'vehicle_photo',
  'vehicle_photo_front',
  'vehicle_photo_back',
  'vehicle_photo_left',
  'vehicle_photo_right',
];

/** The type every newly uploaded gallery photo is filed under. */
export const VEHICLE_PHOTO_UPLOAD_TYPE: DriverDocumentType = 'vehicle_photo';

export function isVehiclePhotoType(docType: string): boolean {
  return docType === 'vehicle_photo' || docType.startsWith('vehicle_photo_');
}

/** "At least one photo…" / "At least 2 photos…" — a floor, not a quota. */
export function photosRequiredMessage(min: number): string {
  return min === 1
    ? 'Add at least one vehicle photo before submitting for approval.'
    : `Add at least ${min} vehicle photos before submitting for approval.`;
}

/** The identity documents still to upload, by label — the vehicle can't be sent without them. */
export function documentsRequiredMessage(labels: string[]): string {
  return `Upload your ${labels.join(', ')} before sending for approval.`;
}
