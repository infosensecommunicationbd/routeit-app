import React, { useState } from 'react';
import ImageLightbox from './ImageLightbox';
import { resolveSupportImageUrl } from '../../services/platformSupport';

/**
 * Thumbnail grid for a support message's image attachments. Click any
 * thumbnail to open it fullscreen. Renders nothing when there are none.
 */
const MessageAttachments: React.FC<{
  attachments?: string[];
  align?: 'left' | 'right';
}> = ({ attachments, align = 'left' }) => {
  const [active, setActive] = useState<string | null>(null);

  if (!attachments || attachments.length === 0) return null;

  return (
    <>
      <div className={`mt-2 flex flex-wrap gap-2 ${align === 'right' ? 'justify-end' : ''}`}>
        {attachments.map((raw, i) => {
          const url = resolveSupportImageUrl(raw) ?? raw;
          return (
            <button key={i} type="button" onClick={() => setActive(url)} className="block" aria-label="Open attachment">
              <img
                src={url}
                alt="Attachment"
                className="h-32 w-32 rounded-lg border border-slate-200 object-cover transition hover:opacity-90"
              />
            </button>
          );
        })}
      </div>
      <ImageLightbox open={!!active} src={active ?? ''} alt="Support attachment" onClose={() => setActive(null)} />
    </>
  );
};

export default MessageAttachments;
