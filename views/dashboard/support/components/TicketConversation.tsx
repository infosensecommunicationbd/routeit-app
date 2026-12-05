import React, { useMemo, useState } from 'react';
import {
  SupportTicket,
  SupportTicketStatus,
} from '../../../../data/mockDashboardData';
import { prettifyStatus } from '../constants';
import { MultiSelectDropdown } from '../../../../components/common/FilterDropdown';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import MessageBubble from '../../../../components/common/ticket/MessageBubble';
import SupportAttachments from '../../../../components/common/SupportAttachments';
import { SupportAttachButton, SupportAttachmentChips } from '../../../../components/common/SupportAttachmentPicker';
import AutoGrowComposer from '../../../../components/common/ticket/AutoGrowComposer';

interface TicketConversationProps {
  selectedTicket: SupportTicket | null;
  showSidebar: boolean;
  setShowSidebar: (v: boolean) => void;
  showTicketMenu: boolean;
  setShowTicketMenu: (v: boolean) => void;
  updateTicketStatus: (status: SupportTicketStatus) => void;
  setShowForwardModal: (v: boolean) => void;
  setReplyText: (v: string | ((prev: string) => string)) => void;
  replyText: string;
  appendReply: () => void;
  /** Files staged on the public-reply composer. */
  replyFiles: File[];
  setReplyFiles: (files: File[]) => void;
  /** Surfaces a rejected pick (too large / unsupported / over the count). */
  onAttachmentError?: (message: string) => void;
  showPrivateNotes: boolean;
  setShowPrivateNotes: (v: boolean) => void;
  privateNoteText: string;
  setPrivateNoteText: (v: string) => void;
  addPrivateNote: () => void;
  generateAiReply: () => void;
  generatingReply: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement>;
}

