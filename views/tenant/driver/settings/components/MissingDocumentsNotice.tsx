import React from 'react';
import { documentsRequiredMessage } from '../../../../../services/vehicleRequirements';

/*
 * Shown above "Send for approval" while any required document is missing or
 * rejected. The API refuses the vehicle without them, but the Documents card
 * sits below the buttons, so the driver only found out after a failed send.
 * `emphasised` once a send has been refused for it.
 */

interface Props {
  labels: string[];
  emphasised?: boolean;
  onShowDocuments: () => void;
}

const MissingDocumentsNotice: React.FC<Props> = ({ labels, emphasised = false, onShowDocuments }) => (
  <div
    role="status"
    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
      emphasised ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-amber-200 bg-amber-50 text-amber-800'
    }`}
  >
    <p className="text-[11px] font-medium">{documentsRequiredMessage(labels)}</p>
    <button
      type="button"
      onClick={onShowDocuments}
      className="shrink-0 text-[11px] font-semibold underline underline-offset-2 hover:no-underline"
    >
      Go to documents
    </button>
  </div>
);

export default MissingDocumentsNotice;
