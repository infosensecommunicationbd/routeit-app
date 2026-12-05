import type { ApiDriver, DriverDocumentRecord, DriverDocumentType } from '../../../../../services/drivers';
import type { DocumentSlot } from '../../components/documentSlots';

/*
 * Pure derivation of the three-step rail from what's on file. Kept out of
 * the header component so the wording and the done/attention/todo rules can
 * be read (and changed) in one place.
 *
 *   done      — nothing for the merchant to do here
 *   attention — the merchant's move
 *   todo      — waiting on the driver
 */

export type StepId = 'documents' | 'vehicle' | 'account';
export type StepState = 'done' | 'attention' | 'todo';

export interface VerificationStep {
  id: StepId;
  label: string;
  detail: string;
  state: StepState;
}

interface Input {
  driver: ApiDriver;
  slots: DocumentSlot[];
  bySlot: Partial<Record<DriverDocumentType, DriverDocumentRecord>>;
  photos: DriverDocumentRecord[];
  minPhotos: number;
  isLoading: boolean;
}

/**
 * Why the account can't be verified yet, or null when it can — the same two
 * hard gates the API enforces: the evidence must be on file, and the vehicle
 * must be approved (verifying opens deliveries, so it can't ride on a vehicle
 * nobody reviewed). Everything else can be verified past.
 */
export function verifyBlocker(driver: ApiDriver): { sentence: string } | null {
  const missingEvidence = driver.verification_prerequisites?.missing_evidence ?? [];
  if (missingEvidence.length > 0) {
    const list = missingEvidence.join(', ');
    return { sentence: `You can verify once the driver has uploaded ${list}.` };
  }
  if (driver.vehicle_status !== 'verified') {
    return { sentence: `Approve the vehicle below. ${AUTO_VERIFY_NOTE}.` };
  }
  return null;
}

/**
 * Approving the last of the documents and the vehicle verifies the account by
 * itself (the API's autoVerifyIfReviewed), so while that is still ahead the
 * account step must not read like a separate job for the merchant. "Verify
 * driver" stays for the manual case — verifying past what's outstanding.
 */
const AUTO_VERIFY_NOTE = 'The account is verified automatically once documents and the vehicle are approved';

const count = (items: Array<{ status: string } | undefined>, status: string) =>
  items.filter((r) => r?.status === status).length;

export function computeSteps({ driver, slots, bySlot, photos, minPhotos, isLoading }: Input): VerificationStep[] {
  // Step 1 — documents
  const slotRecords = slots.map((s) => bySlot[s.id]);
  const missing = slots.filter((s) => !bySlot[s.id]);
  const pendingDocs = count(slotRecords, 'pending');
  const rejectedDocs = count(slotRecords, 'rejected');
  const verifiedDocs = count(slotRecords, 'verified');

  let documents: VerificationStep;
  if (isLoading) {
    documents = { id: 'documents', label: 'Documents', detail: 'Loading…', state: 'todo' };
  } else if (pendingDocs > 0) {
    documents = { id: 'documents', label: 'Documents', detail: pendingDocs === 1 ? '1 awaiting your review' : `${pendingDocs} awaiting your review`, state: 'attention' };
  } else if (rejectedDocs > 0) {
    documents = { id: 'documents', label: 'Documents', detail: rejectedDocs === 1 ? '1 rejected — waiting on the driver' : `${rejectedDocs} rejected — waiting on the driver`, state: 'todo' };
  } else if (missing.length > 0) {
    documents = { id: 'documents', label: 'Documents', detail: `Waiting on the driver: ${missing.map((s) => s.label.toLowerCase()).join(', ')}`, state: 'todo' };
  } else {
    documents = { id: 'documents', label: 'Documents', detail: slots.length === 0 ? 'None required' : `All ${verifiedDocs} verified`, state: 'done' };
  }

  // Step 2 — vehicle (its own decision, plus the photos it rests on)
  const pendingPhotos = count(photos, 'pending');
  const status = driver.vehicle_status ?? null;
  let vehicle: VerificationStep;
  if (isLoading) {
    vehicle = { id: 'vehicle', label: 'Vehicle', detail: 'Loading…', state: 'todo' };
  } else if (status === 'verified' && pendingPhotos === 0) {
    vehicle = { id: 'vehicle', label: 'Vehicle', detail: 'Approved', state: 'done' };
  } else if (status === 'verified') {
    vehicle = { id: 'vehicle', label: 'Vehicle', detail: pendingPhotos === 1 ? 'Approved · 1 new photo to review' : `Approved · ${pendingPhotos} new photos to review`, state: 'attention' };
  } else if (status === 'pending') {
    vehicle = { id: 'vehicle', label: 'Vehicle', detail: photos.length < minPhotos ? `Awaiting your decision · ${photos.length} of ${minPhotos} photos` : 'Awaiting your decision', state: 'attention' };
  } else if (status === 'rejected') {
    vehicle = { id: 'vehicle', label: 'Vehicle', detail: 'Rejected — waiting on the driver', state: 'todo' };
  } else {
    vehicle = { id: 'vehicle', label: 'Vehicle', detail: 'Not submitted yet', state: 'todo' };
  }

  // Step 3 — the account decision
  const isVerified = !!driver.is_verified;
  const reviewsDone = documents.state === 'done' && vehicle.state === 'done';
  const outstanding = driver.verification_prerequisites?.outstanding_count ?? 0;
  const blocker = verifyBlocker(driver);
  const account: VerificationStep = isVerified
    ? { id: 'account', label: 'Driver account', detail: 'Verified — full app access', state: 'done' }
    : reviewsDone && outstanding > 0 && !blocker
    ? { id: 'account', label: 'Driver account', detail: outstanding === 1 ? 'Reviews done · the driver still has 1 item to submit' : `Reviews done · the driver still has ${outstanding} items to submit`, state: 'attention' }
    : reviewsDone && !blocker
    ? { id: 'account', label: 'Driver account', detail: 'Ready to verify', state: 'attention' }
    : { id: 'account', label: 'Driver account', detail: 'Verified automatically once documents and the vehicle are approved', state: 'todo' };

  return [documents, vehicle, account];
}
