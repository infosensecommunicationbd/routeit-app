import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { DriverPanelOrder } from '../types';

interface ParcelSectionProps {
  orderData: DriverPanelOrder | null;
  packageDetails: NonNullable<DriverPanelOrder['package_details']> | null;
  handlingFlags: string[];
  /** Reporting tags (Heavy, Notify customer, …) set by the merchant — shown so
   *  the driver sees the same tag set as the merchant order detail. */
  tags?: string[];
}

// Parcel - items count plus the structured package_details captured
// at order creation: weight, dimensions, type, handling flags.
const ParcelSection: React.FC<ParcelSectionProps> = ({ orderData, packageDetails, handlingFlags, tags = [] }) => {
  const { t } = useTranslator();
  if (!orderData) return null;
  const itemCount = orderData.items?.length ?? 0;
  const weight = packageDetails?.weight_kg;
  const length = packageDetails?.length_cm;
  const width = packageDetails?.width_cm;
  const height = packageDetails?.height_cm;
  const dimensions = (length != null && width != null && height != null)
    ? `${length}×${width}×${height} cm`
    : null;
  const volume = packageDetails?.volume_l;
  const packageType = packageDetails?.package_type ?? null;
  if (
    itemCount === 0
    && weight == null
    && !dimensions
    && volume == null
    && !packageType
    && handlingFlags.length === 0
    && tags.length === 0
  ) {
    return null;
  }
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex items-center gap-1.5 mb-2">
        <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">{t('driver.parcel.title')}</h4>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {itemCount > 0 && (
          <span className="inline-flex items-center text-[11px] font-medium rounded-full border border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 px-2 py-[2px]">
            {t(itemCount === 1 ? 'driver.items.count.one' : 'driver.items.count.other', { count: itemCount })}
          </span>
        )}
        {packageType && (
          <span className="inline-flex items-center text-[11px] font-medium rounded-full border border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 px-2 py-[2px]">
            {packageType}
          </span>
        )}
        {weight != null && (
          <span className="inline-flex items-center text-[11px] font-medium rounded-full border border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 px-2 py-[2px]">
            {weight} kg
          </span>
        )}
        {dimensions && (
          <span className="inline-flex items-center text-[11px] font-medium rounded-full border border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 px-2 py-[2px]">
            {dimensions}
          </span>
        )}
        {volume != null && (
          <span className="inline-flex items-center text-[11px] font-medium rounded-full border border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 px-2 py-[2px]">
            {volume} L
          </span>
        )}
        {handlingFlags.map((flag) => (
          <span
            key={flag}
            className="inline-flex items-center text-[11px] font-medium rounded-full border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 px-2 py-[2px]"
          >
            {flag}
          </span>
        ))}
        {tags.map((tag) => (
          <span
            key={`tag-${tag}`}
            className="inline-flex items-center text-[11px] font-medium rounded-full border border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/40 dark:bg-violet-500/10 dark:text-violet-200 px-2 py-[2px]"
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
};

export default ParcelSection;
