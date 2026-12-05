import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { DriverPanelOrder } from '../types';
import RatingSnapshotBlock from './RatingSnapshotBlock';

interface CustomerReviewSectionProps {
  orderData: DriverPanelOrder | null;
}

/**
 * The review the customer left for THIS delivery — the driver is its subject,
 * so it is shown back on the finished run the same way the merchant order
 * detail shows it on the driver card ("Order review"). The aggregate lives on
 * the driver Reviews page; this is the per-order read-back. Hidden until a
 * review exists (the customer reviews after delivery, so active runs never
 * render it).
 */
const CustomerReviewSection: React.FC<CustomerReviewSectionProps> = ({ orderData }) => {
  const { t } = useTranslator();
  const review = orderData?.delivery_review ?? null;
  if (!review) return null;
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex items-center gap-1.5 mb-2">
        <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
        </svg>
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
          {t('driver.review.title')}
        </h4>
      </div>
      <div className="rounded-lg border border-amber-100 bg-amber-50/60 px-2.5 py-2 dark:border-amber-500/20 dark:bg-amber-500/10">
        <RatingSnapshotBlock label={t('driver.review.how')} snapshot={review} />
      </div>
    </div>
  );
};

export default CustomerReviewSection;
