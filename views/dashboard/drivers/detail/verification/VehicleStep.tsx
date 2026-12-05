import React, { useState } from 'react';
import type { ApiDriver, DriverDocumentRecord } from '../../../../../services/drivers';
import { VEHICLE_PHOTO_UPLOAD_TYPE } from '../../../../../services/vehicleRequirements';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import ImageLightbox from '../../../../../components/common/ImageLightbox';
import ReviewStatusPill from '../../components/ReviewStatusPill';
import { getFuelLabel, getVehicleLabel } from '../../components/DriverHelpers';
import type { DriverEvidence } from './hooks/useDriverEvidence';
import PhotoTile from './components/PhotoTile';
import ReviewActions from './components/ReviewActions';
import StepCardHeader from './components/StepCardHeader';

/*
 * Step 2 — the vehicle. The photos the driver shot (each individually
 * reviewable, removable, and undoable) and, underneath them, the single
 * vehicle-level decision. Approving the vehicle also verifies its pending
 * photos server-side, so the common path is one click.
 */

interface VehicleStepProps {
  driver: ApiDriver;
  evidence: DriverEvidence;
  minPhotos: number;
  noun: string;
  decisionSaving: boolean;
  onDecide: (status: 'verified' | 'pending') => void;
  onRejectVehicle: () => void;
  onRejectPhoto: (record: DriverDocumentRecord) => void;
}

