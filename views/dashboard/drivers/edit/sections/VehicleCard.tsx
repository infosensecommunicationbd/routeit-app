import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { DriverVehicleType, DriverDocumentRecord } from '../../../../../services/drivers';
import {
  fetchDriverDocumentRecords,
  uploadDriverDocumentAsMerchant,
  deleteDriverDocumentAsMerchant,
  resolveDriverDocumentUrl,
} from '../../../../../services/drivers';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import ReviewStatusPill from '../../components/ReviewStatusPill';
import { BicycleIcon, BikeIcon, CarIcon, VanIcon, TruckIcon } from '../../components/DriverIcons';
import { getFuelLabel } from '../../components/DriverHelpers';
import { isVehiclePhotoType, VEHICLE_PHOTO_UPLOAD_TYPE, getVehicleRequirements } from '../../../../../services/vehicleRequirements';
import { INPUT_CLS, LABEL_CLS } from './constants';

const VEHICLE_OPTIONS: { value: DriverVehicleType; label: string }[] = [
  { value: 'bicycle', label: 'Bicycle' },
  { value: 'bike',    label: 'Motorbike' },
  { value: 'car',     label: 'Car' },
  { value: 'van',     label: 'Van' },
  { value: 'truck',   label: 'Truck' },
];

const renderVehicleIcon = (value: DriverVehicleType) => {
  switch (value) {
    case 'bicycle': return <BicycleIcon />;
    case 'bike':    return <BikeIcon />;
    case 'car':     return <CarIcon />;
    case 'van':     return <VanIcon />;
    case 'truck':   return <TruckIcon />;
  }
};

type VehicleApprovalStatus = 'pending' | 'verified' | 'rejected';

/* ------------------------------------------------------------------ */
/* Merchant photo review slot                                            */
/* ------------------------------------------------------------------ */

interface MerchantPhotoTileProps {
  record: DriverDocumentRecord;
  index: number;
  onView: () => void;
  /** Remove the photo outright — for one uploaded in error or superseded.
   *  Reviewing (approve / reject / undo) happens on the Verification tab. */
  onDelete: () => void;
  isDeleting: boolean;
}

const PHOTO_RING: Record<VehicleApprovalStatus, string> = {
  pending: 'ring-1 ring-amber-300',
  verified: 'ring-2 ring-emerald-400',
  rejected: 'ring-2 ring-rose-400',
};

const MerchantPhotoTile: React.FC<MerchantPhotoTileProps> = ({ record, index, onView, onDelete, isDeleting }) => {
  const fileUrl = record.file_url ? resolveDriverDocumentUrl(record.file_url) : null;

  return (
    <div className={`relative aspect-square overflow-hidden rounded-xl bg-gray-50 dark:bg-slate-700 ${PHOTO_RING[record.status as VehicleApprovalStatus]}`}>
      <button
        type="button"
        disabled={!fileUrl}
        onClick={onView}
        className="group block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]"
        aria-label={`View vehicle photo ${index + 1}`}
      >
        {fileUrl && (
          <>
            <img src={fileUrl} alt={`Vehicle photo ${index + 1}`} className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
              <span className="rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">View</span>
            </span>
          </>
        )}
      </button>
      <ReviewStatusPill status={record.status} size="xs" className="absolute left-1 top-1" />
      <button
        type="button"
        onClick={onDelete}
        disabled={isDeleting}
        title="Remove this photo"
        aria-label={`Remove vehicle photo ${index + 1}`}
        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white shadow-sm transition-colors hover:bg-rose-600 disabled:opacity-40"
      >
        {isDeleting ? (
          <span className="text-[8px] font-bold">…</span>
        ) : (
          <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
      </button>
    </div>
  );
};

/** Merchant-side "add a photo on the driver's behalf" tile — captured during
 *  onboarding before the driver has the app. */
const MerchantAddPhotoTile: React.FC<{ isUploading: boolean; onUpload: (files: File[]) => void }> = ({ isUploading, onUpload }) => (
  <label className={`relative flex aspect-square flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border-2 border-dashed transition-colors cursor-pointer ${
    isUploading ? 'border-gray-200 text-gray-300 cursor-default' : 'border-gray-200 text-gray-400 hover:border-[#2548AB]/50 hover:text-[#2548AB]'
  } bg-gray-50 dark:bg-slate-700/40 dark:border-slate-600`}>
    <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
    </svg>
    <span className="text-[9px] font-semibold">{isUploading ? 'Uploading…' : 'Add photo'}</span>
    <input
      type="file"
      accept="image/*"
      multiple
      className="sr-only"
      disabled={isUploading}
      onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = '';
        if (files.length) onUpload(files);
      }}
    />
  </label>
);

/* ------------------------------------------------------------------ */
/* VehicleCard props / component                                        */
/* ------------------------------------------------------------------ */

interface VehicleCardProps {
  driverId: number;
  vehicleType: DriverVehicleType;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: string;
  vehicleColor: string;
  vehiclePlate: string;
  vehicleFuelType: string;
  onVehicleTypeChange: (v: DriverVehicleType) => void;
  onVehicleModelChange: (v: string) => void;
  onVehiclePlateChange: (v: string) => void;
  vehicleStatus: VehicleApprovalStatus | null;
  /** Opens the detail page's Verification tab — approvals live there. */
  onReviewVehicle: () => void;
}

