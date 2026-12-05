import { useCallback, useEffect, useState } from 'react';
import {
  fetchCustomer as apiFetchCustomer,
  fetchCustomerOrders,
  fetchCustomerActivity,
  fetchCustomerFeedback,
  fetchCustomerRatings,
  fetchCustomerLoyalty,
  fetchCustomerWallet,
  type ApiCustomer,
  type ApiCustomerOrderEntry,
  type ApiCustomerActivityEvent,
  type ApiCustomerFeedback,
  type ApiCustomerLoyalty,
  type ApiCustomerRating,
  type ApiCustomerRatingsSummary,
} from '../../../../services/customers';
import type { WalletState } from '../../../../services/wallet';
import type { Tab } from './types';

/**
 * Encapsulates all data loading for the customer detail page: the
 * primary customer record plus the on-demand orders / activity /
 * feedback tab data. Returns state setters too so the parent can run
 * optimistic updates (e.g. notification preferences) directly on the
 * cached customer object.
 */
export function useCustomerDetail(customerId: number, activeTab: Tab) {
  const [customer, setCustomer] = useState<ApiCustomer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [orders, setOrders] = useState<ApiCustomerOrderEntry[] | null>(null);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [activity, setActivity] = useState<ApiCustomerActivityEvent[] | null>(null);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);
  const [feedback, setFeedback] = useState<ApiCustomerFeedback[] | null>(null);
  const [isLoadingFeedback, setIsLoadingFeedback] = useState(false);
  const [ratings, setRatings] = useState<ApiCustomerRating[] | null>(null);
  const [ratingsSummary, setRatingsSummary] = useState<ApiCustomerRatingsSummary | null>(null);
  const [isLoadingRatings, setIsLoadingRatings] = useState(false);
  const [loyalty, setLoyalty] = useState<ApiCustomerLoyalty | null>(null);
  const [isLoadingLoyalty, setIsLoadingLoyalty] = useState(false);
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [isLoadingWallet, setIsLoadingWallet] = useState(false);

  const reload = useCallback(async () => {
    if (!Number.isFinite(customerId)) return;
    try {
      const { customer } = await apiFetchCustomer(customerId);
      setCustomer(customer);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load customer');
    } finally {
      setIsLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    setIsLoading(true);
    reload();
  }, [reload]);

  useEffect(() => {
    setOrders(null);
    setActivity(null);
    setFeedback(null);
    setRatings(null);
    setRatingsSummary(null);
    setLoyalty(null);
    setWallet(null);
  }, [customerId]);

  useEffect(() => {
    if (activeTab !== 'orders' || !Number.isFinite(customerId) || orders) return;
    let cancelled = false;
    setIsLoadingOrders(true);
    fetchCustomerOrders(customerId)
      .then(({ orders }) => { if (!cancelled) setOrders(orders); })
      .catch(() => { if (!cancelled) setOrders([]); })
      .finally(() => { if (!cancelled) setIsLoadingOrders(false); });
    return () => { cancelled = true; };
  }, [activeTab, customerId, orders]);

  useEffect(() => {
    if (activeTab !== 'activity' || !Number.isFinite(customerId) || activity) return;
    let cancelled = false;
    setIsLoadingActivity(true);
    fetchCustomerActivity(customerId)
      .then(({ events }) => { if (!cancelled) setActivity(events); })
      .catch(() => { if (!cancelled) setActivity([]); })
      .finally(() => { if (!cancelled) setIsLoadingActivity(false); });
    return () => { cancelled = true; };
  }, [activeTab, customerId, activity]);

  // Force-refetch the ratings list + summary — used after the merchant rates a
  // customer for an order (the endpoint returns only the single rating) so the
  // Ratings tab and its badge reflect the new/edited score.
  const reloadRatings = useCallback(async () => {
    if (!Number.isFinite(customerId)) return;
    setIsLoadingRatings(true);
    try {
      const res = await fetchCustomerRatings(customerId);
      setRatings(res.ratings);
      setRatingsSummary(res.summary);
    } catch {
      /* leave the current list intact on a transient failure */
    } finally {
      setIsLoadingRatings(false);
    }
  }, [customerId]);

  useEffect(() => {
    if (activeTab !== 'ratings' || !Number.isFinite(customerId) || ratings) return;
    let cancelled = false;
    setIsLoadingRatings(true);
    fetchCustomerRatings(customerId)
      .then((res) => {
        if (cancelled) return;
        setRatings(res.ratings);
        setRatingsSummary(res.summary);
      })
      .catch(() => { if (!cancelled) { setRatings([]); setRatingsSummary(null); } })
      .finally(() => { if (!cancelled) setIsLoadingRatings(false); });
    return () => { cancelled = true; };
  }, [activeTab, customerId, ratings]);

  // Rewards tab — read-only loyalty summary + points ledger, lazily fetched
  // the first time the tab opens. On a failed fetch the state stays null and
  // the tab shows its empty placeholder; reopening the tab does not retry
  // within the same visit (matches the other tabs' load-once behaviour).
  useEffect(() => {
    if (activeTab !== 'rewards' || !Number.isFinite(customerId) || loyalty) return;
    let cancelled = false;
    setIsLoadingLoyalty(true);
    fetchCustomerLoyalty(customerId)
      .then((res) => { if (!cancelled) setLoyalty(res); })
      .catch(() => { /* leave null — tab renders its empty state */ })
      .finally(() => { if (!cancelled) setIsLoadingLoyalty(false); });
    return () => { cancelled = true; };
  }, [activeTab, customerId, loyalty]);

  // Wallet tab — read-only balance + recent transactions, lazily fetched.
  useEffect(() => {
    if (activeTab !== 'wallet' || !Number.isFinite(customerId) || wallet) return;
    let cancelled = false;
    setIsLoadingWallet(true);
    fetchCustomerWallet(customerId)
      .then((res) => { if (!cancelled) setWallet(res); })
      .catch(() => { /* leave null — tab renders its empty state */ })
      .finally(() => { if (!cancelled) setIsLoadingWallet(false); });
    return () => { cancelled = true; };
  }, [activeTab, customerId, wallet]);

  useEffect(() => {
    if (activeTab !== 'feedback' || !Number.isFinite(customerId) || feedback) return;
    let cancelled = false;
    setIsLoadingFeedback(true);
    fetchCustomerFeedback(customerId)
      .then(({ feedback }) => { if (!cancelled) setFeedback(feedback); })
      .catch(() => { if (!cancelled) setFeedback([]); })
      .finally(() => { if (!cancelled) setIsLoadingFeedback(false); });
    return () => { cancelled = true; };
  }, [activeTab, customerId, feedback]);

  return {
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
  };
}
