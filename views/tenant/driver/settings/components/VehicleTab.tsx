import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDriverOnboarding } from '../../system/DriverOnboardingContext';
import { formatInMerchantTz, formatMerchantDate } from '../../../../../utils/date';
import {
  deleteDriverDocument,
  fetchDriverDocuments,
  resolveDriverFileUrl,
  uploadDriverDocument,
  type DriverApprovedVehicle,
  type DriverDocumentRecord,
  type DriverDocumentType,
} from '../../../../../services/driverApp';
import { BicycleIcon, BikeIcon, CarIcon, VanIcon, TruckIcon } from '../../../../dashboard/drivers/components/DriverIcons';
import RequiredMark from '../../../../../components/common/RequiredMark';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import CameraCaptureButton from '../../../../../components/common/CameraCaptureButton';
import { useCanCapturePhoto } from '../../../../../utils/useCanCapturePhoto';
import { INPUT_CLASS, LABEL_CLASS, DIRTY_RING_CLASS, VEHICLE_TYPE_OPTIONS, FUEL_TYPE_OPTIONS } from '../constants';
import {
  getVehicleRequirements,
  isVehiclePhotoType,
  VEHICLE_PHOTO_UPLOAD_TYPE,
} from '../../../../../services/vehicleRequirements';
import type { VehicleState } from '../types';
import EditingBadge from './EditingBadge';

/** Vehicle inputs read as locked (not merely empty) while under review. */
const FIELD_CLASS = `${INPUT_CLASS} disabled:cursor-not-allowed disabled:text-gray-500`;
import UnsavedReminder from './UnsavedReminder';
import ErrorBanner from './ErrorBanner';
import MissingDocumentsNotice from './MissingDocumentsNotice';

/* ------------------------------------------------------------------ */
/* Vehicle type icon map - same SVG components as the order wizard     */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Image compression - resize to maxPx on longest side, JPEG output  */
/* Converts large phone photos (10 MB+) to ~300-600 KB before upload */
/* ------------------------------------------------------------------ */

function compressImage(file: File, maxPx = 1280, quality = 0.82): Promise<File> {
  if (!file.type.startsWith('image/')) return Promise.resolve(file);
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const { naturalWidth: w, naturalHeight: h } = img;
      const scale = Math.min(1, maxPx / Math.max(w, h));
      const tw = Math.round(w * scale);
      const th = Math.round(h * scale);
      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(file); return; }
      ctx.drawImage(img, 0, 0, tw, th);
      canvas.toBlob(
        (blob) => {
          if (!blob) { resolve(file); return; }
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        quality,
      );
    };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); resolve(file); };
    img.src = objectUrl;
  });
}

/* ------------------------------------------------------------------ */
/* Last-approved vehicle - the "Restore approved details" source       */
/* ------------------------------------------------------------------ */

/** The approved snapshot arrives in the API's flat `vehicle_*` spelling; the
 *  form works in `VehicleState`. One mapper so the two can be compared and the
 *  form repopulated from it. */
function approvedToVehicleState(snapshot: DriverApprovedVehicle): VehicleState {
  return {
    type: snapshot.vehicle_type || 'car',
    make: snapshot.vehicle_make || '',
    model: snapshot.vehicle_model || '',
    year: snapshot.vehicle_year || '',
    color: snapshot.vehicle_color || '',
    plate: snapshot.vehicle_plate || '',
    fuelType: snapshot.vehicle_fuel_type || '',
    insurancePolicy: snapshot.vehicle_insurance_policy || '',
    insuranceExpiry: snapshot.vehicle_insurance_expiry || '',
  };
}

const sameVehicleState = (a: VehicleState, b: VehicleState): boolean =>
  a.type === b.type && a.make === b.make && a.model === b.model && a.year === b.year &&
  a.color === b.color && a.plate === b.plate && a.fuelType === b.fuelType &&
  a.insurancePolicy === b.insurancePolicy && a.insuranceExpiry === b.insuranceExpiry;

/** "Mar 5, 2026" — the one date style used for every stamp on this tab. */
const formatShortDate = (iso: string | Date): string => formatMerchantDate(iso);

/** A whole-day date (an expiry the driver typed as YYYY-MM-DD): the calendar
 *  day as written, never shifted by a timezone. */
const formatCalendarDay = (ymdOrIso: string): string =>
  formatInMerchantTz(`${ymdOrIso.slice(0, 10)}T12:00:00Z`, { month: 'short', day: 'numeric', year: 'numeric' }, 'UTC');

/**
 * Where the insurance policy stands against today, from the form's YYYY-MM-DD.
 * The merchant's driver detail turns the same date red once it passes; the
 * driver additionally gets a heads-up in the last 30 days so they can renew
 * before dispatch sees "expired". Null when there is nothing to warn about.
 */
function insuranceExpiryState(ymd: string): { state: 'expired' | 'expiring'; label: string; days: number } | null {
  if (!ymd) return null;
  const expiry = new Date(`${ymd}T23:59:59`);
  if (Number.isNaN(expiry.getTime())) return null;
  const days = Math.ceil((expiry.getTime() - Date.now()) / 86_400_000);
  const label = formatCalendarDay(ymd);
  if (days < 0) return { state: 'expired', label, days };
  if (days <= 30) return { state: 'expiring', label, days };
  return null;
}

const VEHICLE_ICONS: Record<string, React.FC<{ className?: string }>> = {
  bicycle: BicycleIcon,
  bike: BikeIcon,
  car: CarIcon,
  van: VanIcon,
  truck: TruckIcon,
};

