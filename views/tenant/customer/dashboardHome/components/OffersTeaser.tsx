import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchPublicCodes, type AdvertisedCode } from '../../../../../services/loyalty';
import AdvertisedCodeCard from '../../rewards/AdvertisedCodeCard';

/**
 * Compact "Offers" strip on the customer dashboard home. Self-gating: the
 * advertised-codes endpoint returns an empty list when the loyalty program is
 * off or the merchant has no advertised codes, so the teaser renders nothing in
 * those cases — no points-enabled plumbing needed here.
 */
export const OffersTeaser: React.FC = () => {
  const [codes, setCodes] = useState<AdvertisedCode[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchPublicCodes()
      .then((rows) => { if (!cancelled) setCodes(rows); })
      .catch(() => { /* silent — the teaser is optional, never block the dashboard */ });
    return () => { cancelled = true; };
  }, []);

  if (codes.length === 0) return null;

  return (
    <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold text-gray-900">Coupon codes for you</h2>
          <p className="mt-0.5 text-[11px] text-gray-500">Apply a code at checkout, or redeem your rewards for more.</p>
        </div>
        <Link to="/customer/dashboard/rewards" className="shrink-0 text-[12px] font-semibold text-[#2548AB] transition hover:text-[#1e3d8f]">
          View rewards
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
        {codes.slice(0, 4).map((code) => (
          <AdvertisedCodeCard key={code.code} code={code} />
        ))}
      </div>
    </div>
  );
};

export default OffersTeaser;
