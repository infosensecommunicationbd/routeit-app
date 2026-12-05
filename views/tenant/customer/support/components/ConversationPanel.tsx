import React, { useEffect, useRef } from 'react';
import { statusTones } from '../constants';
import { formatRelativeTime } from '../helpers';
import type { CustomerTicket } from '../types';
import SupportAttachments from '../../../../../components/common/SupportAttachments';
import { SupportAttachButton, SupportAttachmentChips } from '../../../../../components/common/SupportAttachmentPicker';

interface ConversationPanelProps {
  selectedTicket: CustomerTicket | null;
  replyText: string;
  setReplyText: (v: string) => void;
  /** Files staged on the composer, sent with the next reply. */
  attachments: File[];
  setAttachments: (files: File[]) => void;
  /** Surfaces a rejected pick (too large / unsupported / over the count). */
  onAttachmentError?: (message: string) => void;
  submitting: boolean;
  onSend: () => void;
  messagesEndRef: React.RefObject<HTMLDivElement>;
}

export const ConversationPanel: React.FC<ConversationPanelProps> = ({
  selectedTicket,
  replyText,
  setReplyText,
  attachments,
  setAttachments,
  onAttachmentError,
  submitting,
  onSend,
  messagesEndRef,
}) => {
  // The composer auto-grows via onInput by writing an inline height. After a
  // send clears replyText the shrunk value alone won't collapse that inline
  // height, so the box stays tall — reset it back to the rows-based default.
  const replyRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!replyText && replyRef.current) {
      replyRef.current.style.height = '';
    }
  }, [replyText]);

  return (
    <div className="flex-1 flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden min-w-0">
      {selectedTicket ? (
        <>
          {/* Header */}
          <div className="border-b border-gray-100 px-5 py-3.5 flex-shrink-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[14px] font-bold text-gray-900 leading-snug break-words">{selectedTicket.subject}</h2>
              <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusTones[selectedTicket.status].text} ${statusTones[selectedTicket.status].bg} ${statusTones[selectedTicket.status].border}`}>
                {statusTones[selectedTicket.status].label}
              </span>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 bg-gradient-to-b from-gray-50/50 to-white">
            {selectedTicket.messages.map((msg) => {
              const isCustomer = msg.role === 'customer';
              return (
                <div key={msg.id} className={`flex gap-3 ${isCustomer ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-bold shrink-0 ${isCustomer ? 'bg-[#2548AB]' : 'bg-orange-400'}`}>
                    {msg.author.charAt(0).toUpperCase()}
                  </div>
                  <div className={`max-w-[75%] ${isCustomer ? 'text-right' : ''}`}>
                    <div className={`flex items-center gap-2 mb-1 ${isCustomer ? 'justify-end' : ''}`}>
                      <span className="text-[11px] font-semibold text-gray-700">{msg.author}</span>
                      <span className="text-[10px] text-gray-400">{formatRelativeTime(msg.createdAt)}</span>
                    </div>
                    <div className={`rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                      isCustomer
                        ? 'bg-[#2548AB] text-white rounded-tr-md'
                        : 'bg-white border border-gray-200 text-gray-700 rounded-tl-md shadow-sm'
                    }`}>
                      {msg.content && <p className="whitespace-pre-wrap">{msg.content}</p>}
                      {/* A files-only message is valid — don't render an empty
                          bubble above the attachments. */}
                      <SupportAttachments
                        urls={msg.attachments}
                        onDark={isCustomer}
                        className={msg.content ? 'mt-2' : ''}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Reply composer */}
          <div className="border-t border-gray-100 flex-shrink-0 px-4 py-2.5">
            <SupportAttachmentChips files={attachments} onChange={setAttachments} disabled={submitting} />
            <div className="flex items-end gap-2">
              <SupportAttachButton
                files={attachments}
                onChange={setAttachments}
                onError={onAttachmentError}
                disabled={submitting}
              />
              <textarea
                ref={replyRef}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend(); } }}
                placeholder="Type your reply…"
                rows={1}
                className="flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[13px] text-gray-700 placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/10 resize-none leading-snug overflow-hidden"
                style={{ minHeight: 36 }}
                onInput={(e) => { const t = e.target as HTMLTextAreaElement; t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }}
              />
              <button
                onClick={onSend}
                // Files alone are a complete message ("here's the photo").
                disabled={(!replyText.trim() && attachments.length === 0) || submitting}
                className={`p-2 rounded-lg transition-all shrink-0 ${
                  (replyText.trim() || attachments.length > 0) && !submitting ? 'bg-[#2548AB] text-white hover:bg-[#1e3d8f] shadow-sm' : 'bg-gray-100 text-gray-300 cursor-not-allowed'
                }`}
                title="Send (Enter)"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                </svg>
              </button>
            </div>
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
