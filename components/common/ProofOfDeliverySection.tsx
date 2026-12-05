import React, { useState } from 'react';
import ImageLightbox from './ImageLightbox';
import { formatOrderStamp } from '../../utils/date';

/**
 * Proof-of-delivery panel — the real driver-captured photo plus the
 * delivered / photo-captured stamps.
 *
 * Promoted verbatim out of `ServerPODSection` in
 * `views/dashboard/orders/components/DeliveryInfo.tsx` so the merchant order
 * detail and the customer order detail paint one implementation. Every class
 * string is byte-identical to that merchant source.
 *
 * Props are primitives on purpose — no `DummyOrder`, no customer payload type —
 * so either surface feeds it from whatever shape it already holds. Optional
 * props default to today's merchant output: pass only `photoUrl` +
 * timestamps and it renders exactly what the merchant page has always rendered.
 */
interface ProofOfDeliverySectionProps {
  /** Fully-resolved (absolute) photo URL. */
  photoUrl: string;
  /** Section heading, also the photo's alt text. Defaults to "Proof of
   *  delivery"; a store-pickup order was collected, so its caller passes the
   *  pickup wording (`proofOfHandoverLabel`). */
  title?: string;
  /** ISO instant the order was delivered. Omitted → the tile isn't rendered. */
  deliveredAtIso?: string | null;
  /** Already-resolved label for that tile. Defaults to "Delivered at"; a
   *  store-pickup order was collected, not delivered, so its caller passes
   *  the pickup wording. */
  deliveredLabel?: string;
  /** ISO instant the photo was captured. Omitted → the tile isn't rendered. */
  completedAtIso?: string | null;
  /**
   * How the full-size photo opens.
   * - `'newtab'` (default, merchant behaviour) — plain link to the asset.
   * - `'lightbox'` — customer-only: the same link intercepts the click and
   *   opens the shared fullscreen viewer instead, which is the better mobile
   *   affordance. Markup and classes are identical in both modes; only the
   *   `target`/`rel` attributes and the click handler differ, so a
   *   middle-click still opens the asset directly.
   */
  openMode?: 'newtab' | 'lightbox';
}

export const ProofOfDeliverySection: React.FC<ProofOfDeliverySectionProps> = ({
  photoUrl,
  title = 'Proof of delivery',
  deliveredAtIso,
  deliveredLabel = 'Delivered at',
  completedAtIso,
  openMode = 'newtab',
}) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const deliveredAt = deliveredAtIso ? formatOrderStamp(deliveredAtIso) : '';
  const completedAt = completedAtIso ? formatOrderStamp(completedAtIso) : '';
  const lightbox = openMode === 'lightbox';
  return (
    <div>
      <h4 className="text-[13px] font-semibold text-gray-900 mb-3">{title}</h4>
      <div className="bg-emerald-50/50 rounded-xl border border-emerald-200/60 p-4 space-y-3">
        <a
          href={photoUrl}
          target={lightbox ? undefined : '_blank'}
          rel={lightbox ? undefined : 'noopener noreferrer'}
          onClick={lightbox ? (e) => { e.preventDefault(); setLightboxOpen(true); } : undefined}
          className="block overflow-hidden rounded-lg border border-emerald-200 bg-white"
          title={lightbox ? 'View full size' : 'Open full-size in a new tab'}
        >
          <img
            src={photoUrl}
            alt={title}
            className="w-full max-h-80 object-contain bg-gray-50"
          />
        </a>
        <div className="grid grid-cols-2 gap-3">
          {deliveredAt && (
            <div>
              <p className="text-[11px] font-medium text-gray-500">{deliveredLabel}</p>
              <p className="text-[12px] font-medium text-gray-900 mt-0.5">{deliveredAt}</p>
            </div>
          )}
          {completedAt && (
            <div>
              <p className="text-[11px] font-medium text-gray-500">Photo captured</p>
              <p className="text-[12px] font-medium text-gray-900 mt-0.5">{completedAt}</p>
            </div>
          )}
        </div>
      </div>
      {lightbox && (
        <ImageLightbox
          open={lightboxOpen}
          src={photoUrl}
          alt={title}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
};

export default ProofOfDeliverySection;
