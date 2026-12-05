import { describe, expect, it } from 'vitest';
import {
  VEHICLE_PHOTO_DOC_TYPES,
  VEHICLE_PHOTO_UPLOAD_TYPE,
  documentsRequiredMessage,
  getVehicleRequirements,
  isVehiclePhotoType,
  photosRequiredMessage,
} from './vehicleRequirements';

// These rules mirror App\Support\VehicleRequirements in routeit-api; the two
// sides must never drift (see the audit notes, Nov 2026).

describe('getVehicleRequirements', () => {
  it('gives a bicycle the lightest profile: ID only, one photo, no plate/fuel/insurance', () => {
    const req = getVehicleRequirements('bicycle');
    expect(req.minPhotos).toBe(1);
    expect(req.documents.map((d) => d.id)).toEqual(['id_card']);
    expect(req.plate).toBe('hidden');
    expect(req.fuelType).toBe('hidden');
    expect(req.insurance).toBe('hidden');
    expect(req.noun).toBe('bicycle');
  });

  it.each(['bike', 'car', 'van', 'truck'])(
    'requires 2 photos and all four documents for a %s',
    (type) => {
      const req = getVehicleRequirements(type);
      expect(req.minPhotos).toBe(2);
      expect(req.documents.map((d) => d.id)).toEqual([
        'id_card',
        'drivers_license',
        'vehicle_insurance',
        'vehicle_registration',
      ]);
      expect(req.plate).toBe('required');
    },
  );

  it('calls a bike a motorbike in copy', () => {
    expect(getVehicleRequirements('bike').noun).toBe('motorbike');
  });

  it.each([null, undefined, '', 'hovercraft'])(
    'falls back to the car profile for %j',
    (type) => {
      const req = getVehicleRequirements(type as string | null);
      expect(req.noun).toBe('car');
      expect(req.minPhotos).toBe(2);
    },
  );
});

describe('vehicle photo types', () => {
  it('files new uploads under the single gallery type', () => {
    expect(VEHICLE_PHOTO_UPLOAD_TYPE).toBe('vehicle_photo');
  });

  it('keeps the legacy fixed-angle types in the gallery list', () => {
    expect(VEHICLE_PHOTO_DOC_TYPES).toEqual([
      'vehicle_photo',
      'vehicle_photo_front',
      'vehicle_photo_back',
      'vehicle_photo_left',
      'vehicle_photo_right',
    ]);
  });

  it.each([
    ['vehicle_photo', true],
    ['vehicle_photo_front', true],
    ['vehicle_photo_left', true],
    ['id_card', false],
    ['vehicle_photos', false],
    ['', false],
  ])('isVehiclePhotoType(%j) === %j', (docType, expected) => {
    expect(isVehiclePhotoType(docType)).toBe(expected);
  });
});

describe('requirement messages', () => {
  it('uses the singular for one photo', () => {
    expect(photosRequiredMessage(1)).toBe(
      'Add at least one vehicle photo before submitting for approval.',
    );
  });

  it('uses the count for more than one photo', () => {
    expect(photosRequiredMessage(2)).toBe(
      'Add at least 2 vehicle photos before submitting for approval.',
    );
  });

  it('joins missing document labels', () => {
    expect(documentsRequiredMessage(['National ID', "Driver's license"])).toBe(
      "Upload your National ID, Driver's license before sending for approval.",
    );
  });
});
