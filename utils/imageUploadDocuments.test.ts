import { describe, expect, it } from 'vitest';
import { MAX_UNPREPARED_UPLOAD_BYTES, prepareDriverDocumentUpload } from './imageUpload';

// Round 3, #52: driver document / vehicle photo uploads died opaquely —
// phone photos over the ~1 MB server ceiling surfaced as network
// errors, HEIC photos as a bare 422. The preparation helper refuses the
// hopeless cases up front with the reason, and passes everything else
// through untouched (documents are never recompressed; small vehicle
// photos need no work). Canvas-dependent shrinking is covered by the
// helper's own contract, so these tests stick to the decision logic.
describe('prepareDriverDocumentUpload', () => {
  it('refuses HEIC photos by MIME type with a JPEG remedy', async () => {
    const heic = new File([new Uint8Array(10)], 'photo.heic', { type: 'image/heic' });
    await expect(prepareDriverDocumentUpload('vehicle_photo', heic)).rejects.toThrow(/HEIC/);
  });

  it('refuses HEIC photos by extension when the browser reports no type', async () => {
    const heic = new File([new Uint8Array(10)], 'IMG_2041.HEIC', { type: '' });
    await expect(prepareDriverDocumentUpload('vehicle_photo_front', heic)).rejects.toThrow(/HEIC/);
  });

  it('refuses an oversize document with its size in the message', async () => {
    const bigPdf = new File([new Uint8Array(MAX_UNPREPARED_UPLOAD_BYTES + 1)], 'licence.pdf', { type: 'application/pdf' });
    await expect(prepareDriverDocumentUpload('drivers_license', bigPdf)).rejects.toThrow(/1 MB/);
  });

  it('passes a small document through untouched', async () => {
    const pdf = new File([new Uint8Array(1024)], 'licence.pdf', { type: 'application/pdf' });
    await expect(prepareDriverDocumentUpload('drivers_license', pdf)).resolves.toBe(pdf);
  });

  it('passes a small vehicle photo through untouched', async () => {
    const jpg = new File([new Uint8Array(1024)], 'van.jpg', { type: 'image/jpeg' });
    await expect(prepareDriverDocumentUpload('vehicle_photo', jpg)).resolves.toBe(jpg);
  });
});
