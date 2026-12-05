import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslator } from '../../../../../services/i18n';
import { GiftIcon, ArrowRightIcon } from '../shared/icons';
import { ReferEarnModal } from './ReferEarnModal';
import { formatUsd } from '../../../../../utils/money';
import type { DriverReferralInfo } from '../../../../../services/referrals';

interface ReferEarnCardProps {
  referralInfo?: DriverReferralInfo | null;
}

export const ReferEarnCard: React.FC<ReferEarnCardProps> = ({ referralInfo }) => {
  const { t } = useTranslator();
  const [open, setOpen] = useState(false);

  const invited        = referralInfo?.invited ?? 0;
  const rewardPerDriver = referralInfo?.reward_per_driver;

  return (
    <section className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-gray-100 bg-brand-gradient p-5 text-white shadow-sm">
      <div className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
      <div className="relative">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
          <GiftIcon className="h-5 w-5" />
        </div>
        <h3 className="text-base font-bold">{t('driver.home.referTitle')}</h3>
        <p className="mt-1 max-w-xs text-[12px] text-white/85">
          {rewardPerDriver != null
            ? t('driver.home.referReward', { amount: formatUsd(rewardPerDriver) })
            : t('driver.home.referNoReward')}
        </p>
        {invited > 0 && (
          <p className="mt-2 text-[11px] font-semibold text-white/70">{t(`driver.home.invited.${invited === 1 ? 'one' : 'other'}`, { count: invited })}</p>
        )}
      </div>

      <div className="relative mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-[12px] font-bold text-[#2548AB] transition-transform hover:scale-[1.02]"
        >
          {t('driver.home.referNow')} <ArrowRightIcon className="h-3 w-3" />
        </button>
        <Link
          to="/driver/dashboard/referrals"
          className="text-[11px] font-semibold text-white/70 hover:text-white transition-colors"
        >
          {t('driver.home.viewAllArrow')}
        </Link>
      </div>

      <ReferEarnModal
        open={open}
        onClose={() => setOpen(false)}
        code={referralInfo?.code}
        link={referralInfo?.link}
        invited={invited}
        rewardPerDriver={rewardPerDriver}
      />
    </section>
  );
};

export default ReferEarnCard;
