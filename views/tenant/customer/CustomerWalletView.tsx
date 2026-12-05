import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAuthSession } from '../../../services/auth';
import {
  addPaymentMethod,
  deletePaymentMethod,
  fetchPaymentMethods,
  fetchWallet,
  redeemPromoCode,
  setDefaultPaymentMethod,
  WALLET_CHANGED_EVENT,
  type SavedPaymentMethod,
  type WalletState,
  type WalletTransactionType,
} from '../../../services/wallet';
import WalletTopUpModal from './dialogs/WalletTopUpModal';
import AddPaymentMethodModal from './dialogs/AddPaymentMethodModal';
import RedeemPromoModal from './dialogs/RedeemPromoModal';
import EmptyState from '../../../components/common/EmptyState';
import InlineLoader from '../../../components/common/InlineLoader';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { formatMoney } from '../../../utils/money';
import type { TabKey } from './wallet/types';
import WalletHero from './wallet/components/WalletHero';
import WalletStatsRow from './wallet/components/WalletStatsRow';
import WalletTabsBar from './wallet/components/WalletTabsBar';
import ActivityTab from './wallet/components/ActivityTab';
import PaymentMethodsTab from './wallet/components/PaymentMethodsTab';
import PromotionsTab from './wallet/components/PromotionsTab';
import SettingsTab from './wallet/components/SettingsTab';
import WalletToast from './wallet/components/WalletToast';

/* ---------- Component ---------- */

