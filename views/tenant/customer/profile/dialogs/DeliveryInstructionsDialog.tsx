import React from 'react';
import ActionModal from '../components/ActionModal';

interface DeliveryInstructionsDialogProps {
  instructionsDraft: string;
  setInstructionsDraft: (value: string) => void;
  instructionsError: string;
  instructionsSaving: boolean;
  onClose: () => void;
  onSave: () => void;
}

const DeliveryInstructionsDialog: React.FC<DeliveryInstructionsDialogProps> = ({
  instructionsDraft,
  setInstructionsDraft,
  instructionsError,
  instructionsSaving,
  onClose,
  onSave,
}) => (
  <ActionModal size="md" title="Delivery instructions" description="Anything drivers should know - gate code, building entrance, leave-at-door notes." onClose={onClose}>
    <div className="space-y-3">
      <textarea
        value={instructionsDraft}
        onChange={(e) => setInstructionsDraft(e.target.value.slice(0, 2000))}
        rows={5}
        placeholder="e.g. Gate code 4321, leave at door, please don't ring the bell."
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-[13px] outline-none transition focus:border-[#2548AB]/40 focus:ring-4 focus:ring-[#2548AB]/10 resize-none"
      />
      <p className="text-[10px] text-slate-500 text-right">{instructionsDraft.length}/2000</p>
      {instructionsError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{instructionsError}</p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} disabled={instructionsSaving} className="rounded-xl border border-gray-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-gray-50 disabled:opacity-50">Cancel</button>
        <button
          type="button"
          onClick={onSave}
          disabled={instructionsSaving}
          className="rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-60"
          style={{ backgroundColor: 'var(--dash-accent)' }}
        >
          {instructionsSaving ? 'Saving…' : 'Save instructions'}
        </button>
      </div>
    </div>
  </ActionModal>
);

export default DeliveryInstructionsDialog;