export const TicketConversation: React.FC<TicketConversationProps> = ({
  selectedTicket,
  showSidebar,
  setShowSidebar,
  showTicketMenu,
  setShowTicketMenu,
  updateTicketStatus,
  setShowForwardModal,
  setReplyText,
  replyText,
  appendReply,
  replyFiles,
  setReplyFiles,
  onAttachmentError,
  showPrivateNotes,
  setShowPrivateNotes,
  privateNoteText,
  setPrivateNoteText,
  addPrivateNote,
  generateAiReply,
  generatingReply,
  messagesEndRef,
}) => {
  const [chatSearch, setChatSearch] = useState('');
  const [showChatSearch, setShowChatSearch] = useState(false);
  // Status change picked in the dropdown but not yet confirmed. The dropdown is
  // controlled by `selectedTicket.status`, so it keeps showing the current
  // status until the confirmed mutation lands.
  const [pendingStatus, setPendingStatus] = useState<SupportTicketStatus | null>(null);

  const chatSearchLower = chatSearch.trim().toLowerCase();
  const matchCount = useMemo(() => {
    if (!chatSearchLower || !selectedTicket) return 0;
    return selectedTicket.messages.filter((m) => m.content.toLowerCase().includes(chatSearchLower)).length;
  }, [chatSearchLower, selectedTicket]);

  if (!selectedTicket) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="text-center">
          <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
          <p className="text-[13px] font-medium text-gray-500">Select a ticket to view conversation</p>
          <p className="text-[11px] text-gray-400 mt-1">Choose from the list on the left</p>
        </div>
      </div>
    );
  }

  // Copy for the status-change confirm. Closing or resolving cuts off the
  // requester's ability to reply, so those two use the danger variant.
  const pendingCopy = (() => {
    switch (pendingStatus) {
      case 'closed':
        return {
          title: 'Close this ticket?',
          message: 'The requester can no longer reply to a closed ticket.',
          confirmLabel: 'Close ticket',
          variant: 'danger' as const,
        };
      case 'resolved':
        return {
          title: 'Mark this ticket resolved?',
          message: 'The requester can no longer reply once the ticket is resolved.',
          confirmLabel: 'Mark resolved',
          variant: 'danger' as const,
        };
      case 'open':
        return {
          title: 'Reopen this ticket?',
          message: 'The ticket returns to the open queue and the requester can reply again.',
          confirmLabel: 'Reopen',
          variant: 'primary' as const,
        };
      case 'in_progress':
        return {
          title: 'Set this ticket in progress?',
          message: 'The ticket is marked as being worked on.',
          confirmLabel: 'Set in progress',
          variant: 'primary' as const,
        };
      case 'waiting_customer':
        return {
          title: 'Mark as waiting on the customer?',
          message: "The ticket is marked as waiting for the requester's response.",
          confirmLabel: 'Mark waiting',
          variant: 'primary' as const,
        };
      default:
        return null;
    }
  })();

  return (
    <div className="flex-1 flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Ticket header */}
      <div className="border-b border-gray-100 px-5 py-3.5 flex-shrink-0">
        <div className="flex items-start justify-between gap-3 mb-0">
          <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
            <h2 className="text-[14px] font-bold text-gray-900 leading-snug break-words">{selectedTicket.subject}</h2>
            <div className="w-[150px]">
              <MultiSelectDropdown
                label=""
                singleSelect
                selected={[selectedTicket.status]}
                options={[
                  { value: 'open', label: 'Open', dotColor: 'bg-blue-500' },
                  { value: 'in_progress', label: 'In progress', dotColor: 'bg-violet-500' },
                  { value: 'waiting_customer', label: 'Waiting', dotColor: 'bg-amber-500' },
                  { value: 'resolved', label: 'Resolved', dotColor: 'bg-emerald-500' },
                  { value: 'closed', label: 'Closed', dotColor: 'bg-gray-400' },
                ]}
                onChange={(v) => {
                  if (v.length !== 1) return;
                  const next = v[0] as SupportTicketStatus;
                  if (next === selectedTicket.status) return;
                  setPendingStatus(next);
                }}
                placeholder={prettifyStatus(selectedTicket.status)}
              />
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {showChatSearch ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 transition-all">
                <svg className="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                <input
                  autoFocus
                  value={chatSearch}
                  onChange={(e) => setChatSearch(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Escape') { setChatSearch(''); setShowChatSearch(false); } }}
                  placeholder="Search…"
                  className="w-36 bg-transparent text-[12px] text-gray-700 placeholder:text-gray-400 outline-none"
                />
                {chatSearchLower && (
                  <span className="text-[10px] text-gray-400 shrink-0">{matchCount} found</span>
                )}
                <button onClick={() => { setChatSearch(''); setShowChatSearch(false); }} className="text-gray-400 hover:text-gray-600 transition-colors shrink-0">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowChatSearch(true)}
                className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-400 hover:bg-gray-50 hover:text-gray-600 transition-colors"
                title="Search in chat"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </button>
            )}
            <button
              onClick={() => setShowSidebar(!showSidebar)}
              className={`rounded-lg border p-1.5 transition-colors ${showSidebar ? 'border-[#2548AB]/30 bg-[#2548AB]/5 text-[#2548AB]' : 'border-gray-200 bg-white text-gray-400 hover:bg-gray-50 hover:text-gray-600'}`}
              title="Toggle details"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </button>
            {/* 3-dot menu */}
            <div className="relative">
              <button onClick={() => setShowTicketMenu(!showTicketMenu)} className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-400 hover:bg-gray-50 hover:text-gray-600 transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" /></svg>
              </button>
              {showTicketMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowTicketMenu(false)} />
                  <div className="absolute right-0 top-full mt-1 z-20 w-48 rounded-xl border border-gray-200 bg-white shadow-xl py-1.5">
                    <button onClick={() => { setShowForwardModal(true); setShowTicketMenu(false); }} className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[12px] font-medium text-gray-700 hover:bg-gray-50 transition-colors">
                      <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" /></svg>
                      Forward ticket
                    </button>
                    <div className="border-t border-gray-100 my-1" />
                    <button
                      onClick={() => { setShowTicketMenu(false); generateAiReply(); }}
                      disabled={generatingReply}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[12px] font-medium text-violet-700 hover:bg-violet-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <svg className="w-4 h-4 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" /></svg>
                      {generatingReply ? 'Generating…' : 'Generate AI reply'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Messages thread */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 bg-gradient-to-b from-gray-50/50 to-white">
        {selectedTicket.messages.map((msg) => {
          const isMatch = chatSearchLower && msg.content.toLowerCase().includes(chatSearchLower);
          return (
            <MessageBubble
              key={msg.id}
              author={msg.author}
              content={msg.content}
              createdAt={msg.createdAt}
              mine={msg.role === 'merchant'}
              tone={msg.internal ? 'internal' : 'default'}
              className={isMatch ? 'ring-2 ring-yellow-300 rounded-2xl bg-yellow-50/40' : ''}
              highlight={chatSearch}
            >
              <SupportAttachments urls={msg.attachments} className={msg.content ? 'mt-2' : ''} />
            </MessageBubble>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Reply composer -- compact inline bar */}
      <div className="border-t border-gray-100 flex-shrink-0 px-4 py-2.5">
          {selectedTicket.status === 'closed' ? (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2.5 text-[12px] text-gray-600">
              <p><span>This ticket is closed.</span> <span>Reopen it to reply.</span></p>
              <button
                type="button"
                onClick={() => setPendingStatus('open')}
                className="shrink-0 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-[#2548AB] hover:bg-blue-50"
              >
                Reopen ticket
              </button>
            </div>
          ) : !showPrivateNotes ? (
            <>
              {/* Staged files sit above the composer, same as the customer side.
                  Private notes stay text-only — they never leave the console. */}
              <SupportAttachmentChips files={replyFiles} onChange={setReplyFiles} />
              <AutoGrowComposer
                value={replyText}
                onChange={setReplyText}
                onSend={appendReply}
                leading={
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setShowPrivateNotes(true)}
                      className="p-1.5 text-gray-400 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-colors"
                      title="Private note"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                    </button>
                    <SupportAttachButton
                      files={replyFiles}
                      onChange={setReplyFiles}
                      onError={onAttachmentError}
                    />
                  </div>
                }
              />
            </>
          ) : (
            <AutoGrowComposer
              value={privateNoteText}
              onChange={setPrivateNoteText}
              onSend={addPrivateNote}
              placeholder="Add private note (admin only)..."
              textareaClassName="flex-1 rounded-lg border border-amber-200 bg-amber-50/30 px-3 py-2 text-[13px] text-gray-700 placeholder:text-gray-400 focus:border-amber-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-100 resize-none leading-snug overflow-hidden"
              leading={
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setShowPrivateNotes(false)}
                    className="p-1.5 text-amber-500 hover:text-[#2548AB] hover:bg-blue-50 rounded-lg transition-colors"
                    title="Switch to public reply"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                  </button>
                </div>
              }
              trailing={
                <button
                  onClick={addPrivateNote}
                  disabled={!privateNoteText.trim()}
                  className={`p-2 rounded-lg transition-all shrink-0 ${
                    privateNoteText.trim() ? 'bg-amber-500 text-white hover:bg-amber-600 shadow-sm' : 'bg-gray-100 text-gray-300 cursor-not-allowed'
                  }`}
                  title="Add note"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                </button>
              }
            />
          )}
      </div>

      <ConfirmDialog
        open={pendingStatus !== null}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        confirmLabel={pendingCopy?.confirmLabel}
        variant={pendingCopy?.variant}
        onConfirm={() => {
          if (!pendingStatus) return;
          const next = pendingStatus;
          setPendingStatus(null);
          updateTicketStatus(next);
        }}
        onCancel={() => setPendingStatus(null)}
      />
    </div>
  );
};
