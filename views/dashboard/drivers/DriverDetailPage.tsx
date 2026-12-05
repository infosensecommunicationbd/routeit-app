import { canDo, usePermissionsVersion } from '../layout/permissions';
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  fetchDriver as apiFetchDriver,
  fetchDriverActivity,
  fetchDriverEarnings,
  fetchDriverDeliveries,
  fetchDriverReviews,
  suspendDriver as apiSuspendDriver,
  reinstateDriver as apiReinstateDriver,
  resolveDriverAvatarUrl,
  coerceDocumentStatuses,
  type ApiDriver,
  type ApiDriverActivityEvent,
  type ApiDriverEarningsBreakdown,
  type ApiDriverDelivery,
  type DriverReviewsResponse,
} from '../../../services/drivers';
import { fullName } from './detail/formatters';
import PageHeader from './detail/PageHeader';
import HeroCard from './detail/HeroCard';
import FlagBanner from './detail/FlagBanner';
import StatusToggleConfirmDialog from './detail/StatusToggleConfirmDialog';
import DriverThreadsPanel from '../../tenant/chat/DriverThreadsPanel';
import ProfileTab from './detail/tabs/ProfileTab';
import VerificationTab from './detail/tabs/VerificationTab';
import DeliveriesTab from './detail/tabs/DeliveriesTab';
import EarningsTab from './detail/tabs/EarningsTab';
import ActivityTab from './detail/tabs/ActivityTab';
import ReviewsTab from './detail/tabs/ReviewsTab';

type Tab = 'profile' | 'verification' | 'deliveries' | 'earnings' | 'reviews' | 'activity';

/** Shown when a tab's data fetch fails or times out — a distinct, retryable
 *  fault state so a failed load never masquerades as a benign "nothing here yet"
 *  empty state. Retry clears the tab's error so the fetch effect refires. */
const TabLoadError: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <div className="text-center py-12">
    <svg className="w-10 h-10 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4a2 2 0 00-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
    </svg>
    <p className="text-[12px] text-gray-500 font-medium">{message}</p>
    <button
      onClick={onRetry}
      className="mt-3 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] transition-colors"
    >
      Retry
    </button>
  </div>
);

const DriverDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // Re-render on a permissions refresh; write controls follow the role.
  usePermissionsVersion();
  const driverId = Number(id);
  const [searchParams] = useSearchParams();
  const focusDocuments = searchParams.get('section') === 'documents';
  // `?tab=verification` is how the edit page hands off to the review flow.
  const openOnVerification = focusDocuments || searchParams.get('tab') === 'verification';

  const [driver, setDriver] = useState<ApiDriver | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // The documents deep link (`?section=documents`) lands on the Verification
  // tab, where the documents panel now lives.
  const [activeTab, setActiveTab] = useState<Tab>(openOnVerification ? 'verification' : 'profile');

  const [deliveries, setDeliveries] = useState<ApiDriverDelivery[] | null>(null);
  const [isLoadingDeliveries, setIsLoadingDeliveries] = useState(false);
  const [deliveriesError, setDeliveriesError] = useState<string | null>(null);
  const [earnings, setEarnings] = useState<ApiDriverEarningsBreakdown | null>(null);
  const [isLoadingEarnings, setIsLoadingEarnings] = useState(false);
  const [activity, setActivity] = useState<ApiDriverActivityEvent[] | null>(null);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<DriverReviewsResponse | null>(null);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [reviewsError, setReviewsError] = useState<string | null>(null);

  const [statusToggleConfirm, setStatusToggleConfirm] = useState<'block' | 'unblock' | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [statusToggleError, setStatusToggleError] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const reload = useCallback(async () => {
    if (!Number.isFinite(driverId)) {
      setLoadError('Invalid driver ID');
      setIsLoading(false);
      return;
    }
    try {
      const { driver } = await apiFetchDriver(driverId);
      setDriver({ ...driver, documents: coerceDocumentStatuses(driver.documents) });
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load driver');
    } finally {
      setIsLoading(false);
    }
  }, [driverId]);

  useEffect(() => {
    setIsLoading(true);
    reload();
  }, [reload]);

  useEffect(() => {
    setDeliveries(null);
    setEarnings(null);
    setActivity(null);
    setReviews(null);
    setDeliveriesError(null);
    setActivityError(null);
    setReviewsError(null);
  }, [driverId]);

  useEffect(() => {
    if (activeTab !== 'deliveries' || !Number.isFinite(driverId) || deliveries || deliveriesError) return;
    let cancelled = false;
    setIsLoadingDeliveries(true);
    // A stalled/failed fetch surfaces a retryable error instead of a misleading
    // "no deliveries yet" empty state (which reads as a benign fact, not a fault).
    const timeout = setTimeout(() => {
      if (!cancelled) { setDeliveriesError("Couldn't load deliveries."); setIsLoadingDeliveries(false); }
    }, 15000);
    fetchDriverDeliveries(driverId)
      .then(({ deliveries }) => { if (!cancelled) setDeliveries(deliveries); })
      .catch(() => { if (!cancelled) setDeliveriesError("Couldn't load deliveries."); })
      .finally(() => { clearTimeout(timeout); if (!cancelled) setIsLoadingDeliveries(false); });
    return () => { cancelled = true; clearTimeout(timeout); };
  }, [activeTab, driverId, deliveries, deliveriesError]);

  useEffect(() => {
    if (activeTab !== 'earnings' || !Number.isFinite(driverId) || earnings) return;
    let cancelled = false;
    setIsLoadingEarnings(true);
    fetchDriverEarnings(driverId)
      .then(({ earnings }) => { if (!cancelled) setEarnings(earnings); })
      .catch(() => { if (!cancelled) setEarnings(null); })
      .finally(() => { if (!cancelled) setIsLoadingEarnings(false); });
    return () => { cancelled = true; };
  }, [activeTab, driverId, earnings]);

  useEffect(() => {
    if (activeTab !== 'reviews' || !Number.isFinite(driverId) || reviews || reviewsError) return;
    let cancelled = false;
    setIsLoadingReviews(true);
    // A stalled/failed fetch surfaces a retryable error rather than a fabricated
    // empty summary that reads as "no reviews yet."
    const timeout = setTimeout(() => {
      if (!cancelled) { setReviewsError("Couldn't load reviews."); setIsLoadingReviews(false); }
    }, 15000);
    fetchDriverReviews(driverId)
      .then((res) => { if (!cancelled) setReviews(res); })
      .catch(() => { if (!cancelled) setReviewsError("Couldn't load reviews."); })
      .finally(() => { clearTimeout(timeout); if (!cancelled) setIsLoadingReviews(false); });
    return () => { cancelled = true; clearTimeout(timeout); };
  }, [activeTab, driverId, reviews, reviewsError]);

  useEffect(() => {
    if (activeTab !== 'activity' || !Number.isFinite(driverId) || activity || activityError) return;
    let cancelled = false;
    setIsLoadingActivity(true);
    // A stalled/failed fetch surfaces a retryable error instead of a misleading
    // "no activity yet" empty state.
    const timeout = setTimeout(() => {
      if (!cancelled) { setActivityError("Couldn't load activity."); setIsLoadingActivity(false); }
    }, 15000);
    fetchDriverActivity(driverId)
      .then(({ events }) => { if (!cancelled) setActivity(events); })
      .catch(() => { if (!cancelled) setActivityError("Couldn't load activity."); })
      .finally(() => { clearTimeout(timeout); if (!cancelled) setIsLoadingActivity(false); });
    return () => { cancelled = true; clearTimeout(timeout); };
  }, [activeTab, driverId, activity, activityError]);

  const handleToggleStatus = async () => {
    if (!driver || !statusToggleConfirm) return;
    const blocking = statusToggleConfirm === 'block';
    setIsTogglingStatus(true);
    setStatusToggleError(null);
    try {
      if (blocking) {
        const { suspended_at } = await apiSuspendDriver(driverId);
        // Blocking (suspension) also forces the driver hard-offline server-side.
        setDriver({ ...driver, is_suspended: true, suspended_at, status: 'offline' });
      } else {
        await apiReinstateDriver(driverId);
        setDriver({ ...driver, is_suspended: false, suspended_at: null });
      }
      setStatusToggleConfirm(null);
    } catch (err) {
      // Keep the dialog open and show the failure in its error banner instead of
      // swallowing it — otherwise the toggle silently no-ops.
      setStatusToggleError(err instanceof Error ? err.message : "Couldn't update the driver. Please try again.");
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const handleAssignOrder = () => {
    if (!driver) return;
    navigate('/dashboard/orders', { state: { assignDriverId: String(driver.id), assignDriverName: fullName(driver) } });
  };

  if (isLoading) {
    return (
      <div className="dashboard-page min-h-screen flex items-center justify-center">
        <div className="text-center">
          <svg className="w-8 h-8 animate-spin text-[#2548AB] mx-auto" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
          <p className="text-[12px] text-gray-500 mt-3">Loading driver…</p>
        </div>
      </div>
    );
  }

  if (loadError || !driver) {
    return (
      <div className="dashboard-page min-h-screen p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 max-w-xl">
          <h2 className="text-[14px] font-semibold text-red-800">Driver not found</h2>
          <p className="text-[12px] text-red-700 mt-1">{loadError || 'No driver with that ID'}</p>
          <button
            onClick={() => navigate('/dashboard/drivers')}
            className="mt-4 px-4 py-2 text-[12px] font-medium text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f]"
          >
            Back to drivers
          </button>
        </div>
      </div>
    );
  }

  const displayName = fullName(driver);
  const avatarUrl = resolveDriverAvatarUrl(driver.avatar_url) || undefined;
  const isBlocked = !!driver.is_suspended;

  return (
    <div className="dashboard-page min-h-screen">
      <PageHeader
        displayName={displayName}
        isBlocked={isBlocked}
        isTempPassword={!!driver.must_change_password}
        onBack={() => navigate('/dashboard/drivers')}
        onAssignOrder={canDo('dispatchOrder') ? handleAssignOrder : undefined}
        onMessage={() => setIsChatOpen(true)}
        onToggleStatus={canDo('reviewDriver') ? () => { setStatusToggleError(null); setStatusToggleConfirm(isBlocked ? 'unblock' : 'block'); } : undefined}
        onEdit={canDo('editDriver') ? () => navigate(`/dashboard/drivers/${driver.id}/edit`) : undefined}
      />

      <HeroCard driver={driver} avatarUrl={avatarUrl} />

      {/* Flagged-account notice — same state the driver's own portal banners,
          so the merchant isn't blind to a flag the driver can see. */}
      {driver.is_flagged && <FlagBanner reason={driver.flag_reason} flaggedAt={driver.flagged_at} />}

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="border-b border-gray-100 px-5 flex items-center">
          {([
            { key: 'profile' as const, label: 'Profile' },
            // The amber dot flags the merchant's own outstanding work: an
            // unverified account or a vehicle waiting on review.
            { key: 'verification' as const, label: 'Verification', dot: !driver.is_verified || driver.vehicle_status === 'pending' },
            // No count on Deliveries/Activity: those tabs fetch a bounded slice,
            // so a badge would understate the true total and mislead. Reviews
            // keeps its badge — it comes from a real server-side summary total.
            { key: 'deliveries' as const, label: 'Deliveries' },
            { key: 'earnings' as const, label: 'Earnings' },
            { key: 'reviews' as const, label: 'Reviews', count: reviews?.summary.total },
            { key: 'activity' as const, label: 'Activity' },
          ] as Array<{ key: Tab; label: string; count?: number; dot?: boolean }>).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-3 text-[12px] font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === tab.key
                  ? 'border-[#2548AB] text-[#2548AB]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
              {tab.dot && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-label="Needs attention" />
              )}
              {tab.count != null && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  activeTab === tab.key ? 'bg-[#2548AB]/10 text-[#2548AB]' : 'bg-gray-100 text-gray-500'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="p-6">
          {activeTab === 'profile' && (
            <ProfileTab
              driver={driver}
              driverId={driverId}
              // Same normalization the initial load applies — a raw API driver
              // would leave `documents` in the un-coerced shape the rest of
              // this page doesn't expect.
              onDriverReplaced={(updated) =>
                setDriver({ ...updated, documents: coerceDocumentStatuses(updated.documents) })
              }
            />
          )}
          {activeTab === 'verification' && (
            <VerificationTab
              driver={driver}
              driverId={driverId}
              focusDocuments={focusDocuments}
              // Patch the local copy so the approval card reflects the
              // decision instantly, then refetch: approving the vehicle can
              // cascade server-side (vehicle photos stamp verified, and the
              // account may auto-verify when documents are done too), and
              // only a fresh driver payload shows that.
              onDriverChanged={(vehicle_status, vehicle_review_notes) => {
                setDriver((prev) => (prev ? { ...prev, vehicle_status, vehicle_review_notes } : prev));
                void reload();
              }}
              onDriverReplaced={(updated) =>
                setDriver({ ...updated, documents: coerceDocumentStatuses(updated.documents) })
              }
            />
          )}
          {activeTab === 'deliveries' && (
            deliveriesError
              ? <TabLoadError message={deliveriesError} onRetry={() => setDeliveriesError(null)} />
              : <DeliveriesTab deliveries={deliveries ?? []} isLoading={isLoadingDeliveries} driverName={driver.first_name || driver.name} />
          )}
          {activeTab === 'earnings' && <EarningsTab earnings={earnings} isLoading={isLoadingEarnings} driver={driver} driverId={driverId} />}
          {activeTab === 'reviews' && (
            reviewsError
              ? <TabLoadError message={reviewsError} onRetry={() => setReviewsError(null)} />
              : <ReviewsTab data={reviews} isLoading={isLoadingReviews} driverName={driver.first_name || driver.name} />
          )}
          {activeTab === 'activity' && (
            activityError
              ? <TabLoadError message={activityError} onRetry={() => setActivityError(null)} />
              : (
                <ActivityTab
                  activity={activity ?? []}
                  isLoading={isLoadingActivity}
                  driverId={driverId}
                  // Nulling the cache re-arms the tab's fetch effect, so the
                  // timeline reloads already filtered by the new cutoff.
                  onCleared={() => setActivity(null)}
                />
              )
          )}
        </div>
      </div>

      {statusToggleConfirm && (
        <StatusToggleConfirmDialog
          mode={statusToggleConfirm}
          displayName={displayName}
          isSubmitting={isTogglingStatus}
          error={statusToggleError}
          onCancel={() => { setStatusToggleConfirm(null); setStatusToggleError(null); }}
          onConfirm={handleToggleStatus}
        />
      )}

      {/* Every merchant ↔ driver chat is order-scoped — the button opens the
          list of this driver's per-order dispatch threads. */}
      {isChatOpen && (
        <DriverThreadsPanel
          driverId={driverId}
          driverName={displayName}
          avatarUrl={avatarUrl}
          onClose={() => setIsChatOpen(false)}
        />
      )}
    </div>
  );
};

export default DriverDetailPage;
