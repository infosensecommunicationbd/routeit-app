import React, { useState } from 'react';
import type { PlatformTicket } from '../../../../services/platformSupport';
import ImageAttachField from '../../../../components/common/ImageAttachField';
import MessageAttachments from '../../../../components/common/MessageAttachments';
import MessageBubble from '../../../../components/common/ticket/MessageBubble';
import AutoGrowComposer from '../../../../components/common/ticket/AutoGrowComposer';
import { STATUS_LABELS, getStatusTone } from '../constants';

const MESSAGE_MAX = 5000;

/**
 * Center pane: the message thread plus the admin reply composer. Admin
 * messages sit right in indigo, requester messages left with an avatar.
 * Content renders as plain text — never markdown/HTML. Text and/or
 * images may be sent.
 */
const AdminTicketConversation: React.FC<{
  ticket: PlatformTicket;
  onReply: (text: string, images: File[]) => Promise<void>;
  /** One-click resolve — parent flips status to resolved. */
  onResolve: () => void;
  resolveBusy: boolean;
}> = ({ ticket, onReply, onResolve, resolveBusy }) => {
  const [text, setText] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSend = !busy && (text.trim().length > 0 || images.length > 0);

  const handleSend = async () => {
    if (!canSend) return;
    setBusy(true);
    setError(null);
    try {
      await onReply(text.trim(), images);
      setText('');
      setImages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reply');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-gray-100 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p data-no-sentence-case="true" className="truncate text-[13px] font-bold text-gray-900">{ticket.subject}</p>
            <p data-no-sentence-case="true" className="font-mono text-[11px] font-semibold text-gray-400">{ticket.ticket_number}</p>
          </div>
          <div className="flex items-center gap-2">
            {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
              <button
                type="button"
                disabled={resolveBusy}
                onClick={onResolve}
                className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
              >
                {resolveBusy ? 'Marking…' : 'Mark as solved'}
              </button>
            )}
            <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${getStatusTone(ticket.status)}`}>
              {STATUS_LABELS[ticket.status]}
            </span>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-gray-50/50 px-4 py-3">
        {ticket.messages.map((message) => {
          const isAdmin = message.role === 'admin';
          return (
            <MessageBubble
              key={message.id}
              author={message.author}
              content={message.content}
              createdAt={message.created_at}
              mine={isAdmin}
            >
              <MessageAttachments attachments={message.attachments} align={isAdmin ? 'right' : 'left'} />
            </MessageBubble>
          );
        })}
      </div>

      <div className="border-t border-gray-100 px-4 py-3">
        {error && (
          <div className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-700">
            {error}
          </div>
        )}
        <AutoGrowComposer
          value={text}
          onChange={setText}
          onSend={() => void handleSend()}
          maxLength={MESSAGE_MAX}
          disabled={!canSend}
          placeholder="Reply to the requester…"
          ariaLabel="Reply to the requester"
          trailing={
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!canSend}
              className="rounded-lg bg-[#2548AB] px-4 py-2.5 text-[13px] font-bold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Sending…' : 'Send reply'}
            </button>
          }
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <ImageAttachField images={images} onChange={setImages} disabled={busy} />
          {text.length >= MESSAGE_MAX * 0.9 && (
            <span className="shrink-0 text-[11px] font-medium text-gray-400">{text.length}/{MESSAGE_MAX}</span>
          )}
        </div>
        <p className="mt-1.5 text-[11px] font-medium text-gray-400">
          Replies are emailed to the requester with a link back to this conversation.
        </p>
      </div>
    </div>
  );
};

export default AdminTicketConversation;