const CustomerWalletView: React.FC = () => {
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<SavedPaymentMethod[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>('activity');
  const [activityFilter, setActivityFilter] = useState<'all' | WalletTransactionType>('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [showTopUp, setShowTopUp] = useState(false);
  const [showAddMethod, setShowAddMethod] = useState(false);
  const [showRedeem, setShowRedeem] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [walletReloadKey, setWalletReloadKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  // Card pending removal — the "Remove" button in PaymentMethodsTab parks the
  // target here and the delete only fires once the customer confirms in the
  // shared ConfirmDialog, so a stray click can't drop a saved card.
  const [pendingRemoval, setPendingRemoval] = useState<{ id: number | string; method: SavedPaymentMethod | null } | null>(null);

  // Track the auto-dismiss timer so a second toast can't be cut short by the
  // first one's pending timeout, and so a late fire can't setState after the
  // view unmounts.
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearToastTimer = () => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  };

  const showToast = (message: string) => {
    clearToastTimer();
    setToast(message);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 3500);
  };

  const dismissToast = () => {
    clearToastTimer();
    setToast(null);
  };

  // Clear any pending auto-dismiss timer on unmount.
  useEffect(() => clearToastTimer, []);

  const bumpReload = useCallback(() => setWalletReloadKey((n) => n + 1), []);

  // An order paid from the wallet (or a cancelled one handing the money back)
  // changes the balance away from this page: read it again.
  useEffect(() => {
    window.addEventListener(WALLET_CHANGED_EVENT, bumpReload);
    return () => window.removeEventListener(WALLET_CHANGED_EVENT, bumpReload);
  }, [bumpReload]);

  // Card holder line — same session source the dashboard home greeting uses.
  const holderName = useMemo(() => getAuthSession()?.user?.name ?? undefined, []);

  useEffect(() => {
    let cancelled = false;
    setIsInitialLoading(true);
    setLoadError(null);
    Promise.all([fetchWallet(), fetchPaymentMethods()])
      .then(([w, methods]) => {
        if (cancelled) return;
        setWallet(w);
        setPaymentMethods(methods);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load wallet');
      })
      .finally(() => {
        if (!cancelled) setIsInitialLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [walletReloadKey]);

  /* ----- Derived stats ----- */
  // This-month spend + top-up totals come from the wallet payload
  // (spent_this_month_cents / topped_up_this_month_cents), summed server-side
  // over ALL ledger rows in the tenant-tz month — the recent-transactions tail
  // here is truncated (last ~20 rows) and browser-tz, so it can't compute those
  // correctly. Only the in-flight "pending" tally is derived from loaded rows.
  const stats = useMemo(() => {
    let pendingInFlight = 0;
    let pendingInFlightCount = 0;

    const transactions = wallet?.transactions ?? [];
    transactions.forEach((tx) => {
      if (tx.status === 'pending') {
        pendingInFlight += Math.abs(tx.amount);
        pendingInFlightCount += 1;
      }
    });

    return { pendingInFlight, pendingInFlightCount };
  }, [wallet]);

  /* ----- Filtered activity ----- */
  const filteredTransactions = useMemo(() => {
    const transactions = wallet?.transactions ?? [];
    const q = activitySearch.trim().toLowerCase();
    return transactions
      .filter((tx) => activityFilter === 'all' || tx.type === activityFilter)
      .filter((tx) => {
        if (!q) return true;
        return (
          tx.description.toLowerCase().includes(q) ||
          (tx.orderNumber?.toLowerCase().includes(q) ?? false) ||
          (tx.method?.toLowerCase().includes(q) ?? false)
        );
      });
  }, [wallet, activityFilter, activitySearch]);

  /* ----- Mutators ----- */
  // The top-up modal owns the Stripe charge flow now; it hands back the
  // already-credited wallet on success so there's nothing to POST here.
  const handleTopUpSuccess = (updated: WalletState) => {
    setWallet(updated);
    bumpReload();
    showToast('Top-up successful');
  };

  const handleAddMethod = async (method: Parameters<typeof addPaymentMethod>[0]) => {
    setSubmitting(true);
    try {
      await addPaymentMethod(method);
      const methods = await fetchPaymentMethods();
      setPaymentMethods(methods);
      showToast('Payment method added');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not add payment method';
      showToast(message);
      throw e;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetDefault = async (id: number | string) => {
    try {
      await setDefaultPaymentMethod(id);
      const methods = await fetchPaymentMethods();
      setPaymentMethods(methods);
      showToast('Default payment method updated');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not update default';
      showToast(message);
    }
  };

  // Entry point for the tab's "Remove" button — opens the confirm dialog with
  // the card's brand/last4 so the customer sees exactly what they're removing.
  // The actual delete lives in handleRemoveMethod, invoked on confirm.
  const requestRemoveMethod = (id: number | string) => {
    setPendingRemoval({
      id,
      method: paymentMethods.find((m) => String(m.id) === String(id)) ?? null,
    });
  };

  const handleRemoveMethod = async (id: number | string) => {
    try {
      await deletePaymentMethod(id);
      const methods = await fetchPaymentMethods();
      setPaymentMethods(methods);
      showToast('Payment method removed');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not remove method';
      showToast(message);
    }
  };

  const handleRedeem = async (code: string): Promise<{ success: boolean; message: string }> => {
    setSubmitting(true);
    try {
      const result = await redeemPromoCode(code);
      setWallet(result.wallet);
      bumpReload();
      // Only fixed, no-minimum promos credit the wallet — the backend now 422s
      // percentage and minimum-order codes, so a successful redemption here has
      // real cash value. Show the credited amount when present, otherwise a
      // neutral confirmation (never claim a 0 credit / next-order discount).
      const creditedCents = result.credited_cents || 0;
      const msg = creditedCents > 0
        ? `Promo redeemed: ${formatMoney(creditedCents / 100, result.wallet.currency)} credited`
        : 'Promo redeemed';
      showToast(msg);
      return { success: true, message: msg };
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Invalid or expired code';
      return { success: false, message };
    } finally {
      setSubmitting(false);
    }
  };

  const currency = wallet?.currency ?? 'USD';

  /* ---------- Loading + error gates ---------- */

  if (isInitialLoading && !wallet) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-12 shadow-sm">
        <InlineLoader message="Loading wallet…" />
      </div>
    );
  }

  if (loadError && !wallet) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-12 shadow-sm">
        <EmptyState
          message="Couldn't load your wallet"
          hint={loadError}
        />
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={bumpReload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  // Past this point wallet must exist (loader/error gates above handle the
  // null-state). The non-null assertion keeps the rest of the JSX terse.
  const w = wallet as WalletState;

  return (
    <div className="space-y-4">
      {/* Hero — wallet card paired with a metric stack. Card carries the
          balance + primary actions; the stack holds this-month metrics. */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <WalletHero
            wallet={w}
            currency={currency}
            holderName={holderName}
            onTopUp={() => setShowTopUp(true)}
            onRedeem={() => setShowRedeem(true)}
          />
        </div>
        <div className="lg:col-span-2">
          <WalletStatsRow wallet={w} currency={currency} stats={stats} />
        </div>
      </div>

      {/* Tabs */}
      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
        <WalletTabsBar activeTab={activeTab} onChange={setActiveTab} />

        {activeTab === 'activity' && (
          <ActivityTab
            transactions={filteredTransactions}
            currency={currency}
            activityFilter={activityFilter}
            setActivityFilter={setActivityFilter}
            activitySearch={activitySearch}
            setActivitySearch={setActivitySearch}
            isLoading={isInitialLoading}
          />
        )}
        {activeTab === 'methods' && (
          <PaymentMethodsTab
            paymentMethods={paymentMethods}
            onAdd={() => setShowAddMethod(true)}
            onSetDefault={handleSetDefault}
            onRemove={requestRemoveMethod}
          />
        )}
        {activeTab === 'promotions' && (
          <PromotionsTab onRedeem={() => setShowRedeem(true)} />
        )}
        {activeTab === 'settings' && (
          <SettingsTab
            paymentMethods={paymentMethods}
            onAdd={() => setShowAddMethod(true)}
            onSetDefault={handleSetDefault}
          />
        )}
      </div>

      {/* Modals */}
      <WalletTopUpModal
        show={showTopUp}
        currency={currency}
        onClose={() => setShowTopUp(false)}
        onSuccess={handleTopUpSuccess}
      />
      <AddPaymentMethodModal
        show={showAddMethod}
        onClose={() => setShowAddMethod(false)}
        onAdd={handleAddMethod}
        isSubmitting={submitting}
      />
      <RedeemPromoModal
        show={showRedeem}
        onClose={() => setShowRedeem(false)}
        onRedeem={handleRedeem}
        isSubmitting={submitting}
      />

      {/* Remove-card confirmation */}
      <ConfirmDialog
        open={pendingRemoval !== null}
        title="Remove this card?"
        message={pendingRemoval?.method
          ? `"${pendingRemoval.method.brand} •• ${pendingRemoval.method.last4}" is removed from your wallet and can't be used to pay for orders anymore.`
          : "This card is removed from your wallet and can't be used to pay for orders anymore."}
        confirmLabel="Remove card"
        variant="danger"
        onConfirm={() => {
          if (pendingRemoval) void handleRemoveMethod(pendingRemoval.id);
          setPendingRemoval(null);
        }}
        onCancel={() => setPendingRemoval(null)}
      />

      {/* Toast */}
      {toast && <WalletToast message={toast} onDismiss={dismissToast} />}
    </div>
  );
};

export default CustomerWalletView;
