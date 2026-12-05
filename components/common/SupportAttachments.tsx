import React from 'react';
import { resolveSupportAttachmentUrl } from '../../services/support';

/*
 * Attachments rendered inside a support-chat message bubble.
 *
 * Shared by the customer, driver and merchant conversation panels so a photo
 * sent from one side looks the same when it is read from the other. Images
 * render as thumbnails that open full-size in a new tab; anything else (PDFs)
 * renders as a labelled file chip.
 */

interface SupportAttachmentsProps {
  /** Relative `/storage/...` (or absolute) URLs from the message payload. */
  urls?: string[];
  /** Bubble tone — the chips sit on a colored bubble on the author's own side. */
  onDark?: boolean;
  className?: string;
}

const isImage = (url: string) => /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url);

/** Last path segment, percent-decoded, as the display name for a file chip. */
const fileNameOf = (url: string): string => {
  const raw = url.split('?')[0].split('/').pop() || 'Attachment';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export const SupportAttachments: React.FC<SupportAttachmentsProps> = ({ urls, onDark = false, className = '' }) => {
  const list = (urls ?? []).filter(Boolean);
  if (list.length === 0) return null;

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {list.map((raw) => {
        const href = resolveSupportAttachmentUrl(raw);
        const name = fileNameOf(raw);
        if (isImage(raw)) {
          return (
            <a
              key={raw}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="block overflow-hidden rounded-lg border border-black/10 bg-white/10"
              title={name}
            >
              <img src={href} alt={name} className="h-24 w-24 object-cover" loading="lazy" />
            </a>
          );
        }
        return (
          <a
            key={raw}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex max-w-[220px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              onDark
                ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                : 'border-gray-200 bg-white text-gray-700 hover:border-[#2548AB]/40 hover:text-[#2548AB]'
            }`}
            title={name}
          >
            <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 10-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
            </svg>
            <span className="truncate">{name}</span>
          </a>
        );
      })}
    </div>
  );
};

export default SupportAttachments;