const STATUS_STYLES: Record<string, string> = {
  pending:  'bg-amber-50 text-amber-700 border-amber-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};
const STATUS_LABELS: Record<string, string> = {
  pending:  'Pending',
  verified: 'Verified',
  rejected: 'Rejected',
};

/* ------------------------------------------------------------------ */
/* Vehicle approval chip — the vehicle's own decision, on the card      */
/* ------------------------------------------------------------------ */

// Only the photo tiles carried a status, so drivers read those as the
// vehicle's verdict. This chip sits on the card title and always shows the
// vehicle decision itself, including before anything has been sent.
const VEHICLE_STATUS_CHIP: Record<'pending' | 'verified' | 'rejected' | 'none', { label: string; className: string }> = {
  verified: { label: 'Approved',        className: STATUS_STYLES.verified },
  pending:  { label: 'Pending review',  className: STATUS_STYLES.pending },
  rejected: { label: 'Rejected',        className: STATUS_STYLES.rejected },
  none:     { label: 'Not submitted',   className: 'bg-gray-100 text-gray-500 border-gray-200' },
};

const VehicleStatusChip: React.FC<{ status: 'pending' | 'verified' | 'rejected' | null }> = ({ status }) => {
  const chip = VEHICLE_STATUS_CHIP[status ?? 'none'];
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${chip.className}`}>
      {chip.label}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/* Vehicle approval banner                                              */
/* ------------------------------------------------------------------ */

const VehicleApprovalBanner: React.FC<{ status: 'pending' | 'verified' | 'rejected' | null; notes: string | null }> = ({ status, notes }) => {
  if (!status) return null;
  if (status === 'pending') {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <span className="inline-block h-2 w-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
        <div>
          <p className="text-[12px] font-semibold text-amber-800">Awaiting merchant approval</p>
          {/* Under review the vehicle is locked (the API refuses changes), so
              say so here rather than leave the driver poking at greyed fields. */}
          <p className="text-[11px] text-amber-700 mt-0.5">Your vehicle details and photos are locked while the merchant reviews them. You'll be notified when they approve or reject them. If something needs fixing before then, contact support.</p>
        </div>
      </div>
    );
  }
  if (status === 'verified') {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
        <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <div>
          <p className="text-[12px] font-semibold text-emerald-800">Vehicle details verified</p>
          {/* An approved vehicle only changes through review: the API refuses
              a plain save that changes it (updateOwnVehicle), so the form
              offers "Send for approval" instead of "Save progress" here. */}
          <p className="text-[11px] text-emerald-700 mt-0.5">Approved by merchant. Any change to your vehicle goes back to the merchant for approval before it's used.</p>
        </div>
      </div>
    );
  }
  if (status === 'rejected') {
    return (
      // Same icon + text column as the pending/verified banners. The reviewer
      // note used to sit in its own indented (ml-7) box under the heading,
      // which left a dead gutter down the left of the notice; it now reads as
      // the banner's second line, in the text column.
      <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
        <svg className="w-4 h-4 text-rose-600 shrink-0 mt-px" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-rose-800">Vehicle details rejected — update and send for approval again.</p>
          {notes && notes.trim() !== '' && (
            <p className="text-[11px] text-rose-700 mt-0.5 break-words">
              <span className="font-semibold">Reviewer note:</span> {notes}
            </p>
          )}
        </div>
      </div>
    );
  }
  return null;
};

/* ------------------------------------------------------------------ */
/* Vehicle photo gallery — one tile per uploaded photo, plus an "add"   */
/* tile. No fixed angles and no cap: drivers photograph what they have. */
/* ------------------------------------------------------------------ */

interface PhotoTileProps {
  doc: DriverDocumentRecord;
  index: number;
  /** The vehicle is with the merchant for review — its photos hold still. */
  locked: boolean;
  onDelete: (doc: DriverDocumentRecord) => void;
}

const PhotoTile: React.FC<PhotoTileProps> = ({ doc, index, locked, onDelete }) => {
  const isRejected = doc.status === 'rejected';
  const statusStyle = STATUS_STYLES[doc.status];
  const statusLabel = STATUS_LABELS[doc.status];
  const resolvedUrl = resolveDriverFileUrl(doc.file_url);

  return (
    <div className="flex flex-col gap-1">
      <div className={`relative aspect-square rounded-xl overflow-hidden bg-gray-50 ${
        isRejected ? 'ring-2 ring-rose-400' : 'ring-1 ring-gray-200'
      }`}>
        {resolvedUrl && (
          <img src={resolvedUrl} alt={`Vehicle photo ${index + 1}`} className="w-full h-full object-cover" />
        )}
        {statusLabel && statusStyle && (
          <span className={`absolute top-1 left-1 text-[8px] font-bold px-1.5 py-0.5 rounded-full border ${statusStyle}`}>
            {statusLabel}
          </span>
        )}
      </div>
      <div className="flex items-center justify-end gap-1 px-0.5">
        {resolvedUrl && (
          <a href={resolvedUrl} target="_blank" rel="noreferrer"
            className="text-[9px] font-semibold text-[#2548AB] hover:underline">View</a>
        )}
        {/* Reviewed photos are the merchant's record — only pending ones are
            the driver's to withdraw (the API enforces this too). Say so
            rather than just omitting the control: with every photo approved,
            the tile offered no action at all and looked broken. */}
        {doc.status === 'pending' && !locked ? (
          <button onClick={() => onDelete(doc)}
            className="text-[9px] font-semibold text-rose-500 hover:text-rose-700">Remove</button>
        ) : (
          <span
            className="text-[9px] font-medium text-gray-400"
            title={doc.status === 'pending'
              ? 'Your vehicle is with the merchant for review. You can change its photos once they approve or reject it.'
              : `A ${doc.status} photo is part of the merchant's review record. Ask them to remove it if it needs replacing.`}
          >
            Locked
          </span>
        )}
      </div>
      {isRejected && doc.review_notes && (
        <p className="text-[9px] text-rose-700 bg-rose-50 border border-rose-100 rounded px-1.5 py-1 leading-snug">
          {doc.review_notes}
        </p>
      )}
    </div>
  );
};

