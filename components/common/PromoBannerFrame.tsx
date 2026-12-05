import React from 'react';

/**
 * Presentational shell for a single customer-dashboard promo banner.
 *
 * This is the ONE place the banner's visual (full-bleed artwork band +
 * overlaid copy) is authored. Two surfaces render it:
 *   - the live customer banner (`PromoBanner`), which wraps it with
 *     rotation, click-through navigation, and impression tracking, and
 *     injects the carousel arrows/dots via `overlay`;
 *   - the merchant Settings → Customer banners live preview, which
 *     renders it statically (no analytics) so a merchant sees exactly
 *     what a customer will see while they edit.
 *
 * It is intentionally logic-free: no data fetching, no navigation, no
 * telemetry. Callers pass an already-resolved image URL (run it through
 * {@link resolvePromoImageUrl} first) and any interaction handlers via
 * `wrapperProps`.
 */

/**
 * The three built-in "Default · <key>" banners are seeded server-side
 * with `image_url = 'illustration:<key>'`. Resolve those sentinels to
 * the bundled banner artwork (served from the same app on both the
 * merchant and customer surfaces) so seeded banners render a real image
 * rather than a placeholder.
 */
export const PROMO_ILLUSTRATION_IMAGE_MAP: Record<string, string> = {
  truck: '/asset/Customer%20banner/Faster%20deliveries.png',
  parcel: '/asset/Customer%20banner/Send%20a%20parcel.png',
  support: '/asset/Customer%20banner/Need%20a%20hand.png',
};

const ILLUSTRATION_PREFIX = 'illustration:';

/**
 * Turn a stored `image_url` into a renderable `<img src>`:
 *   - null / '' → null (copy-only banner, renders on the gradient);
 *   - `illustration:<key>` → the mapped artwork, or null if unknown;
 *   - anything else → returned as-is (already an absolute/relative URL).
 */
export function resolvePromoImageUrl(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  if (imageUrl.startsWith(ILLUSTRATION_PREFIX)) {
    return PROMO_ILLUSTRATION_IMAGE_MAP[imageUrl.slice(ILLUSTRATION_PREFIX.length)] ?? null;
  }
  return imageUrl;
}

export interface PromoBannerFrameSlide {
  /** Already-resolved image URL, or null/'' for a copy-only banner. */
  imageUrl?: string | null;
  imageAlt?: string;
  /** Small uppercase pill above the headline. */
  badge?: string;
  /** Headline first line — rendered in white. */
  title?: string;
  /** Headline second line — rendered in the accent shade. */
  titleAccent?: string;
  body?: string;
  ctaLabel?: string;
}

interface PromoBannerFrameProps {
  slide: PromoBannerFrameSlide;
  /** Render the CTA pill. Mirrors the live banner, which only shows the
   *  CTA when a destination exists — pass the same guard here. */
  showCta?: boolean;
  /** Injected into the artwork band above the copy — carousel arrows +
   *  dots on the live banner, nothing in the static preview. */
  overlay?: React.ReactNode;
  /** `<img loading>` hint — 'lazy' for the live banner, 'eager' for the
   *  in-view preview. */
  imgLoading?: 'lazy' | 'eager';
  /** Extra classes on the outer wrapper (e.g. cursor + hover affordance
   *  when the banner is click-through). */
  className?: string;
  /** Interaction props (click / hover / keyboard / roles) spread onto the
   *  outer wrapper. Absent in the static preview. */
  wrapperProps?: React.HTMLAttributes<HTMLDivElement>;
}

// Fixed brand gradient — the copy-only fallback tint and the backdrop the
// artwork sits on. Shared verbatim by every banner surface.
const BANNER_GRADIENT = 'bg-gradient-to-br from-[#4060c4] via-[#2548AB] to-[#1e3d8f]';

export const PromoBannerFrame: React.FC<PromoBannerFrameProps> = ({
  slide,
  showCta = false,
  overlay,
  imgLoading = 'lazy',
  className = '',
  wrapperProps,
}) => {
  const { imageUrl, imageAlt, badge, title, titleAccent, body, ctaLabel } = slide;

  return (
    <div
      {...wrapperProps}
      className={`group @container relative overflow-hidden rounded-2xl ${BANNER_GRADIENT} shadow-sm ${className}`}
    >
      {/* Full-bleed artwork — always fills the whole banner at every width.
          The images are ultra-wide (5.52:1) with the subject on the right and
          empty blue on the left, so `object-right` crops the empty left edge
          and never the subject; the copy is overlaid on that scrimmed left
          band. */}
      <div className="absolute inset-0">
        {imageUrl && (
          <img
            src={imageUrl}
            alt={imageAlt ?? ''}
            loading={imgLoading}
            className="absolute inset-0 h-full w-full object-cover object-right"
          />
        )}
        {/* Left scrim keeps the overlaid copy legible over the artwork. */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#102a66]/80 via-[#102a66]/35 to-transparent" />
        {overlay}
      </div>

      {/* Copy — overlaid on the left in every mode; gives the banner its height.
          Left padding clears the carousel chevron when arrows are present. */}
      <div className="relative z-10 flex min-h-[168px] items-center px-6 py-6 @min-[1100px]:min-h-[200px] @min-[1100px]:py-9">
        <div className="min-w-0 max-w-md pl-8 @min-[1100px]:pl-10">
          {badge && (
            <span className="inline-flex items-center rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2548AB] shadow-sm">
              {badge}
            </span>
          )}
          {(title || titleAccent) && (
            <h3 className="mt-3 text-[26px] font-bold leading-[1.1] text-white drop-shadow-sm @min-[1100px]:text-[34px]">
              {title && <span className="block">{title}</span>}
              {titleAccent && <span className="block text-white/90">{titleAccent}</span>}
            </h3>
          )}
          {body && (
            <p className="mt-3 max-w-md text-[12px] leading-relaxed text-white/95 @min-[1100px]:text-[13px]">
              {body}
            </p>
          )}
          {ctaLabel && showCta && (
            <span className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-4 text-[12px] font-semibold text-[#2548AB] shadow-sm">
              {ctaLabel}
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default PromoBannerFrame;
