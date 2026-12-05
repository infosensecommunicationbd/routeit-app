import React, { useState } from 'react';
import ImageAttachField from '../../../../components/common/ImageAttachField';

const MESSAGE_MAX = 5000;

/**
 * Reply box under a ticket thread. Closed tickets hide the composer and
 * explain how to continue; resolved tickets still accept replies (the
 * backend reopens them). Text and/or images may be sent.
 */
const ReplyComposer: React.FC<{
  closed: boolean;
  onSend: (text: string, images: File[]) => Promise<void>;
}> = ({ closed, onSend }) => {
  const [text, setText] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (closed) {
    return (
      <div className="rounded-[15px] border border-slate-200 bg-slate-50 px-4 py-3 text-[13px] font-semibold text-slate-500">
        This ticket is closed. Start a new ticket if you need more help.
      </div>
    );
  }

  const canSend = !busy && (text.trim().length > 0 || images.length > 0);

  const handleSend = async () => {
    if (!canSend) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(text.trim(), images);
      setText('');
      setImages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reply');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {error && (
        <div className="mb-2 rounded-[15px] border border-red-200 bg-red-50 px-4 py-2 text-[12px] font-semibold text-red-700">
          {error}
        </div>
      )}
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MESSAGE_MAX))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          rows={2}
          placeholder="Write a reply…"
          aria-label="Write a reply"
          className="min-h-[52px] w-full flex-1 resize-y rounded-[15px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm placeholder:text-slate-400 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20"
        />
        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={!canSend}
          className="rounded-[15px] bg-brand-gradient px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Sending…' : 'Send'}
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <ImageAttachField images={images} onChange={setImages} disabled={busy} />
        {text.length >= MESSAGE_MAX * 0.9 && (
          <span className="shrink-0 text-[11px] font-medium text-slate-400">{text.length}/{MESSAGE_MAX}</span>
        )}
      </div>
    </div>
  );
};

export default ReplyComposer;