const ADD_TILE_CLASS = 'relative aspect-square rounded-xl overflow-hidden cursor-pointer transition-all border-2 border-dashed border-gray-200 hover:border-[#2548AB]/50 bg-gray-50';

const CameraIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
  </svg>
);

const LockIcon: React.FC = () => (
  <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
  </svg>
);

const GalleryIcon: React.FC = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A1.5 1.5 0 0021.75 19.5V4.5A1.5 1.5 0 0020.25 3H3.75A1.5 1.5 0 002.25 4.5v15A1.5 1.5 0 003.75 21zM13.5 8.25h.008v.008H13.5V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
  </svg>
);

const AddTileFace: React.FC<{ icon: React.ReactNode; label: string; uploading: boolean }> = ({ icon, label, uploading }) => (
  <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-1 text-gray-300">
    {icon}
    {uploading ? (
      <svg className="w-3 h-3 animate-spin text-[#2548AB]" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
    ) : (
      <span className="text-center text-[9px] font-medium leading-tight text-gray-400">{label}</span>
    )}
  </div>
);

/* "Take car photo" opens the camera (phones only — see useCanCapturePhoto);
 * "Add car photo" picks from the gallery or files, several at once. Naming the
 * vehicle keeps either from being mistaken for the driver's own profile photo. */
const AddPhotoTiles: React.FC<{ noun: string; uploading: boolean; onUpload: (files: File[]) => void }> = ({ noun, uploading, onUpload }) => {
  const canCapture = useCanCapturePhoto();
  return (
    <>
      {canCapture && (
        <div className="flex flex-col gap-1">
          <CameraCaptureButton facing="environment" disabled={uploading} className={ADD_TILE_CLASS}
            onCapture={(file) => onUpload([file])}>
            <AddTileFace icon={<CameraIcon />} label={`Take ${noun} photo`} uploading={uploading} />
          </CameraCaptureButton>
        </div>
      )}
      <div className="flex flex-col gap-1">
        <label className={ADD_TILE_CLASS}>
          <AddTileFace icon={canCapture ? <GalleryIcon /> : <CameraIcon />} label={`Add ${noun} photo`} uploading={uploading} />
          {/* `multiple` so a driver can add a whole set in one go. */}
          <input type="file" accept="image/*" multiple className="hidden" disabled={uploading}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              if (files.length) onUpload(files);
            }} />
        </label>
      </div>
    </>
  );
};

/* ------------------------------------------------------------------ */
/* Document list slot                                                    */
/* ------------------------------------------------------------------ */

interface DocSlotProps {
  docType: DriverDocumentType;
  label: string;
  hint: string;
  icon: string;
  doc: DriverDocumentRecord | null;
  uploadingType: DriverDocumentType | null;
  /** Offer "Take photo" beside "Upload" — phones, where it opens the camera. */
  canCapture: boolean;
  onUpload: (docType: DriverDocumentType, file: File) => void;
}

