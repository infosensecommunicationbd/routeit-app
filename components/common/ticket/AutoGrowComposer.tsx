import React, { useEffect, useRef } from 'react';

/**
 * Shared support-ticket reply composer: an auto-growing textarea with
 * Enter-to-send (Shift+Enter inserts a newline). The Enter handler skips
 * while an IME composition is active so committing a CJK candidate with
 * Enter doesn't fire off a partial reply.
 *
 * The `leading` slot sits before the textarea (e.g. a private-note toggle);
 * `trailing` overrides the default paper-plane send button (e.g. the admin
 * "Send reply" button or the amber private-note action). Surface-specific
 * chrome (attachments, counters, helper text) stays in the calling view.
 */
export interface AutoGrowComposerProps {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  /** Caps input length; the textarea's value is sliced on change. */
  maxLength?: number;
  /** Locks sending (busy/submitting) — gates Enter and the default button. */
  disabled?: boolean;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  placeholder?: string;
  ariaLabel?: string;
  textareaClassName?: string;
}

const DEFAULT_TEXTAREA_CLASS =
  'flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[13px] text-gray-700 placeholder:text-gray-400 focus:border-[#2548AB]/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/10 resize-none leading-snug overflow-hidden';

const AutoGrowComposer: React.FC<AutoGrowComposerProps> = ({
  value,
  onChange,
  onSend,
  maxLength,
  disabled = false,
  leading,
  trailing,
  placeholder = 'Type your reply…',
  ariaLabel,
  textareaClassName,
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  // Re-fit the textarea to its content — also snaps back to one row after the
  // parent clears `value` on send, instead of keeping the sent height.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  const canSend = !disabled && value.trim().length > 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!disabled) onSend();
    }
  };

  return (
    <div className="flex items-end gap-2">
      {leading}
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(maxLength ? e.target.value.slice(0, maxLength) : e.target.value)}
        onKeyDown={handleKeyDown}
        onInput={(e) => {
          const t = e.target as HTMLTextAreaElement;
          t.style.height = 'auto';
          t.style.height = `${t.scrollHeight}px`;
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        rows={1}
        className={textareaClassName ?? DEFAULT_TEXTAREA_CLASS}
        style={{ minHeight: 36 }}
      />
      {trailing ?? (
        <button
          type="button"
          onClick={onSend}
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
      )}
    </div>
  );
};

export default AutoGrowComposer;
