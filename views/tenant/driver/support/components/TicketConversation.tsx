import React from 'react';
import { statusTones } from '../constants';
import type { DriverTicket } from '../types';
import MessageBubble from '../../../../../components/common/ticket/MessageBubble';
import AutoGrowComposer from '../../../../../components/common/ticket/AutoGrowComposer';
import InlineLoader from '../../../../../components/common/InlineLoader';
import SupportAttachments from '../../../../../components/common/SupportAttachments';
import { SupportAttachButton, SupportAttachmentChips } from '../../../../../components/common/SupportAttachmentPicker';

interface TicketConversationProps {
  selectedTicket: DriverTicket | null;
  replyText: string;
  setReplyText: (v: string) => void;
  appendReply: () => void;
  /** Files staged on the composer, sent with the next reply. */
  attachments: File[];
  setAttachments: (files: File[]) => void;
  /** Surfaces a rejected pick (too large / unsupported / over the count). */
  onAttachmentError?: (message: string) => void;
  submitting: boolean;
  /** First load — mirrors the merchant console, which shows a loader here
   *  rather than the "select a ticket" empty state while tickets are in flight. */
  loading?: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement>;
}

export const TicketConversation: React.FC<TicketConversationProps> = ({
  selectedTicket,
  replyText,
  setReplyText,
  appendReply,
  attachments,
  setAttachments,
  onAttachmentError,
  submitting,
  loading = false,
  messagesEndRef,
}) => {
  // Files alone are a complete message ("here's the photo of the dropoff"), so
  // the send button can't gate on text the way AutoGrowComposer's default does.
  const canSend = (replyText.trim().length > 0 || attachments.length > 0) && !submitting;

  return (
  <div className="flex-1 flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden min-w-0">
    {loading && !selectedTicket ? (
      <div className="flex-1 flex items-center justify-center">
        <InlineLoader message="Loading tickets…" />
      </div>
    ) : selectedTicket ? (
      <>
        {/* Header */}
        <div className="border-b border-gray-100 px-5 py-3.5 flex-shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[14px] font-bold text-gray-900 leading-snug break-words">{selectedTicket.subject}</h2>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusTones[selectedTicket.status].text} ${statusTones[selectedTicket.status].bg} ${statusTones[selectedTicket.status].border}`}>
              {statusTones[selectedTicket.status].label}
            </span>
            {selectedTicket.orderRef && (
              <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-medium text-gray-500">
                Order {selectedTicket.orderRef}
              </span>
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 bg-gradient-to-b from-gray-50/50 to-white">
          {selectedTicket.messages.map((msg) => {
            const mine = msg.role === 'driver';
            return (
              <MessageBubble
                key={msg.id}
                author={msg.author}
                content={msg.content}
                createdAt={msg.createdAt}
                mine={mine}
              >
                {/* A files-only message is valid — MessageBubble skips the
                    bubble when content is empty, so these stand alone. */}
                <SupportAttachments
                  urls={msg.attachments}
                  onDark={mine}
                  className={msg.content ? 'mt-2' : ''}
                />
              </MessageBubble>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Reply composer */}
        <div className="border-t border-gray-100 flex-shrink-0 px-4 py-2.5">
          <SupportAttachmentChips files={attachments} onChange={setAttachments} disabled={submitting} />
          <AutoGrowComposer
            value={replyText}
            onChange={setReplyText}
            onSend={appendReply}
            disabled={submitting}
            leading={
              <SupportAttachButton
                files={attachments}
                onChange={setAttachments}
                onError={onAttachmentError}
                disabled={submitting}
              />
            }
            trailing={
              <button
                type="button"
                onClick={appendReply}
                disabled={!canSend}
                className={`p-2 rounded-lg transition-all shrink-0 ${
                  canSend ? 'bg-[#2548AB] text-white hover:bg-[#1e3d8f] shadow-sm' : 'bg-gray-100 text-gray-300 cursor-not-allowed'
                }`}
                title="Send (Enter)"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                </svg>
              </button>
            }
          />
        </div>
      </>
    ) : (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
          <p className="text-[13px] font-medium text-gray-500">Select a ticket to view conversation</p>
          <p className="text-[11px] text-gray-400 mt-1">Choose from the list on the left</p>
        </div>
      </div>
    )}
  </div>
  );
};
