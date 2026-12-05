import React from 'react';
import { formatRelativeTime } from '../../../utils/relativeTime';
import HighlightedText from '../HighlightedText';

/**
 * Shared support-ticket message bubble. Rendered by the admin, merchant, and
 * driver conversation views so the avatar, alignment, and timestamp stay
 * identical across surfaces. Each view computes `mine` from its own role
 * check and passes any surface-specific extras (e.g. image attachments)
 * through `children`, which render directly under the bubble.
 *
 * Content is treated as plain, user-authored text — never markdown/HTML — and
 * is exempt from the sentence-case normalizer.
 */
const AVATAR_COLORS = ['bg-cyan-600', 'bg-indigo-600', 'bg-violet-600', 'bg-rose-600', 'bg-emerald-600', 'bg-amber-600'];

export const getAvatarColor = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

export const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export interface MessageBubbleProps {
  author: string;
  content: string;
  createdAt: string | Date | null;
  /** True for the current surface's own outgoing messages — aligns right, blue bubble. */
  mine: boolean;
  /** `internal` renders the amber private-note treatment and badge. */
  tone?: 'default' | 'internal';
  /** Extra classes for the outer row (e.g. a search-match highlight ring). */
  className?: string;
  /** In-thread search term. Occurrences inside `content` are marked, so a hit
   *  is visible at the word rather than only as a ring around the message. */
  highlight?: string;
  /** Rendered under the bubble — used for image attachments. */
  children?: React.ReactNode;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({
  author,
  content,
  createdAt,
  mine,
  tone = 'default',
  className,
  highlight,
  children,
}) => {
  const internal = tone === 'internal';
  const avatarColor = internal ? 'bg-amber-500' : mine ? 'bg-[#2548AB]' : getAvatarColor(author);
  const bubbleTone = internal
    ? 'bg-amber-50 border border-amber-200 text-amber-900 rounded-tl-md'
    : mine
      ? 'bg-[#2548AB] text-white rounded-tr-md'
      : 'bg-white border border-gray-200 text-gray-700 rounded-tl-md shadow-sm';

  return (
    <div className={`flex gap-3 ${mine ? 'flex-row-reverse' : ''}${className ? ` ${className}` : ''}`}>
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-bold shrink-0 ${avatarColor}`}
        title={author}
        aria-hidden="true"
      >
        {getInitials(author)}
      </div>
      <div className={`max-w-[75%] min-w-0 ${mine ? 'text-right' : ''}`}>
        <div className={`flex items-center gap-2 mb-1 ${mine ? 'justify-end' : ''}`}>
          {/* Author is user data (a proper noun) — exempt from the normalizer. */}
          <span data-no-sentence-case="true" className="text-[11px] font-semibold text-gray-700">{author}</span>
          {internal && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-700 px-2 py-0.5 text-[9px] font-bold">
              <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
              Private note
            </span>
          )}
          <span className="text-[10px] text-gray-400">{formatRelativeTime(createdAt)}</span>
        </div>
        {content && (
          <div className={`rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${bubbleTone}`}>
            {/* User-authored content — exempt from the sentence-case normalizer. */}
            <p data-no-sentence-case="true" className="whitespace-pre-wrap break-words">
              <HighlightedText
                text={content}
                query={highlight}
                // The outgoing bubble is solid blue, so the default light-
                // surface mark would vanish into it.
                markClassName={mine ? 'bg-yellow-300 text-gray-900 rounded-[2px]' : undefined}
              />
            </p>
          </div>
        )}
        {children}
      </div>
    </div>
  );
};

export default MessageBubble;