const DocSlot: React.FC<DocSlotProps> = ({ docType, label, hint, icon, doc, uploadingType, canCapture, onUpload }) => {
  const isUploading = uploadingType === docType;
  const isRejected = doc?.status === 'rejected';
  const statusClass = doc ? STATUS_STYLES[doc.status] : 'bg-gray-100 text-gray-500 border-gray-200';
  const statusLabel = doc ? STATUS_LABELS[doc.status] : 'Not uploaded';
  const resolvedDocUrl = resolveDriverFileUrl(doc?.file_url);

  return (
    <div className={`flex flex-wrap gap-3 items-start justify-between rounded-xl border px-4 py-3 transition-colors ${isRejected ? 'border-rose-200 bg-rose-50/40' : 'border-gray-100 bg-gray-50/40 hover:bg-gray-50'}`}>
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <span className="text-xl mt-0.5 shrink-0">{icon}</span>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-[13px] font-semibold text-gray-900">{label}</p>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusClass}`}>
              {statusLabel}
            </span>
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">{hint}</p>
          {doc?.expires_at && (
            <p className={`text-[11px] mt-0.5 font-medium ${
              new Date(doc.expires_at).getTime() < Date.now() ? 'text-rose-600' : 'text-gray-500'
            }`}>
              {new Date(doc.expires_at).getTime() < Date.now() ? 'Expired' : 'Expires'}{' '}
              {formatCalendarDay(doc.expires_at)}
            </p>
          )}
          {/* The same upload / review stamps the merchant's documents panel
              shows, so "Pending" reads as "waiting since Tuesday", not limbo. */}
          {doc && (doc.created_at || doc.reviewed_at) && (
            <p className="text-[11px] text-gray-400 mt-0.5">
              {doc.created_at && <>Uploaded {formatShortDate(doc.created_at)}</>}
              {doc.created_at && doc.reviewed_at && <span className="mx-1.5 text-gray-300">·</span>}
              {doc.reviewed_at && <>Reviewed {formatShortDate(doc.reviewed_at)}</>}
            </p>
          )}
          {isRejected && doc?.review_notes && (
            <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-600 mb-0.5">Reviewer note</p>
              <p className="text-[11px] text-rose-800">{doc.review_notes}</p>
            </div>
          )}
          {resolvedDocUrl && (
            <a href={resolvedDocUrl} target="_blank" rel="noreferrer"
              className="text-[11px] font-semibold text-[#2548AB] hover:underline mt-1 inline-block">
              View upload ↗
            </a>
          )}
        </div>
      </div>
      {/* An upload under review holds still until the merchant decides (the
          API refuses a replacement or removal); a rejected one is re-uploaded. */}
      {doc?.status === 'pending' ? (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
          <LockIcon />
          Locked while under review
        </span>
      ) : (
      <div className="flex items-center gap-2">
        <label className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg cursor-pointer transition-colors ${
          isUploading ? 'bg-gray-100 text-gray-400 cursor-not-allowed' :
          isRejected ? 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm' :
          'bg-[#2548AB] text-white hover:bg-[#1e3d8f] shadow-sm'
        }`}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 12V4m0 0l-3 3m3-3l3 3" />
          </svg>
          {isUploading ? 'Uploading…' : isRejected ? 'Re-upload' : doc ? 'Replace' : 'Upload'}
          <input type="file" accept="image/*,application/pdf" className="hidden" disabled={isUploading}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(docType, f); e.target.value = ''; }} />
        </label>
        {canCapture && (
          <CameraCaptureButton
            facing="environment"
            disabled={isUploading}
            onCapture={(file) => onUpload(docType, file)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer transition-colors ${
              isUploading ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed' : 'border-[#2548AB] text-[#2548AB] hover:bg-[#2548AB]/5'
            }`}
          >
            <CameraIcon className="w-3.5 h-3.5" />
            Take photo
          </CameraCaptureButton>
        )}
      </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Count chip                                                            */
/* ------------------------------------------------------------------ */

/** `openEnded`: `total` is a minimum, not a cap (vehicle photos) — once it is
 *  met the chip shows the real count ("3 added"), never a capped "2/2". */
const CountChip: React.FC<{ uploaded: number; total: number; openEnded?: boolean }> = ({ uploaded, total, openEnded = false }) => (
  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
    uploaded >= total ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
    uploaded > 0 ? 'bg-amber-50 text-amber-700 border-amber-200' :
    'bg-gray-100 text-gray-500 border-gray-200'
  }`}>
    {openEnded && uploaded >= total ? `${uploaded} added` : `${uploaded}/${total}`}
  </span>
);

/* ------------------------------------------------------------------ */
/* Main VehicleTab component                                             */
/* ------------------------------------------------------------------ */

interface Props {
  vehicle: VehicleState;
  setVehicle: React.Dispatch<React.SetStateAction<VehicleState>>;
  vehicleDirty: boolean;
  vehicleSaving: boolean;
  vehicleSubmitting: boolean;
  vehicleError: string | null;
  vehicleErrors: Record<string, string>;
  vehicleStatus: 'pending' | 'verified' | 'rejected' | null;
  vehicleReviewNotes: string | null;
  /** The driver picked a different vehicle type than the one on file and
   *  hasn't saved yet — any photos already uploaded are of the old vehicle. */
  vehicleTypeChanged: boolean;
  handleSaveDraft: () => void | Promise<void>;
  /** Resolves true when the submission reached the server, so the tab can
   *  show an inline confirmation next to the button. `confirm` is asked once
   *  everything checks out, right before the vehicle locks for review. */
  handleSubmitForApproval: (
    photosUploaded: number,
    confirm?: () => Promise<boolean>,
    missingDocuments?: string[],
  ) => Promise<boolean>;
  discardVehicle: () => void;
  /** "Send for approval" stopped because there is no profile photo yet. */
  needsProfilePhoto: boolean;
  hasProfilePhoto: boolean;
  /** The profile-photo card, shown right here while `needsProfilePhoto` so
   *  the driver adds the photo without leaving the vehicle form. */
  profilePhotoPrompt: React.ReactNode;
}

const VehicleTab: React.FC<Props> = ({
  vehicle,
  setVehicle,
  vehicleDirty,
  vehicleSaving,
  vehicleSubmitting,
  vehicleError,
  vehicleErrors,
  vehicleStatus,
  vehicleReviewNotes,
  vehicleTypeChanged,
  handleSaveDraft,
  handleSubmitForApproval,
  discardVehicle,
  needsProfilePhoto,
  hasProfilePhoto,
  profilePhotoPrompt,
}) => {
  const [documents, setDocuments] = useState<DriverDocumentRecord[]>([]);
  const canCapture = useCanCapturePhoto();

  // The portal gate counts documents and vehicle photos, but it was only
  // re-read after a *settings save*. Deleting a document is not a save, so a
  // driver who removed their papers kept full access for the rest of the
  // session — the exact opposite of what the gate exists to enforce. Re-read
  // `/driver/me` whenever the document set changes, so the gate closes again
  // immediately.
  const { refresh: refreshOnboarding, profile: driverProfile } = useDriverOnboarding();
  const docsSignature = documents.map((d) => `${d.id}:${d.status}`).join('|');
  const docsSyncedOnce = useRef(false);
  useEffect(() => {
    // Skip the first run — that's the initial load, and the gate was just
    // evaluated by the provider's own fetch.
    if (!docsSyncedOnce.current) { docsSyncedOnce.current = true; return; }
    void refreshOnboarding();
  }, [docsSignature, refreshOnboarding]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [uploadingType, setUploadingType] = useState<DriverDocumentType | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  // Upload pending deletion - the slot "Remove" buttons open the shared
  // ConfirmDialog (replaces the old window.confirm) before handleDelete runs.
  const [pendingDelete, setPendingDelete] = useState<DriverDocumentRecord | null>(null);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  // Post-submit confirmation shown inline next to the "Send for approval"
  // button. The page-level `feedback` banner renders at the very top of the
  // settings column — off-screen while the driver is scrolled down to the
  // button — so on its own a successful submit felt like nothing happened.
  // This local note (plus scrolling it into view) makes the success obvious.
  const [submitConfirmed, setSubmitConfirmed] = useState(false);
  const submitConfirmRef = useRef<HTMLDivElement>(null);
  // "Go to documents" on the missing-documents notice scrolls here.
  const documentsCardRef = useRef<HTMLDivElement>(null);

  // Drop the confirmation the moment the driver edits again — a lingering
  // "sent for approval" note beside freshly-changed, not-yet-submitted fields
  // would misrepresent the state.
  useEffect(() => {
    if (vehicleDirty) setSubmitConfirmed(false);
  }, [vehicleDirty]);

  const loadDocs = useCallback(async () => {
    setDocsLoading(true);
    setDocsError(null);
    try {
      setDocuments(await fetchDriverDocuments());
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : 'Could not load documents.');
    } finally {
      setDocsLoading(false);
    }
  }, []);

  useEffect(() => { void loadDocs(); }, [loadDocs]);

  const latestByType = (docType: DriverDocumentType): DriverDocumentRecord | null =>
    documents
      .filter((d) => d.doc_type === docType)
      // Newest first — id breaks same-second ties, matching the API's
      // latest('id'); a re-upload made in the same second as the upload it
      // replaces must be the one this reads as current.
      .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime() || b.id - a.id)[0] ?? null;

  const handleUpload = async (docType: DriverDocumentType, file: File) => {
    setDocsError(null);
    setSuccessMessage(null);
    setUploadingType(docType);
    const wasRejected = documents.some((d) => d.doc_type === docType && d.status === 'rejected');
    try {
      const compressed = await compressImage(file);
      await uploadDriverDocument(docType, compressed);
      await loadDocs();
      setSuccessMessage(wasRejected ? 'Re-uploaded - the reviewer will take another look.' : 'Uploaded. Awaiting review.');
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploadingType(null);
    }
  };

  const handleDelete = async (doc: DriverDocumentRecord) => {
    setDocsError(null);
    try {
      await deleteDriverDocument(doc.id);
      await loadDocs();
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : 'Could not delete.');
    }
  };

  // Upload several photos in one pick. Sequential rather than parallel so the
  // per-request 60 s timeout isn't fighting N concurrent uploads on mobile data.
  const handleUploadPhotos = async (files: File[]) => {
    setDocsError(null);
    setSuccessMessage(null);
    setUploadingType(VEHICLE_PHOTO_UPLOAD_TYPE);
    let added = 0;
    try {
      for (const file of files) {
        await uploadDriverDocument(VEHICLE_PHOTO_UPLOAD_TYPE, await compressImage(file));
        added += 1;
      }
      setSuccessMessage(added === 1 ? 'Photo added. Awaiting review.' : `${added} photos added. Awaiting review.`);
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      await loadDocs();
      setUploadingType(null);
    }
  };

  // Everything this form asks for is driven by the selected vehicle type — a
  // bicycle courier isn't chased for a licence plate, a registration
  // certificate or paperwork they can't produce.
  const req = getVehicleRequirements(vehicle.type);

  // The whole gallery, oldest first so tiles don't reshuffle on each upload.
  // Legacy fixed-angle rows sit alongside newly-added `vehicle_photo` ones.
  const vehiclePhotos = documents
    .filter((d) => isVehiclePhotoType(d.doc_type))
    .sort((a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime());

  const photosUploaded = vehiclePhotos.length;
  const docsUploaded = req.documents.filter((t) => latestByType(t.id) !== null).length;
  // The documents go in before the vehicle is sent — the merchant reviews
  // the application whole (the API refuses it otherwise).
  const missingDocuments = req.documents
    .filter((t) => { const d = latestByType(t.id); return !d || d.status === 'rejected'; })
    .map((t) => t.label);

  // Expired / expiring-soon warning under the insurance date — the merchant
  // sees the expired state on the driver detail, so the driver must too.
  const insuranceExpiry = insuranceExpiryState(vehicle.insuranceExpiry);

  // Saving keeps the approval but overwrites the driver's own copy of the
  // approved values, so before this the only route back was retyping them from
  // memory. The server freezes them at approval time; read them off the shared
  // `/driver/me` profile the portal gate already loads rather than re-fetching.
  // The snapshot only changes when the merchant approves again, so a value
  // cached since page load is never stale.
  const approvedVehicle = useMemo(() => {
    const snapshot = driverProfile?.vehicle_approved_snapshot;
    return snapshot ? approvedToVehicleState(snapshot) : null;
  }, [driverProfile]);
  const canRestoreApproved = approvedVehicle !== null && !sameVehicleState(approvedVehicle, vehicle);

  // Review lock: sent for approval, the vehicle holds still until the merchant
  // decides (the API refuses changes). An approved vehicle is read-only until
  // the driver chooses to change it; those changes go back to review.
  const underReview = vehicleStatus === 'pending';
  const [editingApproved, setEditingApproved] = useState(false);
  const editable = !underReview && (vehicleStatus !== 'verified' || editingApproved || vehicleDirty);
  // Under review, photos can only be added when the merchant rejected enough
  // of them to ask for a re-shoot.
  const usablePhotos = vehiclePhotos.filter((d) => d.status !== 'rejected').length;
  const canAddPhotos = !underReview || usablePhotos < req.minPhotos;

  // "Send for approval" asks before the vehicle locks — the driver can't take
  // it back until the merchant approves or rejects it.
  const [confirmingSend, setConfirmingSend] = useState(false);
  const confirmResolver = useRef<((ok: boolean) => void) | null>(null);
  const confirmSend = () => new Promise<boolean>((resolve) => {
    confirmResolver.current = resolve;
    setConfirmingSend(true);
  });
  const settleConfirm = (ok: boolean) => {
    setConfirmingSend(false);
    confirmResolver.current?.(ok);
    confirmResolver.current = null;
  };

  const handleSubmitClick = async () => {
    setSubmitConfirmed(false);
    const ok = await handleSubmitForApproval(photosUploaded, confirmSend, missingDocuments);
    if (ok) {
      setEditingApproved(false);
      setSubmitConfirmed(true);
      // The submit button sits near the bottom of a long form; pull the
      // confirmation into view so the driver actually sees it land.
      requestAnimationFrame(() =>
        submitConfirmRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      );
    }
  };

  // The photo check parked the submission. Once a photo is on file, carry on
  // with it rather than make the driver press "Send for approval" again.
  useEffect(() => {
    if (needsProfilePhoto && hasProfilePhoto) void handleSubmitClick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsProfilePhoto, hasProfilePhoto]);

  return (
    <div className="space-y-5">

      {/* Vehicle approval status banner */}
      <VehicleApprovalBanner status={vehicleStatus} notes={vehicleReviewNotes} />

      {/* ---- Vehicle details + photos (combined card) ---- */}
      <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${vehicleDirty ? DIRTY_RING_CLASS : ''}`}>

        {/* Card header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[13px] font-semibold text-gray-900">Vehicle details</h3>
              <VehicleStatusChip status={vehicleStatus} />
              {vehicleDirty && <EditingBadge />}
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">Your vehicle information is shared with dispatch and customers</p>
          </div>
        </div>

        <div className="p-6 space-y-5">

          {/* Vehicle type picker */}
          <div>
            <label className={LABEL_CLASS}>Vehicle type<RequiredMark /></label>
            <div className="grid grid-cols-5 gap-2 mt-1">
              {VEHICLE_TYPE_OPTIONS.map((opt) => {
                const Icon = VEHICLE_ICONS[opt.value];
                return (
                  // Switching type deliberately does NOT blank the fields
                  // the new type hides: car → bicycle → car used to wipe
                  // the typed plate/fuel/insurance from local state (it
                  // only "came back" on reload, from the untouched server
                  // copy). Rendering below hides those fields per the
                  // requirements map, and buildVehiclePayload sends
                  // explicit nulls for hidden fields at save time — so
                  // nothing stale reaches the server and nothing typed
                  // is lost.
                  <button
                    key={opt.value}
                    type="button"
                    disabled={!editable}
                    onClick={() => setVehicle(v => ({ ...v, type: opt.value }))}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 px-1 rounded-xl border text-[10px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                      vehicle.type === opt.value
                        ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB] shadow-sm'
                        : 'border-gray-200 text-gray-500 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {Icon && <Icon className="w-5 h-5" />}
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {vehicleErrors.type && <p className="mt-1 text-[11px] text-rose-600">{vehicleErrors.type}</p>}
          </div>

          {/* License plate - hidden for unregistered vehicles (bicycle) */}
          {req.plate !== 'hidden' && (
            <div>
              <label className={LABEL_CLASS}>License plate{req.plate === 'required' && <RequiredMark />}</label>
              <input
                type="text"
                value={vehicle.plate}
                onChange={(e) => setVehicle(v => ({ ...v, plate: e.target.value.toUpperCase() }))}
                placeholder="e.g. ABC-1234"
                disabled={!editable}
                className={`${FIELD_CLASS} font-mono tracking-widest uppercase`}
              />
              {vehicleErrors.plate && <p className="mt-1 text-[11px] text-rose-600">{vehicleErrors.plate}</p>}
            </div>
          )}

          {/* Make + Model */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS}>Brand{req.make === 'required' && <RequiredMark />}</label>
              <input type="text" value={vehicle.make}
                onChange={(e) => setVehicle(v => ({ ...v, make: e.target.value }))}
                placeholder={req.makePlaceholder} className={FIELD_CLASS} disabled={!editable} />
              {vehicleErrors.make && <p className="mt-1 text-[11px] text-rose-600">{vehicleErrors.make}</p>}
            </div>
            <div>
              <label className={LABEL_CLASS}>Model{req.model === 'required' && <RequiredMark />}</label>
              <input type="text" value={vehicle.model}
                onChange={(e) => setVehicle(v => ({ ...v, model: e.target.value }))}
                placeholder={req.modelPlaceholder} className={FIELD_CLASS} disabled={!editable} />
              {vehicleErrors.model && <p className="mt-1 text-[11px] text-rose-600">{vehicleErrors.model}</p>}
            </div>
          </div>

          {/* Year + Color + Fuel - a bicycle has no fuel type, so it drops to
              two columns rather than leaving a dead select behind. */}
          <div className={`grid grid-cols-1 gap-4 ${req.fuelType === 'hidden' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            <div>
              <label className={LABEL_CLASS}>Year</label>
              <input type="number" min={1980} max={new Date().getFullYear() + 1}
                value={vehicle.year}
                onChange={(e) => setVehicle(v => ({ ...v, year: e.target.value }))}
                placeholder="e.g. 2022" className={FIELD_CLASS} disabled={!editable} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Color</label>
              <input type="text" value={vehicle.color}
                onChange={(e) => setVehicle(v => ({ ...v, color: e.target.value }))}
                placeholder="e.g. White, Silver" className={FIELD_CLASS} disabled={!editable} />
            </div>
            {req.fuelType !== 'hidden' && (
              <div>
                <label className={LABEL_CLASS}>Fuel type</label>
                <select value={vehicle.fuelType}
                  onChange={(e) => setVehicle(v => ({ ...v, fuelType: e.target.value }))}
                  disabled={!editable}
                  className={`${FIELD_CLASS} appearance-none cursor-pointer`}>
                  <option value="">Select…</option>
                  {FUEL_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* ---- Vehicle photo gallery - inside vehicle card ---- */}
          <div className="border-t border-gray-100 pt-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-[12px] font-semibold text-gray-800">Vehicle photos<RequiredMark /></p>
                  <CountChip uploaded={photosUploaded} total={req.minPhotos} openEnded />
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Add {req.minPhotos === 1 ? 'at least one photo' : `at least ${req.minPhotos} photos`} of your {req.noun} — as many as you like, images only
                </p>
              </div>
            </div>

            {/* The photos on file belong to whatever vehicle was on the record
                when they were taken. Changing the type without replacing them
                would send the merchant a bicycle to approve as a van. */}
            {vehicleTypeChanged && photosUploaded > 0 && (
              <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                You changed your vehicle type. These photos are of your previous {req.noun === 'bicycle' ? 'vehicle' : 'vehicle'} — remove them and add photos of the {req.noun} you're registering.
              </div>
            )}

            {docsError && (
              <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
                <span className="text-[11px] font-medium text-rose-700">{docsError}</span>
                <button type="button" onClick={() => void loadDocs()}
                  className="shrink-0 text-[10px] font-semibold text-rose-700 underline hover:text-rose-900">Retry</button>
              </div>
            )}
            {successMessage && (
              <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700">{successMessage}</div>
            )}

            {/* Fixed 4-column grid: tiles keep a consistent size however many
                photos there are, and the row simply wraps past four. */}
            {docsLoading && documents.length === 0 ? (
              <div className="grid grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="aspect-square rounded-xl bg-gray-100 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-3">
                {vehiclePhotos.map((doc, i) => (
                  <PhotoTile
                    key={doc.id}
                    doc={doc}
                    index={i}
                    locked={underReview}
                    onDelete={(d) => setPendingDelete(d)}
                  />
                ))}
                {canAddPhotos && (
                  <AddPhotoTiles
                    noun={req.noun}
                    uploading={uploadingType === VEHICLE_PHOTO_UPLOAD_TYPE}
                    onUpload={(files) => void handleUploadPhotos(files)}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ---- Insurance card - not shown for uninsurable vehicles (bicycle) ---- */}
      {req.insurance !== 'hidden' && (
        <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${vehicleDirty ? DIRTY_RING_CLASS : ''}`}>
          <div className="px-6 py-4 border-b border-gray-100">
            <h3 className="text-[13px] font-semibold text-gray-900">Insurance</h3>
            {/* These two fields are `insurance: 'optional'` in
                vehicleRequirements.ts and nothing gates on them. What IS
                required is the insurance certificate in Documents — so the
                copy names that instead of calling optional fields required. */}
            <p className="text-[11px] text-gray-500 mt-0.5">Optional reference details. The one that's required for approval is your insurance certificate, under Documents above.</p>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Policy number</label>
                <input type="text" value={vehicle.insurancePolicy}
                  onChange={(e) => setVehicle(v => ({ ...v, insurancePolicy: e.target.value }))}
                  placeholder="e.g. POL-1234567" className={FIELD_CLASS} disabled={!editable} />
              </div>
              <div>
                <label className={LABEL_CLASS}>Expiry date</label>
                <input type="date" value={vehicle.insuranceExpiry}
                  onChange={(e) => setVehicle(v => ({ ...v, insuranceExpiry: e.target.value }))}
                  className={FIELD_CLASS} disabled={!editable} />
                {insuranceExpiry && (
                  <p className={`mt-1 text-[11px] font-medium ${insuranceExpiry.state === 'expired' ? 'text-rose-600' : 'text-amber-700'}`}>
                    {insuranceExpiry.state === 'expired'
                      ? `Expired on ${insuranceExpiry.label} — renew it and upload the new certificate in the documents list below.`
                      : `Expires ${insuranceExpiry.days === 0 ? 'today' : `in ${insuranceExpiry.days} day${insuranceExpiry.days === 1 ? '' : 's'}`} (${insuranceExpiry.label}).`}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---- Save / Submit row ---- */}
      <div className="space-y-3">
        {vehicleError && <ErrorBanner message={vehicleError} />}
        {needsProfilePhoto && !hasProfilePhoto && profilePhotoPrompt}
        {/* Both notes track the live state: they go the moment the upload lands, not on the next send. */}
        {vehicleErrors.photos && photosUploaded < req.minPhotos && (
          <p className="text-[11px] text-rose-600 font-medium">{vehicleErrors.photos}</p>
        )}
        {/* Said up front, not only after a refused send — the Documents card
            sits below these buttons. */}
        {editable && !docsLoading && missingDocuments.length > 0 && (
          <MissingDocumentsNotice
            labels={missingDocuments}
            emphasised={!!vehicleErrors.documents}
            onShowDocuments={() => documentsCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          />
        )}
        {vehicleDirty && <UnsavedReminder />}

        {underReview ? (
          <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <LockIcon />
            Locked while the merchant reviews your vehicle.
          </p>
        ) : !editable ? (
          // Approved: read-only until the driver chooses to change it.
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setEditingApproved(true)}
              className="inline-flex items-center gap-2 px-5 py-2 border border-[#2548AB] text-[#2548AB] text-[12px] font-semibold rounded-lg hover:bg-[#2548AB]/5 transition-colors"
            >
              Change vehicle details
            </button>
            <p className="text-[11px] text-gray-500">Changes go back to the merchant for review before they're used.</p>
          </div>
        ) : (
        <>
        {/* Required fields note */}
        <p className="text-[11px] text-gray-400">
          Fields marked <RequiredMark /> are required before sending for approval.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {/* Save progress - persists data without submitting for review.
              Not offered once the vehicle is approved: changes to an approved
              vehicle must be reviewed, so they go through "Send for approval"
              (the API refuses a plain save that changes it). */}
          {vehicleDirty && vehicleStatus !== 'verified' && (
            <button
              onClick={() => void handleSaveDraft()}
              disabled={vehicleSaving || vehicleSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 border border-[#2548AB] text-[#2548AB] text-[12px] font-semibold rounded-lg hover:bg-[#2548AB]/5 transition-colors disabled:opacity-60"
            >
              {vehicleSaving ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Saving…
                </>
              ) : 'Save progress'}
            </button>
          )}

          {/* Send for approval - validates required fields + photos, then submits */}
          <button
            onClick={() => void handleSubmitClick()}
            disabled={vehicleSaving || vehicleSubmitting || (vehicleStatus === 'verified' && !vehicleDirty)}
            className="inline-flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white text-[12px] font-semibold rounded-lg hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-60"
          >
            {vehicleSubmitting ? (
              <>
                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Submitting…
              </>
            ) : vehicleStatus === 'verified' ? 'Send changes for approval' : 'Send for approval'}
          </button>

          {vehicleStatus === 'verified' ? (
            // Leaves the approved vehicle exactly as it was.
            <button onClick={() => { discardVehicle(); setEditingApproved(false); }} disabled={vehicleSaving || vehicleSubmitting}
              className="px-5 py-2 text-[12px] font-medium text-gray-700 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50">
              Cancel
            </button>
          ) : vehicleDirty && (
            <button onClick={discardVehicle} disabled={vehicleSaving || vehicleSubmitting}
              className="px-5 py-2 text-[12px] font-medium text-gray-700 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50">
              Discard changes
            </button>
          )}

          {/* "Discard changes" only reaches as far back as the last save. This
              one reaches the merchant-approved values, which is the state a
              driver who changed their mind actually wants. It only fills the
              form — the driver still saves or submits deliberately. */}
          {canRestoreApproved && (
            <button
              type="button"
              onClick={() => { if (approvedVehicle) setVehicle({ ...approvedVehicle }); }}
              disabled={vehicleSaving || vehicleSubmitting}
              title="Puts the last approved values back in the form. Nothing is sent until you save or send for approval."
              className="px-5 py-2 text-[12px] font-medium text-gray-700 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Restore approved details
            </button>
          )}
        </div>
        </>
        )}

        {/* Inline confirmation - the driver clicked a button way down this long
            page, so confirm the submission right here rather than only in the
            off-screen page-top banner. */}
        {submitConfirmed && (
          <div
            ref={submitConfirmRef}
            role="status"
            className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3"
          >
            <svg className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <p className="text-[12px] font-semibold text-emerald-800">Sent for approval</p>
              <p className="text-[11px] text-emerald-700 mt-0.5">The merchant is reviewing your vehicle details. You'll be notified once it's approved — usually within 24 hours.</p>
            </div>
          </div>
        )}
      </div>

      {/* ---- Identity & compliance documents card ---- */}
      <div ref={documentsCardRef} className="scroll-mt-24 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-[13px] font-semibold text-gray-900">Documents</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">Each upload goes straight to the merchant for review — expect a decision within 24 hours. You can't replace or remove it until they approve or reject it.</p>
          </div>
          {!docsLoading && <CountChip uploaded={docsUploaded} total={req.documents.length} />}
        </div>
        <div className="p-5 space-y-2">
          {req.documents.map((type) => (
            <DocSlot
              key={type.id}
              docType={type.id}
              label={type.label}
              hint={type.hint}
              icon={type.icon}
              doc={latestByType(type.id)}
              uploadingType={uploadingType}
              canCapture={canCapture}
              onUpload={(t, f) => void handleUpload(t, f)}
            />
          ))}
          <p className="text-[10px] text-gray-400 px-1 pt-1">Accepted formats: JPG, PNG, PDF - max 10 MB per file.</p>
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove this upload?"
        message="The photo or document is deleted and you'll need to upload it again."
        confirmLabel="Remove upload"
        variant="danger"
        onConfirm={() => {
          const doc = pendingDelete;
          setPendingDelete(null);
          if (doc) void handleDelete(doc);
        }}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={confirmingSend}
        title="Send your vehicle for review?"
        message="The merchant will review your vehicle details, photos and documents. Until they approve or reject them, you won't be able to change or remove anything you've sent."
        confirmLabel="Send for review"
        cancelLabel="Keep editing"
        variant="primary"
        onConfirm={() => settleConfirm(true)}
        onCancel={() => settleConfirm(false)}
      />

    </div>
  );
};

export default VehicleTab;
