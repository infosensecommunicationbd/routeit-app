import React from 'react';
import { SupportTicket } from '../../../../data/mockDashboardData';
import { getInitials, getAvatarColor } from '../constants';

interface ForwardTicketModalProps {
  selectedTicket: SupportTicket;
  staffMembers: string[];
  selectedStaffForForward: string[];
  setSelectedStaffForForward: React.Dispatch<React.SetStateAction<string[]>>;
  forwardNote: string;
  setForwardNote: (v: string) => void;
  submitting?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: () => void;
}

export const ForwardTicketModal: React.FC<ForwardTicketModalProps> = ({
  selectedTicket,
  staffMembers,
  selectedStaffForForward,
  setSelectedStaffForForward,
  forwardNote,
  setForwardNote,
  submitting = false,
  error = null,
  onClose,
  onSubmit,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h3 className="text-[14px] font-bold text-gray-900">Forward ticket</h3>
            <p className="text-[11px] text-gray-400 mt-0.5">{selectedTicket.ticketNumber} - {selectedTicket.subject}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="space-y-3.5 px-5 py-5">
          {/* Currently assigned */}
          <div className="flex items-center gap-2.5 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0 ${getAvatarColor(selectedTicket.assignedTo)}`}>
              {getInitials(selectedTicket.assignedTo)}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-gray-400 font-medium">Currently assigned to</p>
              <p className="text-[12px] font-semibold text-gray-900 truncate">{selectedTicket.assignedTo}</p>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Forward to</label>
            <div className="space-y-1 max-h-48 overflow-y-auto border border-gray-200 rounded-lg p-2">
              {staffMembers.map((staff) => {
                const isSelected = selectedStaffForForward.includes(staff);
                return (
                  <button key={staff} onClick={() => setSelectedStaffForForward([staff])} className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg hover:bg-gray-50 transition-colors">
                    <div className={`w-4 h-4 rounded-full border-[1.5px] flex items-center justify-center transition-all ${isSelected ? 'bg-[#2548AB] border-[#2548AB]' : 'border-gray-300 bg-white'}`}>
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[9px] font-bold ${getAvatarColor(staff)}`}>{getInitials(staff)}</div>
                    <span className="text-[12px] font-medium text-gray-700">{staff}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Note <span className="font-normal text-gray-400">(optional)</span></label>
            <textarea rows={3} value={forwardNote} onChange={(e) => setForwardNote(e.target.value)} placeholder="Add context for the assigned staff…" className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all resize-none" />
          </div>
        </div>
        {error && (
          <div className="border-t border-red-100 bg-red-50 px-5 py-2.5 text-[12px] text-red-700">{error}</div>
        )}
        <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-5 py-4">
          <button onClick={onClose} className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-[12px] font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
          <button onClick={onSubmit} disabled={selectedStaffForForward.length === 0 || submitting} className={`rounded-lg px-5 py-2 text-[12px] font-semibold transition-all shadow-sm ${selectedStaffForForward.length > 0 && !submitting ? 'bg-[#2548AB] text-white hover:bg-[#1e3d8f]' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>{submitting ? 'Forwarding…' : 'Forward'}</button>
        </div>
      </div>
    </div>
  );
};
