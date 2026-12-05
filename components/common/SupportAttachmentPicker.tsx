import React, { useRef } from 'react';
import {
  SUPPORT_ATTACHMENT_ACCEPT,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_MAX_FILES,
} from '../../services/support';

/*
 * Paperclip control + selected-file chips for a support-chat composer.
 *
 * Shared by the customer, driver and merchant composers so all three enforce
 * the same envelope the endpoints validate (5 files, 5 MB each, images + PDF)
 * and reject an oversized file locally instead of spending an upload only to
 * be 422'd.
 */

interface SupportAttachmentPickerProps {
  files: File[];
  onChange: (files: File[]) => void;
  /** Surfaced when a pick is rejected (too many / too large / wrong type). */
  onError?: (message: string) => void;
  disabled?: boolean;
}

const ACCEPTED_EXTENSIONS = SUPPORT_ATTACHMENT_ACCEPT.split(',').map((e) => e.trim().toLowerCase());

const isAccepted = (file: File) =>
  ACCEPTED_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext));

const prettySize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** The attach button — render it beside the send button. */
export const SupportAttachButton: React.FC<SupportAttachmentPickerProps> = ({
  files,
  onChange,
  onError,
  disabled = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handlePick = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return;
    const incoming = Array.from(picked);
    const accepted: File[] = [];

    for (const file of incoming) {
      if (!isAccepted(file)) {
        onError?.(`${file.name} isn't a supported file type. Attach an image or a PDF.`);
        continue;
      }
      if (file.size > SUPPORT_ATTACHMENT_MAX_BYTES) {
        onError?.(`${file.name} is ${prettySize(file.size)} — the limit is 5 MB per file.`);
        continue;
      }
      accepted.push(file);
    }

    const room = SUPPORT_ATTACHMENT_MAX_FILES - files.length;
    if (accepted.length > room) {
      onError?.(`You can attach up to ${SUPPORT_ATTACHMENT_MAX_FILES} files per message.`);
    }
    if (room > 0 && accepted.length > 0) {
      onChange([...files, ...accepted.slice(0, room)]);
    }
    // Reset so picking the SAME file again still fires a change event.
    if (inputRef.current) inputRef.current.value = '';
  };

  const atLimit = files.length >= SUPPORT_ATTACHMENT_MAX_FILES;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={SUPPORT_ATTACHMENT_ACCEPT}
        className="hidden"
        onChange={(e) => handlePick(e.target.files)}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || atLimit}
        title={atLimit ? `Up to ${SUPPORT_ATTACHMENT_MAX_FILES} files per message` : 'Attach a file'}
        aria-label="Attach a file"
        className={`shrink-0 rounded-lg p-2 transition-colors ${
          disabled || atLimit
            ? 'cursor-not-allowed text-gray-300'
            : 'text-gray-400 hover:bg-gray-100 hover:text-[#2548AB]'
        }`}
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 10-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
        </svg>
      </button>
    </>
  );
};

/** Chips for the files staged on the composer, each removable before sending. */
export const SupportAttachmentChips: React.FC<{ files: File[]; onChange: (files: File[]) => void; disabled?: boolean }> = ({
  files,
  onChange,
  disabled = false,
}) => {
  if (files.length === 0) return null;
  return (
    <div className="mb-2 flex flex-wrap gap-1.5">
      {files.map((file, i) => (
        <span
          key={`${file.name}-${i}`}
          className="inline-flex max-w-[220px] items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-[11px] text-gray-600"
        >
          <span className="truncate">{file.name}</span>
          <span className="shrink-0 text-gray-400">{prettySize(file.size)}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(files.filter((_, idx) => idx !== i))}
            aria-label={`Remove ${file.name}`}
            className="shrink-0 text-gray-400 transition-colors hover:text-rose-600 disabled:opacity-40"
          >
            <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </span>
      ))}
    </div>
  );
};
