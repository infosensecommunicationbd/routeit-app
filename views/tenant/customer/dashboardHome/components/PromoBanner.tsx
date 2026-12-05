import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PromoBannerFrame, { resolvePromoImageUrl } from '../../../../../components/common/PromoBannerFrame';
import {
  fetchCustomerPromotions,
  recordPromotionClick,
  recordPromotionImpression,
  type CustomerPromotionSlide,
} from '../../../../../services/promotions';

/**
 * Hero promo banner for the customer dashboard.
 *
 * Layout mirrors the marketing-hero pattern: a full-bleed banner
 * image (the uploaded Routeit artwork or any merchant-published
 * banner) sits behind the copy, a "NEW" pill in the top-left, a
 * two-line headline (second line is the accent color so the eye
 * lands on the value prop) and a short subtitle. Circular previous /
 * next arrows hug the left + right edges, dot indicators sit at the
 * bottom-center.
 *
 * The whole banner becomes a click target when the active slide
 * has a CTA destination. Arrows and dots stop propagation so they
 * don't double-fire the click bump.
 *
 * Slides come from the backend (/customer/promotions) when the
 * tenant has published any; otherwise we show the compile-time
 * fallback so the dashboard never renders bare. Banners are
 * merchant-controlled — customers cannot dismiss them. Pausing
 * happens via the merchant Settings → Customer banners surface.
 */
export interface PromoSlide {
  id: string;
  /** Absolute image URL for the banner artwork. Seeded "Default - <key>"
   *  banners may arrive as an `'illustration:<key>'` sentinel, which we
   *  resolve to the real image via `ILLUSTRATION_IMAGE_MAP`. */
  imageUrl: string;
  imageAlt: string;
  /** Optional "NEW" / "Sale" / etc. pill copy. */
  badge?: string;
  /** Headline first line — rendered in white. */
  title?: string;
  /** Headline second line — rendered in the accent color so the
   *  eye lands on the value prop. */
  titleAccent?: string;
  body?: string;
  ctaLabel?: string;
  ctaTo?: string;
  ctaHref?: string;
}

// Note: an earlier iteration shipped a dismiss button + per-slide
// localStorage flag so customers could hide individual slides. That
// behavior was removed — banners are merchant-controlled and must
// stay visible until the merchant pauses / expires them via Settings.
// Stale dismissal flags in localStorage are now ignored.

const DEFAULT_IMAGE_SLIDES: PromoSlide[] = [
  {
    id: 'default-faster-deliveries',
    imageUrl: '/asset/Customer%20banner/Faster%20deliveries.png',
    imageAlt: 'Routeit delivery truck on its route',
    badge: 'New',
    title: 'Faster deliveries,',
    titleAccent: 'every time.',
    body: 'Reliable tracking. Real-time updates. Delivered with care.',
    ctaLabel: 'Add order',
    ctaTo: '/customer/dashboard/orders?action=create',
  },
  {
    id: 'default-send-parcel',
    imageUrl: '/asset/Customer%20banner/Send%20a%20parcel.png',
    imageAlt: 'A parcel ready to ship with Routeit',
    badge: 'Parcel',
    title: 'Send a parcel',
    titleAccent: 'across the city.',
    body: 'Same-day pickup and drop-off for documents, gifts, returns.',
    ctaLabel: 'Send a parcel',
    ctaTo: '/customer/dashboard/orders?action=create',
  },
  {
    id: 'default-support',
    imageUrl: '/asset/Customer%20banner/Need%20a%20hand.png',
    imageAlt: 'Routeit support team ready to help',
    badge: 'Support',
    title: 'Need a hand?',
    titleAccent: 'We are one tap away.',
    body: 'Open a ticket and our team gets back fast.',
    ctaLabel: 'Get support',
    ctaTo: '/customer/dashboard/support',
  },
];

const fromBackend = (s: CustomerPromotionSlide): PromoSlide => {
  return {
    id: s.id,
    // Text-only banners keep an empty imageUrl and render on the banner's
    // gradient/accent background instead of being dropped. The <img> below is
    // conditional on a resolved URL, so no broken-image icon shows.
    imageUrl: s.image_url ?? '',
    imageAlt: s.image_alt ?? s.title ?? 'Promotional banner',
    // Every overlay element flows from the API so merchants can
    // edit the badge pill + second-line accent alongside the
    // title / body / CTA without code changes.
    badge: s.badge || undefined,
    title: s.title || undefined,
    titleAccent: s.title_accent || undefined,
    body: s.body || undefined,
    ctaLabel: s.cta_label ?? undefined,
    ctaTo: s.cta_to ?? undefined,
    ctaHref: s.cta_href ?? undefined,
  };
};

interface PromoBannerProps {
  slides?: PromoSlide[];
  rotateMs?: number;
}