const VehicleStep: React.FC<VehicleStepProps> = ({
  driver, evidence, minPhotos, noun, decisionSaving, onDecide, onRejectVehicle, onRejectPhoto,
}) => {
  const { photos, busyIds, uploadingType, isLoading, review, remove, upload } = evidence;
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<DriverDocumentRecord | null>(null);

  const status = driver.vehicle_status ?? null;
  const uploading = uploadingType === VEHICLE_PHOTO_UPLOAD_TYPE;
  const vehicle = driver.vehicle;
  const summary = [
    vehicle?.type ? getVehicleLabel(vehicle.type) : null,
    [vehicle?.make, vehicle?.model].filter(Boolean).join(' '),
    vehicle?.plate,
  ].filter(Boolean).join(' · ');
  // Every field the driver fills in on their Vehicle step, labelled — this is
  // what the merchant is approving, so none of it may be left off (brand,
  // year, color and fuel used to be missing or squeezed into the subtitle).
  const details = [
    { label: 'Type', value: vehicle?.type ? getVehicleLabel(vehicle.type) : '' },
    { label: 'Brand', value: vehicle?.make ?? '' },
    { label: 'Model', value: vehicle?.model ?? '' },
    { label: 'Year', value: vehicle?.year ?? '' },
    { label: 'Color', value: vehicle?.color ?? '' },
    { label: 'Fuel type', value: getFuelLabel(vehicle?.fuel_type) },
    { label: 'License plate', value: vehicle?.plate ?? '' },
  ];
  const shortOfPhotos = photos.length < minPhotos;

  return (
    <section
      id="verification-step-vehicle"
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:shadow-none"
    >
      <StepCardHeader
        number={2}
        title="Vehicle Approval"
        subtitle={summary || `The driver's ${noun}`}
        aside={<ReviewStatusPill status={status ?? 'not_uploaded'} label={status ? undefined : 'Not submitted'} />}
      />

      <div className="p-5">
        <p className="mb-2 text-[12px] font-semibold text-gray-800 dark:text-slate-200">Details</p>
        <dl className="mb-5 grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-xl border border-gray-100 bg-gray-50/60 p-4 sm:grid-cols-4 dark:border-slate-700 dark:bg-slate-900/40">
          {details.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-[10px] font-medium text-gray-500 dark:text-slate-400">{label}</dt>
              <dd className={`truncate text-[12px] font-semibold ${value ? 'text-gray-900 dark:text-slate-100' : 'text-gray-400 dark:text-slate-500'}`}>
                {value || 'Not provided'}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[12px] font-semibold text-gray-800 dark:text-slate-200">Photos</p>
          <p className={`text-[10px] font-medium ${shortOfPhotos && !isLoading ? 'text-amber-700 dark:text-amber-300' : 'text-gray-400 dark:text-slate-500'}`}>
            {isLoading ? 'Loading…' : `${photos.length} on file · at least ${minPhotos} required for a ${noun}`}
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6" aria-hidden="true">
            {[1, 2, 3, 4].map((i) => <div key={i} className="aspect-square animate-pulse rounded-xl bg-gray-100 dark:bg-slate-700" />)}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {photos.map((record, i) => (
              <PhotoTile
                key={record.id}
                record={record}
                index={i}
                busy={busyIds.has(record.id)}
                onView={setViewerUrl}
                onApprove={() => void review(record, 'verified')}
                onReject={() => onRejectPhoto(record)}
                onUndo={() => void review(record, 'pending')}
                onRemove={() => setRemoveTarget(record)}
              />
            ))}
            {/* `relative` keeps the sr-only input's absolute box inside this tile;
                without it the input's containing block is the viewport and it
                stretches the document below the dashboard shell. */}
            <label
              className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 self-start overflow-hidden rounded-xl border-2 border-dashed bg-gray-50 text-gray-400 transition-colors dark:border-slate-600 dark:bg-slate-700/40 ${
                uploading ? 'cursor-default opacity-60' : 'hover:border-[#2548AB]/50 hover:text-[#2548AB]'
              }`}
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span className="text-[9px] font-semibold">{uploading ? 'Uploading…' : 'Add photo'}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = '';
                  if (files.length) void upload(VEHICLE_PHOTO_UPLOAD_TYPE, files);
                }}
              />
            </label>
          </div>
        )}

        {/* The vehicle decision */}
        <div
          className={`mt-5 flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
            status === 'verified'
              ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-500/5'
              : status === 'rejected'
              ? 'border-rose-200 bg-rose-50/40 dark:border-rose-500/30 dark:bg-rose-500/5'
              : 'border-amber-200 bg-amber-50/40 dark:border-amber-500/30 dark:bg-amber-500/5'
          }`}
        >
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">
              {status === 'verified'
                ? 'Vehicle approved'
                : status === 'rejected'
                ? 'Vehicle rejected'
                : status === 'pending'
                ? 'Your decision on this vehicle'
                : 'Not submitted yet'}
            </p>
            <p className="mt-0.5 text-[11px] text-gray-600 dark:text-slate-400">
              {status === 'verified'
                ? 'Cleared for deliveries. Reopen the review to change your mind — the driver is not notified.'
                : status === 'rejected'
                ? `Reason sent: “${driver.vehicle_review_notes || 'no reason recorded'}”. The driver can fix it and resubmit.`
                : status === 'pending'
                ? shortOfPhotos
                  ? `Only ${photos.length} of ${minPhotos} required photos are on file — you can still decide now.`
                  : 'Approving also verifies every pending photo above.'
                : 'The driver has not sent the vehicle for review. You can still approve it on their behalf.'}
            </p>
          </div>
          <div className="shrink-0">
            <ReviewActions
              status={status ?? 'pending'}
              busy={decisionSaving}
              labels={{ approve: 'Approve vehicle', reject: 'Reject vehicle', undo: 'Reopen review' }}
              onApprove={() => onDecide('verified')}
              onReject={onRejectVehicle}
              onUndo={() => onDecide('pending')}
            />
          </div>
        </div>
      </div>

      <ImageLightbox open={viewerUrl != null} src={viewerUrl ?? ''} alt="Vehicle photo" onClose={() => setViewerUrl(null)} />

      <ConfirmDialog
        open={!!removeTarget}
        variant="danger"
        title="Remove this photo?"
        message="The photo is deleted for good. If the vehicle then has fewer photos than it needs, the driver is asked for another. Use Reject instead if you want them to re-shoot this one with a note."
        confirmLabel="Remove"
        onConfirm={() => {
          const record = removeTarget;
          setRemoveTarget(null);
          if (record) void remove(record);
        }}
        onCancel={() => setRemoveTarget(null)}
      />
    </section>
  );
};

export default VehicleStep;
