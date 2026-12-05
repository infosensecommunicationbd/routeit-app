import React from 'react';
import { CheckStrokeIcon } from './icons';

interface TenantHeroPanelProps {
  tenantName: string;
  tenantLogoUrl?: string | null;
  /** Override the default inline logo+name with a custom header (e.g. TenantWorkspaceLink). */
  headerSlot?: React.ReactNode;
  /** Hero image source. Falls back to a logo placeholder when omitted. */
  heroImageSrc?: string;
  heroImageAlt?: string;
  badge?: string;
  /** A node, not a string, so a heading that names the merchant can wrap the
   *  name in `data-no-sentence-case` and keep its capitalisation. */
  heading: React.ReactNode;
  description: string;
  fixedHeight?: boolean;
  /** Optional list of green-check bullet points rendered below the description. */
  features?: readonly string[];
  /** The merchant's primary colour, already legibility-adjusted by the API.
   *  Tints the badge, the feature checks and the ambient blobs so the panel
   *  wears the merchant's brand; absent keeps the platform palette. */
  brandColor?: string | null;
}

const TenantHeroPanel: React.FC<TenantHeroPanelProps> = ({
  tenantName,
  tenantLogoUrl,
  headerSlot,
  heroImageSrc,
  heroImageAlt,
  badge,
  heading,
  description,
  fixedHeight,
  features,
  brandColor,
}) => {
  const heightCls = fixedHeight ? 'lg:h-[680px]' : '';
  return (
    <section className={`relative overflow-hidden rounded-[24px] border border-slate-200 bg-white p-6 text-slate-900 shadow-[0_35px_80px_-35px_rgba(15,23,42,0.35)] sm:p-8 ${heightCls} lg:p-10`}>
      <div
        className="absolute -left-12 top-20 h-44 w-44 rounded-full bg-blue-100/50 blur-2xl"
        style={brandColor ? { backgroundColor: `${brandColor}14` } : undefined}
      />
      <div
        className="absolute -right-10 bottom-8 h-52 w-52 rounded-full bg-cyan-100/50 blur-2xl"
        style={brandColor ? { backgroundColor: `${brandColor}14` } : undefined}
      />

      <div className="relative z-10 flex h-full flex-col">
        {headerSlot ?? (
          <div className="mb-5 inline-flex w-fit items-center gap-2.5 rounded-[12px] p-2">
            {tenantLogoUrl ? (
              <img src={tenantLogoUrl} alt={`${tenantName} logo`} data-no-sentence-case="true" className="h-9 w-9 rounded-lg object-contain bg-white border border-slate-200" />
            ) : null}
            <span data-no-sentence-case="true" className="text-2xl font-bold text-slate-900">{tenantName}</span>
          </div>
        )}

        <div className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
          <div className="relative h-52 w-full bg-linear-to-br from-blue-50 to-cyan-50 flex items-center justify-center">
            {heroImageSrc ? (
              <>
                <img src={heroImageSrc} alt={heroImageAlt ?? tenantName} data-no-sentence-case="true" className="h-full w-full object-cover" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/20 to-transparent" />
              </>
            ) : tenantLogoUrl ? (
              <img src={tenantLogoUrl} alt={`${tenantName} logo`} data-no-sentence-case="true" className="max-h-32 max-w-[70%] object-contain" />
            ) : (
              <span className="text-6xl font-black text-slate-200">{tenantName.charAt(0)}</span>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3">
            <p data-no-sentence-case="true" className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">{tenantName}</p>
            <p className="text-xs font-black uppercase tracking-widest text-[#00A65A]">Active</p>
          </div>
        </div>

        {badge && (
          <span
            className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.2em] text-[#2548AB]"
            style={brandColor ? { color: brandColor, borderColor: `${brandColor}30`, backgroundColor: `${brandColor}0D` } : undefined}
          >
            <span className="h-2 w-2 rounded-full bg-[#00C966]" style={brandColor ? { backgroundColor: brandColor } : undefined} />
            {badge}
          </span>
        )}

        <h1 className="max-w-lg text-3xl font-bold leading-tight text-slate-900 sm:text-4xl lg:text-[2.75rem]">
          {heading}
        </h1>
        <p className="mt-4 max-w-xl text-sm font-medium text-slate-600 sm:text-base">{description}</p>

        {features && features.length > 0 && (
          <div className="mt-6 space-y-3">
            {features.map((feature) => (
              <div key={feature} className="flex items-start gap-3">
                <span
                  className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-[#00C966]/10"
                  style={{ backgroundColor: brandColor ? `${brandColor}1A` : undefined, color: brandColor || '#00C966' }}
                >
                  <CheckStrokeIcon className="h-3 w-3" />
                </span>
                <p className="text-sm font-semibold text-slate-600">{feature}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default TenantHeroPanel;
