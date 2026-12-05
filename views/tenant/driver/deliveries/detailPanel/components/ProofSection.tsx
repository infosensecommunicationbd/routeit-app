import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { DriverPanelOrder } from '../types';
import { resolvePodPhotoUrl } from '../../../../../../services/orders';
import ImageLightbox from '../../../../../../components/common/ImageLightbox';
import { formatInMerchantTz } from '../../../../../../utils/date';

interface ProofSectionProps {
  orderData: DriverPanelOrder | null;
  isDone: boolean;
}

// Proof of delivery - the evidence the driver captured at the door, shown
// back on the delivered order the same way the merchant detail shows it
// (photo + delivered/captured stamps). Only renders once the order is
// delivered AND a POD photo exists on the payload.
const ProofSection: React.FC<ProofSectionProps> = ({ orderData, isDone }) => {
  const { t } = useTranslator();
  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  if (!isDone || !orderData?.pod_photo_url) return null;
  const photoUrl = resolvePodPhotoUrl(orderData.pod_photo_url);
  if (!photoUrl) return null;
  const stampOpts = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } as const;
  const deliveredStamp = orderData.delivered_at ? formatInMerchantTz(orderData.delivered_at, stampOpts) : null;
  const capturedStamp = orderData.pod_completed_at ? formatInMerchantTz(orderData.pod_completed_at, stampOpts) : null;
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex items-center gap-1.5 mb-2">
        <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
          {t('driver.pod.heading')}
        </h4>
      </div>
      <button
        type="button"
        onClick={() => setLightboxOpen(true)}
        className="block w-full rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        aria-label={t('driver.pod.viewFull')}
      >
        <img
          src={photoUrl}
          alt={t('driver.pod.heading')}
          className="w-full max-h-48 object-contain bg-gray-50 dark:bg-gray-800"
        />
      </button>
      {(deliveredStamp || capturedStamp) && (
        <div className="mt-1.5 space-y-0.5">
          {deliveredStamp && (
            <p className="text-[11px] text-gray-500 dark:text-gray-400">{t('driver.pod.deliveredAt', { time: deliveredStamp })}</p>
          )}
          {capturedStamp && (
            <p className="text-[11px] text-gray-500 dark:text-gray-400">{t('driver.pod.captured', { time: capturedStamp })}</p>
          )}
        </div>
      )}
      <ImageLightbox
        open={lightboxOpen}
        src={photoUrl}
        alt={t('driver.pod.heading')}
        onClose={() => setLightboxOpen(false)}
      />
    </div>
  );
};

export default ProofSection;
