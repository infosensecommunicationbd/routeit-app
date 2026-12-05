import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslator } from '../../../../../services/i18n';
import { currency } from '../shared/format';
import { WalletIcon, ArrowRightIcon } from '../shared/icons';

/** Brand-gradient payout card. Already a dark surface, so it reads well in
 *  both modes without `dark:` variants. */
export const PendingPayoutCard: React.FC<{
  pending: number;
  paidLifetime: number;
  loading: boolean;
  currencyCode?: string | null;
}> = ({ pending, paidLifetime, loading, currencyCode }) => {
  const { t } = useTranslator();
  return (
  <section className="flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-gradient-to-br from-[#2548AB] to-[#1e3d8f] p-5 text-white shadow-sm">
    <div className="mb-3 flex items-center justify-between">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">{t('driver.home.balance')}</p>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 backdrop-blur">
        <WalletIcon className="h-4 w-4" />
      </div>
    </div>

    <p className="text-3xl font-bold tabular-nums">{loading ? '-' : currency(pending, currencyCode)}</p>
    <p className="mt-1 text-[11px] text-white/70">{t('driver.home.withdrawReady')}</p>

    <div className="mt-4 border-t border-white/10 pt-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">{t('driver.home.paidLifetime')}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums">{loading ? '-' : currency(paidLifetime, currencyCode)}</p>
    </div>

    <Link
      to="/driver/dashboard/earnings"
      className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 py-2 text-[12px] font-semibold backdrop-blur transition-colors hover:bg-white/20"
    >
      {t('driver.home.viewEarnings')}
      <ArrowRightIcon className="h-3 w-3" />
    </Link>
  </section>
  );
};

export default PendingPayoutCard;
