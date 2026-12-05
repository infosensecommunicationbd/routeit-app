import React, { useCallback, useMemo, useState } from 'react';
import type { ApiDriver, DriverDocumentRecord } from '../../../../../services/drivers';
import { getVehicleRequirements } from '../../../../../services/vehicleRequirements';
import { visibleDocumentSlots } from '../../components/documentSlots';
import VerificationHeader from '../verification/VerificationHeader';
import DocumentsStep from '../verification/DocumentsStep';
import VehicleStep from '../verification/VehicleStep';
import RejectReasonModal from '../verification/components/RejectReasonModal';
import WithdrawVerificationModal from '../verification/components/WithdrawVerificationModal';
import { useDriverEvidence, recordLabel } from '../verification/hooks/useDriverEvidence';
import { useVehicleDecision } from '../verification/hooks/useVehicleDecision';
import { useAccountVerification } from '../verification/hooks/useAccountVerification';
import { computeSteps, type StepId } from '../verification/steps';

/*
 * The Verification tab, read top to bottom in the order the review runs:
 *
 *   header  — where the driver stands + the only account-level buttons
 *   step 1  — documents, each with its own Approve / Reject / Undo
 *   step 2  — vehicle photos (same control per photo) + the vehicle decision
 *
 * This file only wires the pieces together: data and mutations live in the
 * hooks, layout in the step cards, and the two reason dialogs are shared by
 * every Reject on the page.
 */

interface VerificationTabProps {
  driver: ApiDriver;
  driverId: number;
  /** Deep link (`?section=documents`) — scroll + flash the documents card. */
  focusDocuments?: boolean;
  /** Fired after a vehicle decision (status + rejection notes). */
  onDriverChanged?: (status: 'pending' | 'verified' | 'rejected', notes: string | null) => void;
  /** Fired with a whole refreshed driver (verify / withdraw / auto-verify). */
  onDriverReplaced?: (driver: ApiDriver) => void;
}

type RejectTarget = { kind: 'record'; record: DriverDocumentRecord } | { kind: 'vehicle' } | null;

const VerificationTab: React.FC<VerificationTabProps> = ({
  driver,
  driverId,
  focusDocuments,
  onDriverChanged,
  onDriverReplaced,
}) => {
  const evidence = useDriverEvidence(driverId, { onDriverReplaced });
  const { announce, reload } = evidence;

  const onVehicleDecided = useCallback((status: 'pending' | 'verified' | 'rejected', notes: string | null) => {
    onDriverChanged?.(status, notes);
    // Approving cascades to the photos server-side — refetch so the tiles
    // flip to verified without a manual reload.
    void reload();
  }, [onDriverChanged, reload]);
  const vehicleDecision = useVehicleDecision({ driverId, announce, onDecided: onVehicleDecided });
  const account = useAccountVerification({ driverId, announce, onDriverReplaced });

  const [rejectTarget, setRejectTarget] = useState<RejectTarget>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const vehicleType = driver.vehicle?.type ?? null;
  const requirements = useMemo(() => getVehicleRequirements(vehicleType), [vehicleType]);
  const slots = useMemo(() => visibleDocumentSlots(vehicleType, evidence.bySlot), [vehicleType, evidence.bySlot]);

  const steps = useMemo(() => computeSteps({
    driver,
    slots,
    bySlot: evidence.bySlot,
    photos: evidence.photos,
    minPhotos: requirements.minPhotos,
    isLoading: evidence.isLoading,
  }), [driver, slots, evidence.bySlot, evidence.photos, evidence.isLoading, requirements.minPhotos]);

  const jumpTo = (id: StepId) => {
    document.getElementById(`verification-step-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const confirmReject = async (reason: string) => {
    if (!rejectTarget) return;
    const target = rejectTarget;
    setRejectTarget(null);
    if (target.kind === 'vehicle') {
      await vehicleDecision.decide('rejected', reason);
    } else {
      await evidence.review(target.record, 'rejected', reason);
    }
  };

  const rejectBusy = rejectTarget?.kind === 'vehicle'
    ? vehicleDecision.saving
    : rejectTarget?.kind === 'record'
    ? evidence.busyIds.has(rejectTarget.record.id)
    : false;

  const notice = evidence.notice;

  return (
    <div className="space-y-5">
      <VerificationHeader
        driver={driver}
        steps={steps}
        pendingTotal={evidence.pendingDocuments + evidence.pendingPhotos}
        approvingAll={evidence.approvingAll}
        accountBusy={account.busy}
        onApproveAll={() => void evidence.approveAll()}
        onVerify={() => void account.verify()}
        onWithdraw={() => setWithdrawOpen(true)}
        onJumpTo={jumpTo}
      />

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-start gap-2 rounded-xl border px-4 py-2.5 text-[12px] font-medium ${
            notice.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
              : notice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
              : 'border-blue-100 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200'
          }`}
        >
          <svg className="mt-0.5 h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
            {notice.tone === 'success'
              ? <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              : <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />}
          </svg>
          <span>{notice.text}</span>
        </div>
      )}

      <DocumentsStep
        slots={slots}
        noun={requirements.noun}
        evidence={evidence}
        focusOnMount={focusDocuments}
        onReject={(record) => setRejectTarget({ kind: 'record', record })}
      />

      <VehicleStep
        driver={driver}
        evidence={evidence}
        minPhotos={requirements.minPhotos}
        noun={requirements.noun}
        decisionSaving={vehicleDecision.saving}
        onDecide={(status) => void vehicleDecision.decide(status)}
        onRejectVehicle={() => setRejectTarget({ kind: 'vehicle' })}
        onRejectPhoto={(record) => setRejectTarget({ kind: 'record', record })}
      />

      <RejectReasonModal
        open={rejectTarget !== null}
        subject={rejectTarget?.kind === 'vehicle' ? 'Vehicle' : rejectTarget ? recordLabel(rejectTarget.record) : ''}
        warning={rejectTarget?.kind === 'record' && driver.is_verified
          ? 'This driver is verified and can take deliveries now. Rejecting this document locks their app until they upload a replacement — it unlocks as soon as the new upload is in, even before you review it.'
          : undefined}
        placeholder={rejectTarget?.kind === 'vehicle'
          ? 'e.g. The plate in the photos does not match the one on file'
          : undefined}
        isBusy={rejectBusy}
        onCancel={() => setRejectTarget(null)}
        onConfirm={(reason) => void confirmReject(reason)}
      />

      <WithdrawVerificationModal
        open={withdrawOpen}
        driverName={driver.first_name || driver.name}
        isBusy={account.busy === 'withdraw'}
        onCancel={() => setWithdrawOpen(false)}
        onConfirm={(reason) => {
          void account.withdraw(reason).then((ok) => { if (ok) setWithdrawOpen(false); });
        }}
      />
    </div>
  );
};

export default VerificationTab;
