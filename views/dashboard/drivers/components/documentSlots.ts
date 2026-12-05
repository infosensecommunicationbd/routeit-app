import type { DriverDocumentRecord, DriverDocumentType } from '../../../../services/drivers';
import { getVehicleRequirements, isVehiclePhotoType } from '../../../../services/vehicleRequirements';
import { formatMerchantDate, parseServerDate } from '../../../../utils/date';

/*
 * The compliance-document slots the merchant reviews, plus the helpers both
 * merchant surfaces (the Verification tab and the Edit driver page) use to
 * turn the flat document list into "one latest record per slot". One home so
 * the two pages can never disagree on labels or on which upload counts.
 */

export interface DocumentSlot {
  id: DriverDocumentType;
  label: string;
}

export const DOCUMENT_SLOTS: DocumentSlot[] = [
  { id: 'id_card',              label: 'National ID' },
  { id: 'drivers_license',      label: 'License' },
  { id: 'vehicle_insurance',    label: 'Insurance' },
  { id: 'vehicle_registration', label: 'Vehicle registration' },
];

/** Slots this vehicle type actually needs — a bicycle courier owes identity
 *  papers only. Same requirement table the driver's own settings page reads. */
export function applicableDocumentSlots(vehicleType: string | null | undefined): DocumentSlot[] {
  if (!vehicleType) return DOCUMENT_SLOTS;
  const applicable = new Set(getVehicleRequirements(vehicleType).documents.map((d) => d.id));
  return DOCUMENT_SLOTS.filter((slot) => applicable.has(slot.id));
}

/**
 * The slots a review surface should list: what this vehicle type needs, plus
 * any other slot that already has a file on it. A pending upload for a slot
 * the driver's current vehicle no longer needs (they switched car → bicycle)
 * still counts as "awaiting review" server-side and blocks auto-verification,
 * so hiding it would leave the merchant with a step that reads done and an
 * account that never verifies.
 */
export function visibleDocumentSlots(
  vehicleType: string | null | undefined,
  bySlot: Partial<Record<DriverDocumentType, DriverDocumentRecord>>,
): DocumentSlot[] {
  const applicable = new Set(applicableDocumentSlots(vehicleType).map((s) => s.id));
  return DOCUMENT_SLOTS.filter((slot) => applicable.has(slot.id) || !!bySlot[slot.id]);
}

/** Newest record per doc_type — drivers may re-upload, and the latest row is
 *  the one under review. */
export function latestRecordPerSlot(records: DriverDocumentRecord[]): Partial<Record<DriverDocumentType, DriverDocumentRecord>> {
  // Newest first. created_at has second precision, so a fast re-upload can
  // share a timestamp with the record it supersedes; the id breaks the tie
  // the same way the API picks its latest (latest('id')).
  const sorted = [...records].sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime() || b.id - a.id);
  const out: Partial<Record<DriverDocumentType, DriverDocumentRecord>> = {};
  sorted.forEach((d) => {
    if (!out[d.doc_type]) out[d.doc_type] = d;
  });
  return out;
}

/** Vehicle photos, oldest first — the order the driver shot them. */
export function vehiclePhotoRecords(records: DriverDocumentRecord[]): DriverDocumentRecord[] {
  return records
    .filter((r) => isVehiclePhotoType(r.doc_type))
    .sort((a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime());
}

export const formatBytes = (bytes: number): string => {
  if (!bytes) return '-';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
};

export const formatDocumentDate = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  return formatMerchantDate(parseServerDate(iso)) || null;
};

/** A storage-generated name ("a3f9c2…e1.jpg") tells a reviewer nothing. */
const looksGenerated = (name: string): boolean => /^[A-Za-z0-9_-]{20,}(\.[A-Za-z0-9]{2,5})?$/.test(name) && !/[\s]/.test(name);

/**
 * The file name a reviewer should see: the uploader's own name for it when the
 * payload carries one (`label`), otherwise the stored basename — unless that
 * is a generated hash, in which case nothing (the slot already names the type).
 */
export const documentFileName = (record: DriverDocumentRecord | undefined): string | null => {
  const candidate = record?.label || (record?.file_url ? record.file_url.split('/').pop() ?? null : null);
  if (!candidate) return null;
  return looksGenerated(candidate) ? null : candidate;
};
