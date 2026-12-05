import React, { useState } from 'react';
import type { AdvertisedCode } from '../../../../services/loyalty';
import { formatCurrency } from '../wallet/helpers';
import { getCachedMerchantBrand } from '../../../../services/merchantBrand';
import { formatDiscount } from './rewardsFormat';

/**
 * One advertised public code, shown to customers in the Points "Offers" strip
 * and on the dashboard teaser. The code is copyable; applying it happens in the
 * "New order" screen, so this card is display-only.
 */
const AdvertisedCodeCard: React.FC<{ code: AdvertisedCode }> = ({ code }) => {
  const [copied, setCopied] = useState(false);
  const { currency } = getCachedMerchantBrand();

  const offer = formatDiscount(code.discount_type, code.discount_value, currency);
  const title = code.name || offer;
  const subParts: string[] = [];
  if (code.name) subParts.push(offer);
  if (code.min_order) subParts.push(`min ${formatCurrency(code.min_order, currency)}`);
  const sub = subParts.join(' · ');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the code is still visible to copy by hand */
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className="min-w-0">
        <p className="truncate text-[13px] font-semibold text-gray-900">{title}</p>
        {sub && <p className="mt-0.5 text-[11px] text-gray-500">{sub}</p>}
        {code.description && <p className="mt-0.5 truncate text-[11px] text-gray-400">{code.description}</p>}
      </div>
      <button
        type="button"
        onClick={copy}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-[#2548AB]/40 bg-[#2548AB]/5 px-3 py-2 text-[12px] font-mono font-bold tracking-widest text-[#2548AB] transition hover:bg-[#2548AB]/10"
        aria-label={`Copy code ${code.code}`}
        title={copied ? 'Copied' : 'Copy code'}
      >
        {copied ? 'Copied' : code.code}
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      </button>
    </div>
  );
};

export default AdvertisedCodeCard;
