import { canDo, usePermissionsVersion } from '../layout/permissions';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  updateCustomer as apiUpdateCustomer,
  updateNotificationPreferences as apiUpdatePrefs,
  createCustomerNote as apiCreateNote,
  deleteCustomerNote as apiDeleteNote,
  fetchCustomerFeedback,
  submitDriverReviewForCustomer,
  updateCustomerRating as apiUpdateCustomerRating,
  resolveAvatarUrl,
  type NotificationPreferences,
  type ApiCustomerFeedback,
  type ApiCustomerOrderEntry,
  type ApiCustomerRating,
} from '../../../services/customers';
import { rateOrderCustomer, normalizeOrderNumber } from '../../../services/orders';
import { fullName } from './detailPage/helpers';
import { useCustomerDetail } from './detailPage/useCustomerDetail';
import type { Tab } from './detailPage/types';
import RateDriverModal from './detailPage/components/RateDriverModal';
import RateCustomerModal from './detailPage/components/RateCustomerModal';
import { LoadingState, ErrorState } from './detailPage/components/LoadStates';
import PageHeader from './detailPage/components/PageHeader';
import HeroCard from './detailPage/components/HeroCard';
import TabStrip from './detailPage/components/TabStrip';
import ProfileTab from './detailPage/components/ProfileTab';
import OrdersTab from './detailPage/components/OrdersTab';
import ActivityTab from './detailPage/components/ActivityTab';
import RatingsTab from './detailPage/components/RatingsTab';
import FeedbackTab from './detailPage/components/FeedbackTab';
import RewardsTab from './detailPage/components/RewardsTab';
import WalletTab from './detailPage/components/WalletTab';
import ConfirmDialog from '../../../components/common/ConfirmDialog';

/**
 * Full-page customer detail view. Replaces the old slide-over/popup modal
 * — same data, broader canvas, easier to scan. Mounted at
 * `/dashboard/customers/:id` so the route is shareable and back-button
 * friendly.
 *
 * Layout:
 *   • Page header with breadcrumb, name, badges, primary actions.
 *   • Hero stats row (5 cards: Active, Total, Spent, Rating, Member since).
 *   • Tab strip (Profile · Orders · Activity · Feedback) — Profile is a
 *     two-column composition of the existing modal sections, the other tabs
 *     load on demand from the API.
 *
 * The modal version is kept for backwards-compatibility with any callers
 * still using it (none after this commit on the merchant side).
 */
const CustomerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // Re-render on a permissions refresh; write controls follow the role.
  usePermissionsVersion();
  const customerId = Number(id);

  // `?tab=ratings` (etc.) deep-links straight to a tab — the Orders list's
  // customer ★ uses it so a merchant can see WHO rated the customer and how
  // without hunting for the tab.
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<Tab>(
    requestedTab === 'orders' || requestedTab === 'activity' || requestedTab === 'ratings' || requestedTab === 'feedback' || requestedTab === 'rewards' || requestedTab === 'wallet'
      ? requestedTab
      : 'profile',
  );

  const {
    customer,
    setCustomer,
    isLoading,
    loadError,
    reload,
    orders,
    isLoadingOrders,
    activity,
    isLoadingActivity,
    feedback,
    setFeedback,
    isLoadingFeedback,
    ratings,
    setRatings,
    ratingsSummary,
    setRatingsSummary,
    isLoadingRatings,
    reloadRatings,
    loyalty,
    isLoadingLoyalty,
    wallet,
    isLoadingWallet,
  } = useCustomerDetail(customerId, activeTab);

  /* ---------- inline state ---------- */
  const [noteInput, setNoteInput] = useState('');
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [feedbackLinkCopied, setFeedbackLinkCopied] = useState(false);
  const [statusToggleConfirm, setStatusToggleConfirm] = useState<'block' | 'unblock' | null>(null);
  const [isTogglingBlock, setIsTogglingBlock] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);
  /* ---------- merchant rates driver on behalf of the customer ---------- */
  const [rateOrder, setRateOrder] = useState<ApiCustomerOrderEntry | null>(null);
  const [isRating, setIsRating] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);

  const handleSubmitDriverRating = async (rating: number, comment: string) => {
    if (!rateOrder) return;
    setIsRating(true);
    setRateError(null);
    try {
      const { feedback: fresh } = await submitDriverReviewForCustomer(customerId, Number(rateOrder.id), { rating, comment: comment || undefined });
      // Refresh both the tab's list and the eager copy so the Feedback tab
      // reflects the new review whether or not it was already open.
      setFeedback(fresh);
      setEagerFeedback(fresh);
      setRateOrder(null);
      setActiveTab('feedback');
    } catch (err) {
      setRateError(err instanceof Error ? err.message : 'Could not save the rating. Please try again.');
    } finally {
      setIsRating(false);
    }
  };

  /* ---------- merchant rates the customer on behalf of the driver / edits any
     rating ---------- */
  const [rateCustomerOrder, setRateCustomerOrder] = useState<ApiCustomerOrderEntry | null>(null);
  const [editingRating, setEditingRating] = useState<ApiCustomerRating | null>(null);
  const [isSavingRating, setIsSavingRating] = useState(false);
  const [ratingModalError, setRatingModalError] = useState<string | null>(null);

  // For a rate-on-order, prefill from the existing driver-attributed rating for
  // that order (upsert doubles as edit).
  const existingRatingForOrder = rateCustomerOrder
    ? (ratings ?? []).find((r) => r.order_id === Number(rateCustomerOrder.id) && r.rater_type === 'driver') ?? null
    : null;

  const isRatingDialogOpen = !!rateCustomerOrder || !!editingRating;

  const closeRatingDialog = () => {
    setRateCustomerOrder(null);
    setEditingRating(null);
    setRatingModalError(null);
  };

  const handleSubmitCustomerRating = async (rating: number, comment: string, tags: string[]) => {
    setIsSavingRating(true);
    setRatingModalError(null);
    try {
      if (editingRating) {
        const res = await apiUpdateCustomerRating(editingRating.id, {
          rating,
          comment: comment || undefined,
          tags: tags.length > 0 ? tags : undefined,
        });
        setRatings(res.ratings);
        setRatingsSummary(res.summary);
      } else if (rateCustomerOrder) {
        await rateOrderCustomer(Number(rateCustomerOrder.id), {
          rating,
          comment: comment || undefined,
          tags: tags.length > 0 ? tags : undefined,
        });
        await reloadRatings();
        setActiveTab('ratings');
      }
      // Refresh the customer so the hero rating aggregate reflects the change.
      await reload();
      closeRatingDialog();
    } catch (err) {
      setRatingModalError(err instanceof Error ? err.message : 'Could not save the rating. Please try again.');
    } finally {
      setIsSavingRating(false);
    }
  };

  /* ---------- eager feedback fetch ----------
     The data hook only fetches feedback once the Feedback tab is opened, which
     left the hero "Avg rating" stat and the Feedback tab badge blank on the
     Profile tab. Fetch it eagerly on mount so those surfaces populate without
     the merchant having to click into the tab first. (A cleaner fix would fold
     this eager fetch into useCustomerDetail.) */
  const [eagerFeedback, setEagerFeedback] = useState<ApiCustomerFeedback[] | null>(null);
  useEffect(() => {
    if (!Number.isFinite(customerId)) return;
    let cancelled = false;
    setEagerFeedback(null);
    fetchCustomerFeedback(customerId)
      .then(({ feedback }) => { if (!cancelled) setEagerFeedback(feedback); })
      .catch(() => { if (!cancelled) setEagerFeedback([]); });
    return () => { cancelled = true; };
  }, [customerId]);

  /* ---------- handlers ---------- */
  const handleUpdatePref = async (key: keyof NotificationPreferences, value: boolean) => {
    if (!customer) return;
    // Optimistic update
    const prev = customer.notification_preferences;
    setCustomer({ ...customer, notification_preferences: { ...prev, [key]: value } });
    try {
      const { customer: updated } = await apiUpdatePrefs(customerId, { [key]: value });
      setCustomer(updated);
    } catch {
      setCustomer({ ...customer, notification_preferences: prev });
    }
  };

  const handleAddNote = async () => {
    if (!noteInput.trim()) return;
    setIsAddingNote(true);
    setNoteError(null);
    try {
      await apiCreateNote(customerId, noteInput.trim());
      setNoteInput('');
      await reload();
    } catch (err) {
      // Surface the failure inline and keep noteInput intact so the merchant
      // can retry without retyping.
      setNoteError(err instanceof Error ? err.message : 'Could not save the note. Please try again.');
    } finally {
      setIsAddingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    try {
      await apiDeleteNote(customerId, noteId);
      await reload();
    } catch {
      // Surface nothing — the note list is reloaded on next mount; swallow so
      // a transient failure doesn't bubble as an unhandled rejection.
    }
  };

  const handleToggleBlock = async () => {
    if (!customer) return;
    const next = customer.status === 'blocked' ? 'active' : 'blocked';
    setIsTogglingBlock(true);
    setBlockError(null);
    try {
      const { customer: updated } = await apiUpdateCustomer(customerId, { status: next });
      setCustomer(updated);
      setStatusToggleConfirm(null);
    } catch (err) {
      // Keep the confirm dialog open so the merchant can retry; surface the
      // failure inside it. The customer status is untouched because we only
      // commit it from the API response.
      setBlockError(err instanceof Error ? err.message : 'Could not update the customer. Please try again.');
    } finally {
      setIsTogglingBlock(false);
    }
  };

  // Real, working link to the customer-facing review flow: their delivered
  // orders, where each order's "Rate" action opens the driver/order review
  // (see CustomerOrdersView.handleRateOrder → /orders/:n?review=1). Built off
  // the live origin so it resolves — the old track.routeit.com/feedback link
  // was a dead placeholder that never loaded.
  const feedbackLink = `${window.location.origin}/customer/dashboard/orders?filter=delivered`;

  const handleCopyFeedbackLink = async () => {
    try {
      await navigator.clipboard?.writeText(feedbackLink);
      setFeedbackLinkCopied(true);
      setTimeout(() => setFeedbackLinkCopied(false), 2500);
    } catch {
      setFeedbackLinkCopied(false);
    }
  };

  const handlePlaceOrder = () => {
    if (!customer) return;
    navigate('/dashboard/orders/create-advanced', {
      state: {
        customerId: String(customer.id),
        customerName: fullName(customer),
        customerEmail: customer.email,
        customerPhone: customer.phone,
      },
    });
  };

  /* ---------- derived ---------- */
  // Prefer the tab's own feedback once loaded; fall back to the eager fetch so
  // the hero rating + Feedback badge populate on the Profile tab. Both come
  // from the same endpoint, so the value stays consistent across surfaces.
  const effectiveFeedback = feedback ?? eagerFeedback;
  const avgRating = useMemo(() => {
    if (!effectiveFeedback || effectiveFeedback.length === 0) return 0;
    return effectiveFeedback.reduce((s, f) => s + f.rating, 0) / effectiveFeedback.length;
  }, [effectiveFeedback]);

  /* ---------- render ---------- */
  if (isLoading) {
    return <LoadingState />;
  }

  if (loadError || !customer) {
    return <ErrorState loadError={loadError} onBack={() => navigate('/dashboard/customers')} />;
  }

  const displayName = fullName(customer);
  const avatarUrl = resolveAvatarUrl(customer.avatar_url) || undefined;

  return (
    <div className="dashboard-page min-h-screen">
      <PageHeader
        customer={customer}
        displayName={displayName}
        onPlaceOrder={handlePlaceOrder}
        onToggleBlockRequest={canDo('editCustomer') ? (kind) => { setStatusToggleConfirm(kind); setBlockError(null); } : undefined}
        onEdit={canDo('editCustomer') ? () => navigate(`/dashboard/customers/${customer.id}/edit`) : undefined}
        onBack={() => navigate('/dashboard/customers')}
      />

      <HeroCard
        customer={customer}
        displayName={displayName}
        avatarUrl={avatarUrl}
        avgRating={avgRating}
      />

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <TabStrip
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          totalOrders={customer.total_orders}
          ratingsCount={ratingsSummary?.total ?? ratings?.length ?? (customer.rating_count || undefined)}
          feedbackCount={feedback?.length ?? eagerFeedback?.length}
        />

        <div className="p-6">
          {activeTab === 'profile' && (
            <ProfileTab
              customer={customer}
              noteInput={noteInput}
              setNoteInput={setNoteInput}
              isAddingNote={isAddingNote}
              noteError={noteError}
              onAddNote={handleAddNote}
              onDeleteNote={handleDeleteNote}
              onUpdatePref={handleUpdatePref}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersTab
              orders={orders ?? []}
              isLoading={isLoadingOrders}
              customer={customer}
              onRateDriver={(order) => { setRateError(null); setRateOrder(order); }}
              onRateCustomer={(order) => { setRatingModalError(null); setEditingRating(null); setRateCustomerOrder(order); }}
            />
          )}

          {activeTab === 'activity' && (
            <ActivityTab
              activity={activity ?? []}
              isLoading={isLoadingActivity}
            />
          )}

          {activeTab === 'ratings' && (
            <RatingsTab
              ratings={ratings ?? []}
              summary={ratingsSummary}
              isLoading={isLoadingRatings}
              onEditRating={(rating) => { setRatingModalError(null); setRateCustomerOrder(null); setEditingRating(rating); }}
            />
          )}

          {activeTab === 'feedback' && (
            <FeedbackTab
              feedback={feedback ?? []}
              isLoading={isLoadingFeedback}
              avgRating={avgRating}
              feedbackLink={feedbackLink}
              feedbackLinkCopied={feedbackLinkCopied}
              onCopyFeedbackLink={handleCopyFeedbackLink}
            />
          )}

          {activeTab === 'rewards' && (
            <RewardsTab loyalty={loyalty} isLoading={isLoadingLoyalty} />
          )}

          {activeTab === 'wallet' && (
            <WalletTab wallet={wallet} isLoading={isLoadingWallet} />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!statusToggleConfirm}
        variant={statusToggleConfirm === 'block' ? 'danger' : 'primary'}
        title={statusToggleConfirm === 'block' ? `Block ${displayName}?` : `Unblock ${displayName}?`}
        message={
          statusToggleConfirm === 'block'
            ? 'Blocked customers can no longer place new orders.'
            : 'This customer will be able to place new orders again.'
        }
        confirmLabel={statusToggleConfirm === 'block' ? 'Block' : 'Unblock'}
        error={blockError}
        isBusy={isTogglingBlock}
        onConfirm={handleToggleBlock}
        onCancel={() => { setStatusToggleConfirm(null); setBlockError(null); }}
      />

      <RateDriverModal
        order={rateOrder}
        isBusy={isRating}
        error={rateError}
        onSubmit={handleSubmitDriverRating}
        onCancel={() => { setRateOrder(null); setRateError(null); }}
      />

      <RateCustomerModal
        open={isRatingDialogOpen}
        title={editingRating ? 'Edit rating' : 'Rate the customer'}
        subtitle={
          editingRating ? (
            <>Editing {editingRating.rater_name}'s rating{editingRating.order_number ? <> for order <span className="font-mono font-semibold text-gray-700 dark:text-slate-200">{normalizeOrderNumber(editingRating.order_number)}</span></> : null}</>
          ) : rateCustomerOrder ? (
            <>On behalf of the driver for order <span className="font-mono font-semibold text-gray-700 dark:text-slate-200">{normalizeOrderNumber(rateCustomerOrder.order_number)}</span>{rateCustomerOrder.driver_name ? <> · {rateCustomerOrder.driver_name}</> : null}</>
          ) : undefined
        }
        initialRating={editingRating?.rating ?? existingRatingForOrder?.rating ?? 5}
        initialComment={editingRating?.comment ?? existingRatingForOrder?.comment ?? ''}
        initialTags={editingRating?.tags ?? existingRatingForOrder?.tags ?? []}
        submitLabel={editingRating || existingRatingForOrder ? 'Save changes' : 'Submit rating'}
        isBusy={isSavingRating}
        error={ratingModalError}
        onSubmit={handleSubmitCustomerRating}
        onCancel={closeRatingDialog}
      />
    </div>
  );
};

export default CustomerDetailPage;