export const PromoBanner: React.FC<PromoBannerProps> = ({
  slides: slidesOverride,
  rotateMs = 7000,
}) => {
  const navigate = useNavigate();
  const initialSlides = slidesOverride && slidesOverride.length > 0 ? slidesOverride : DEFAULT_IMAGE_SLIDES;
  const [slides, setSlides] = useState<PromoSlide[]>(initialSlides);
  // Tenant-level master switch — when the merchant disables banners
  // entirely via Settings → Customer banners the endpoint returns
  // enabled=false + slides=[]. We hide the whole component (no
  // compile-time fallback) so the dashboard collapses cleanly.
  const [enabled, setEnabled] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [impressed, setImpressed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (slidesOverride && slidesOverride.length > 0) return;
    let cancelled = false;

    const load = async () => {
      const remote = await fetchCustomerPromotions();
      if (cancelled) return;
      // Honor the merchant master switch — when off, hide the banner
      // entirely and drop the fallback defaults too.
      if (!remote.enabled) {
        setEnabled(false);
        setSlides([]);
        return;
      }
      setEnabled(true);
      const mapped = remote.slides.map(fromBackend);
      if (mapped.length === 0) return; // Keep the fallback in place.
      setSlides(mapped);
    };

    void load();

    // Re-fetch when the customer returns to the tab/window so merchant edits
    // appear without a full reload. Deliberately only on focus / visibility
    // regain — no tight polling.
    const onFocus = () => { void load(); };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void load();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [slidesOverride]);

  // Banners are merchant-controlled — there's no per-customer dismiss
  // path anymore. visibleSlides == slides; the indirection stays so
  // the references below don't need a global rename.
  const visibleSlides = slides;
  const safeIndex = visibleSlides.length === 0 ? 0 : activeIndex % visibleSlides.length;
  const slide = visibleSlides[safeIndex];

  useEffect(() => {
    if (!slide) return;
    if (impressed.has(slide.id)) return;
    setImpressed((prev) => {
      const next = new Set(prev);
      next.add(slide.id);
      return next;
    });
    void recordPromotionImpression(slide.id);
  }, [slide, impressed]);

  useEffect(() => {
    if (!slide || paused || rotateMs <= 0 || visibleSlides.length <= 1) return;
    const id = window.setTimeout(() => {
      setActiveIndex((i) => (i + 1) % visibleSlides.length);
    }, rotateMs);
    return () => window.clearTimeout(id);
  }, [slide, paused, rotateMs, visibleSlides.length, safeIndex]);

  // Master switch off → hide the banner entirely. The slide branch
  // below catches the post-fetch empty case (which would only happen
  // if the override prop was empty + backend off — defensive).
  if (!enabled || !slide) return null;

  const onBannerClick = () => {
    void recordPromotionClick(slide.id);
    if (slide.ctaTo) {
      navigate(slide.ctaTo);
    } else if (slide.ctaHref) {
      window.open(slide.ctaHref, '_blank', 'noopener,noreferrer');
    }
  };

  const previous = (event: React.MouseEvent) => {
    event.stopPropagation();
    setActiveIndex((i) => (i - 1 + visibleSlides.length) % visibleSlides.length);
  };
  const next = (event: React.MouseEvent) => {
    event.stopPropagation();
    setActiveIndex((i) => (i + 1) % visibleSlides.length);
  };

  const hasCta = !!(slide.ctaTo || slide.ctaHref);
  // Seeded "Default - <key>" banners arrive as `illustration:<key>` — resolve
  // those to the real banner artwork. Everything else is already an image URL.
  const bannerImageUrl = resolvePromoImageUrl(slide.imageUrl);

  return (
    <PromoBannerFrame
      slide={{
        imageUrl: bannerImageUrl,
        imageAlt: slide.imageAlt,
        badge: slide.badge,
        title: slide.title,
        titleAccent: slide.titleAccent,
        body: slide.body,
        ctaLabel: slide.ctaLabel,
      }}
      showCta={hasCta}
      imgLoading="lazy"
      className={hasCta ? 'cursor-pointer transition-shadow hover:shadow-md' : ''}
      wrapperProps={{
        onMouseEnter: () => setPaused(true),
        onMouseLeave: () => setPaused(false),
        onFocus: () => setPaused(true),
        onBlur: () => setPaused(false),
        onClick: hasCta ? onBannerClick : undefined,
        role: hasCta ? 'button' : undefined,
        tabIndex: hasCta ? 0 : undefined,
        onKeyDown: hasCta
          ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onBannerClick(); } }
          : undefined,
      }}
      overlay={
        // Prev / next arrows + dot indicators — carousel controls, shown only
        // when more than one slide. Stop propagation so they don't fire the
        // banner click bump.
        visibleSlides.length > 1 ? (
          <>
            <button
              type="button"
              onClick={previous}
              aria-label="Previous banner"
              className="absolute left-3 top-1/2 z-20 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/30"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next banner"
              className="absolute right-3 top-1/2 z-20 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/30"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5">
              {visibleSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setActiveIndex(idx); }}
                  aria-label={`Show banner ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === safeIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        ) : null
      }
    />
  );
};

export default PromoBanner;
