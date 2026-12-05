import React from 'react';
import type { PlatformTicket } from '../../../../services/platformSupport';
import MessageAttachments from '../../../../components/common/MessageAttachments';
import { formatRelativeTime, getAvatarColor, getInitials } from '../constants';

/**
 * Read-only message thread. Requester messages sit right in brand blue;
 * admin replies sit left with a "Routeit support" avatar. Content is
 * rendered as plain text (whitespace preserved) — never markdown/HTML.
 */
const ConversationThread: React.FC<{ ticket: PlatformTicket }> = ({ ticket }) => (
  <div className="space-y-4">
    {ticket.messages.map((message) => {
      const isRequester = message.role === 'requester';
      return (
        <div key={message.id} className={`flex ${isRequester ? 'justify-end' : 'justify-start'}`}>
          <div className={`flex max-w-[85%] items-end gap-2.5 ${isRequester ? 'flex-row-reverse' : ''}`}>
            <div
              data-no-sentence-case="true"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white ${getAvatarColor(message.author)}`}
              aria-hidden="true"
            >
              {getInitials(message.author)}
            </div>
            <div>
              {message.content && (
                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                    isRequester
                      ? 'rounded-br-md bg-[#2548AB] text-white'
                      : 'rounded-bl-md border border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  {/* User-authored content — exempt from the sentence-case normalizer. */}
                  <p data-no-sentence-case="true" className="whitespace-pre-wrap break-words">{message.content}</p>
                </div>
              )}
              <MessageAttachments attachments={message.attachments} align={isRequester ? 'right' : 'left'} />
              <p data-no-sentence-case="true" className={`mt-1 text-[11px] font-medium text-slate-400 ${isRequester ? 'text-right' : ''}`}>
                {message.author} · {formatRelativeTime(message.created_at)}
              </p>
            </div>
          </div>
        </div>
      );
    })}
  </div>
);

export default ConversationThread;