const VehicleCard: React.FC<VehicleCardProps> = ({
  driverId,
  vehicleType,
  vehicleMake,
  vehicleModel,
  vehicleYear,
  vehicleColor,
  vehiclePlate,
  vehicleFuelType,
  onVehicleTypeChange,
  onVehicleModelChange,
  onVehiclePlateChange,
  vehicleStatus,
  onReviewVehicle,
}) => {

  const infoItems = [
    vehicleMake  && { label: 'Brand', value: vehicleMake },
    vehicleYear  && { label: 'Year',  value: vehicleYear },
    vehicleColor && { label: 'Color', value: vehicleColor },
    vehicleFuelType && { label: 'Fuel', value: getFuelLabel(vehicleFuelType) },
  ].filter(Boolean) as { label: string; value: string }[];

  // What this vehicle type actually owes — same table the driver's form reads,
  // so the two sides can't state different minimums.
  const vehicleRequirements = getVehicleRequirements(vehicleType);
  const minPhotos = vehicleRequirements.minPhotos;

  /* ---- Vehicle photos state ---- */
  const [photos, setPhotos] = useState<DriverDocumentRecord[]>([]);
  const [photosLoading, setPhotosLoading] = useState(true);
  const [deletingPhotoId, setDeletingPhotoId] = useState<number | null>(null);
  const [pendingPhotoDelete, setPendingPhotoDelete] = useState<DriverDocumentRecord | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);

  const loadPhotos = useCallback(async () => {
    setPhotosLoading(true);
    setPhotoMsg(null);
    try {
      const records = await fetchDriverDocumentRecords(driverId);
      setPhotos(records.filter((r) => isVehiclePhotoType(r.doc_type)));
    } catch (err) {
      console.error('Failed to load vehicle photos', err);
      setPhotoMsg(err instanceof Error ? err.message : 'Could not load vehicle photos.');
    } finally {
      setPhotosLoading(false);
    }
  }, [driverId]);

  useEffect(() => { void loadPhotos(); }, [loadPhotos]);

  // The full gallery, oldest first. There are no fixed angles any more, so
  // every row is its own tile and reviews are keyed by document id — keying by
  // doc_type would have collapsed the whole gallery into one control.
  const galleryPhotos = useMemo(
    () => [...photos].sort((a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime()),
    [photos],
  );
  const pendingPhotos = galleryPhotos.filter((p) => p.status === 'pending').length;

  // Removing a photo is not the same as rejecting it: reject keeps the record
  // and asks the driver to re-shoot, delete drops it entirely (uploaded in
  // error, or superseded). The minimum-photo rule then simply reads short
  // again, so the driver is re-asked through the normal path.
  const handleDeletePhoto = async (record: DriverDocumentRecord) => {
    setDeletingPhotoId(record.id);
    setPhotoMsg(null);
    try {
      await deleteDriverDocumentAsMerchant(driverId, record.id);
      setPhotos((prev) => prev.filter((p) => p.id !== record.id));
    } catch (err) {
      console.error('Failed to delete vehicle photo', err);
      setPhotoMsg(err instanceof Error ? err.message : 'Could not remove the photo.');
    } finally {
      setDeletingPhotoId(null);
      setPendingPhotoDelete(null);
    }
  };

  const handleUploadPhotos = async (files: File[]) => {
    if (files.some((f) => f.size > 10 * 1024 * 1024)) {
      setPhotoMsg('Each file must be under 10 MB.');
      return;
    }
    setUploadingPhoto(true);
    setPhotoMsg(null);
    try {
      for (const file of files) {
        await uploadDriverDocumentAsMerchant(driverId, VEHICLE_PHOTO_UPLOAD_TYPE, file);
      }
    } catch (err) {
      console.error('Failed to upload vehicle photo', err);
      setPhotoMsg(err instanceof Error ? err.message : 'Could not upload the photo.');
    } finally {
      await loadPhotos();
      setUploadingPhoto(false);
    }
  };

  const photosUploaded = galleryPhotos.length;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden dark:bg-slate-800/60 dark:border-slate-700">

      {/* Card header */}
      <div className="px-5 py-4 border-b border-gray-100 dark:border-slate-700 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">Vehicle</h2>
          <p className="text-[11px] text-gray-500 mt-0.5 dark:text-slate-400">Driver's registered delivery vehicle</p>
        </div>
        {vehicleStatus && <ReviewStatusPill status={vehicleStatus} />}
      </div>

      {/* Read-only info strip - make/year/color/fuel */}
      {infoItems.length > 0 && (
        <div className="px-5 py-2.5 bg-gray-50/60 dark:bg-slate-800/40 border-b border-gray-100 dark:border-slate-700 flex flex-wrap gap-x-4 gap-y-1">
          {infoItems.map(({ label, value }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{label}</span>
              <span className="text-[11px] font-medium text-gray-700 dark:text-slate-300">{value}</span>
            </div>
          ))}
        </div>
      )}

      <div className="p-5 space-y-4">

        {/* Vehicle type picker */}
        <div>
          <label className={LABEL_CLS}>Vehicle type</label>
          <div className="grid grid-cols-5 gap-2 mt-1">
            {VEHICLE_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => onVehicleTypeChange(value)}
                title={label}
                className={`flex flex-col items-center gap-1.5 py-2.5 px-1.5 rounded-xl border transition-all text-[10px] font-semibold ${
                  vehicleType === value
                    ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB]'
                    : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50 hover:border-gray-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {renderVehicleIcon(value)}
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Model + Plate */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Model</label>
            <input
              value={vehicleModel}
              onChange={(e) => onVehicleModelChange(e.target.value)}
              className={INPUT_CLS}
              placeholder="e.g. Toyota Corolla"
            />
          </div>
          <div>
            <label className={LABEL_CLS}>License plate</label>
            <input
              value={vehiclePlate}
              onChange={(e) => onVehiclePlateChange(e.target.value.toUpperCase())}
              className={`${INPUT_CLS} font-mono tracking-widest uppercase`}
              placeholder="e.g. ABC-1234"
            />
          </div>
        </div>

        {/* Vehicle photos - open-ended review gallery, one tile per upload */}
        <div className="border-t border-gray-100 dark:border-slate-700 pt-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-[12px] font-semibold text-gray-800 dark:text-slate-200">Vehicle photos</p>
                {!photosLoading && (
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    photosUploaded > 0
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-gray-100 text-gray-500 border-gray-200'
                  }`}>
                    {photosUploaded} uploaded
                  </span>
                )}
              </div>
              {/* The driver's own form states this minimum; the merchant side
                  did not, so a merchant reviewing an under-supplied vehicle had
                  no way to know how many photos were actually owed. */}
              <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
                {/* Two sentences, two text nodes: each starts with a capital. */}
                <span>{minPhotos === 1 ? 'At least one photo' : `At least ${minPhotos} photos`} required for a {vehicleRequirements.noun}.</span>{' '}
                <span>
                  {vehicleStatus === 'verified'
                    ? 'This vehicle is approved.'
                    : vehicleStatus === 'rejected'
                    ? 'This vehicle was rejected — the driver can fix it and resubmit.'
                    : vehicleStatus === 'pending'
                    ? 'This vehicle is waiting for your approval.'
                    : 'The driver has not submitted this vehicle for review yet.'}
                </span>
              </p>
            </div>
            {/* The review hand-off sits beside the photos it's about — it used
                to be a footer below the whole card, far from what it acts on.
                Approve / reject happens on the Verification tab. */}
            <button
              type="button"
              onClick={onReviewVehicle}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                pendingPhotos > 0 || vehicleStatus === 'pending'
                  ? 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
                  : 'border border-[#2548AB]/30 bg-white text-[#2548AB] hover:bg-[#2548AB]/5 dark:border-blue-400/40 dark:bg-transparent dark:text-blue-300 dark:hover:bg-blue-500/10'
              }`}
            >
              {pendingPhotos > 0
                ? `Verify ${pendingPhotos} pending photo${pendingPhotos === 1 ? '' : 's'}`
                : vehicleStatus === 'pending'
                ? 'Review vehicle'
                : 'Open verification'}
              <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>

          {photoMsg && (
            <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">{photoMsg}</div>
          )}

          {photosLoading ? (
            <div className="grid grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="aspect-square rounded-xl bg-gray-100 dark:bg-slate-700 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-3">
              {galleryPhotos.map((record, i) => (
                <MerchantPhotoTile
                  key={record.id}
                  record={record}
                  index={i}
                  onView={() => { if (record.file_url) setViewerUrl(resolveDriverDocumentUrl(record.file_url)); }}
                  onDelete={() => setPendingPhotoDelete(record)}
                  isDeleting={deletingPhotoId === record.id}
                />
              ))}
              <MerchantAddPhotoTile
                isUploading={uploadingPhoto}
                onUpload={(files) => void handleUploadPhotos(files)}
              />
            </div>
          )}
        </div>

      </div>

      {/* Inline photo viewer */}
      {viewerUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setViewerUrl(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <img src={viewerUrl} alt="Vehicle photo" className="max-w-full max-h-[85vh] rounded-xl object-contain" />
            <button
              onClick={() => setViewerUrl(null)}
              className="absolute -top-3 -right-3 w-7 h-7 rounded-full bg-white text-gray-700 hover:bg-gray-100 flex items-center justify-center shadow"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingPhotoDelete !== null}
        title="Remove this photo?"
        message="The photo is deleted for good. If the vehicle then has fewer photos than it needs, the driver is asked for another. To ask for a re-shoot with a note instead, reject it on the Verification tab."
        confirmLabel="Remove"
        variant="danger"
        isBusy={pendingPhotoDelete ? deletingPhotoId === pendingPhotoDelete.id : false}
        onConfirm={() => { if (pendingPhotoDelete) void handleDeletePhoto(pendingPhotoDelete); }}
        onCancel={() => setPendingPhotoDelete(null)}
      />
    </div>
  );
};

export default VehicleCard;
