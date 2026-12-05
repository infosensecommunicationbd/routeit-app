import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchOrders } from '../../../../services/orders';
import { fetchDrivers, isAssignableDriver } from '../../../../services/drivers';
import { canDo } from '../../layout/permissions';
import { useWindowFocusRefresh } from '../../../../utils/useWindowFocusRefresh';
import type { DummyOrder } from '../types';
import type { AvailableDriver } from '../types';
import { apiDriverToAvailable } from '../apiDriverToAvailable';
import { apiOrderToDummy } from '../apiOrderToDummy';

/**
 * Loads orders + drivers from the backend, manages the polling loop,
 * the focus / visibilitychange driver refresh, and the local-edit
 * overrides ref used to keep merchant-only field edits sticky across
 * polls. Returns state + setters so the main component can apply
 * optimistic mutations from its action handlers.
 */
export function useOrdersData(trashView: 'active' | 'only', locationId?: number | null) {
  const [allOrders, setAllOrders] = useState<DummyOrder[]>([]);
  // Draft orders are fetched separately (the list endpoint excludes drafts by
  // default; `?status=draft` returns ONLY drafts). Kept in their own list so
  // the "Active orders" and "Draft" tab badges stay independently correct and
  // switching to the Draft tab is instant (no refetch).
  const [draftOrders, setDraftOrders] = useState<DummyOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [availableDrivers, setAvailableDrivers] = useState<AvailableDriver[]>([]);
  const [driversError, setDriversError] = useState<string | null>(null);
  const [driversLoading, setDriversLoading] = useState(false);
  const [trashedOrderCount, setTrashedOrderCount] = useState<number>(0);

  /**
   * Local-only field overrides applied to API order rows.
   *
   * The merchant edit modal (priority / notes / delivery type / customer
   * details) is currently a client-side update — there's no backend
   * endpoint that accepts these fields. The 20s polling loop calls
   * `setAllOrders(orders.map(apiOrderToDummy))` and would otherwise
   * silently revert the merchant's changes to whatever the server still
   * has on file. Stash the edited fields here keyed by order id and
   * re-apply them after every poll so the UI sticks until the backend
   * grows a real PATCH route.
   */
  const localOrderEditsRef = useRef<Map<string, Partial<DummyOrder>>>(new Map());
  // #45 (Option A): load bookkeeping — see loadOrders.
  const loadInFlightRef = useRef(false);
  const hasLoadedRef = useRef(false);
  const silentTickRef = useRef(0);
  const applyLocalEdits = useCallback((rows: DummyOrder[]): DummyOrder[] => {
    const overrides = localOrderEditsRef.current;
    if (overrides.size === 0) return rows;
    return rows.map((row) => {
      const patch = overrides.get(row.id);
      return patch ? { ...row, ...patch, customer: { ...row.customer, ...(patch.customer || {}) } } : row;
    });
  }, []);

  // Load real orders from the backend. The merchant dashboard shares the same
  // tenant database as the Labels + Deliveries pages — using the API here keeps
  // all three views consistent and lets newly-created orders flow through to
  // the auto-synced Labels list.
  const loadOrders = useCallback(async (opts?: { silent?: boolean }): Promise<void> => {
    // Round 3, #45 — Option A mitigation for "loading orders takes a long
    // time if the order backlog is long". Three behaviour changes, all in
    // this loader; the full server-side paging rework stays the long-term
    // fix. Nothing about what the page can DO with the data changes.
    //
    // A3 — never stack loads: a poll/focus tick that lands while a load
    // is still accumulating is skipped instead of running a second full
    // accumulation in parallel (previously the two compounded).
    if (opts?.silent && loadInFlightRef.current) return;
    loadInFlightRef.current = true;
    if (!opts?.silent) setOrdersLoading(true);
    setOrdersError(null);
    try {
      // The backend now applies the trash scope server-side (`?trash=only`
      // for the Trash route, default for the active list). Fetching the
      // count separately keeps the kebab badge accurate even when the
      // current view is "active".
      const trashParam: 'only' | 'active' = trashView === 'only' ? 'only' : 'active';
      const listParams = { per_page: 100, sort_by: 'created_at', sort_dir: 'desc', trash: trashParam, location_id: locationId };
      const trashProbe = (): Promise<{ pagination: { total: number } }> => trashView === 'only'
        ? Promise.resolve({ pagination: { total: -1 } })
        : fetchOrders({ per_page: 1, trash: 'only', location_id: locationId })
            .catch(() => ({ pagination: { total: 0 } }));
      const draftsFetch = () => fetchOrders({ status: 'draft', per_page: 100, sort_by: 'created_at', sort_dir: 'desc' });

      // A2 — silent refreshes (the 20s poll, window focus) fetch page 1
      // only and merge it into the accumulated set by id, instead of
      // re-downloading the tenant's entire history every 20 seconds.
      // New orders prepend; orders inside the newest 100 update in
      // place; older rows keep their last-known state until the next
      // full load (mount, trash/location switch, manual reload).
      // Documented trade-off: status churn is overwhelmingly on recent
      // orders, and every mutation made from this page already updates
      // local state optimistically.
      if (opts?.silent && hasLoadedRef.current) {
        silentTickRef.current += 1;
        const [firstPage, trashCountResp] = await Promise.all([
          fetchOrders({ ...listParams, page: 1 }),
          trashProbe(),
        ]);
        const fresh = applyLocalEdits(firstPage.orders.map(apiOrderToDummy));
        setAllOrders((prev) => {
          if (prev.length === 0) return fresh;
          const freshIds = new Set(fresh.map((o) => o.id));
          return [...fresh, ...prev.filter((o) => !freshIds.has(o.id))];
        });
        if (trashCountResp.pagination.total >= 0) {
          setTrashedOrderCount(trashCountResp.pagination.total);
        }
        // A4 — drafts ride every 3rd silent tick instead of every tick;
        // the tab badge shows the last-known count in between. A failed
        // tick keeps the previous drafts rather than wiping the tab.
        if (silentTickRef.current % 3 === 0) {
          try {
            const draftsResp = await draftsFetch();
            setDraftOrders(applyLocalEdits(draftsResp.orders.map(apiOrderToDummy)));
          } catch {
            // keep last-known drafts
          }
        }
        return;
      }

      const firstPagePromise = fetchOrders({ ...listParams, page: 1 });
      // A1 — progressive first paint: page 1 renders and the spinner
      // clears as soon as it lands; the remaining pages replace the set
      // when the accumulation below completes. Previously NOTHING
      // rendered until every page had arrived — at a few hundred orders
      // that is 8+ requests behind one stuck spinner (the screenshot in
      // the round-3 report).
      if (!opts?.silent) {
        firstPagePromise
          .then((firstPage) => {
            setAllOrders(applyLocalEdits(firstPage.orders.map(apiOrderToDummy)));
            setOrdersLoading(false);
          })
          .catch(() => { /* the awaited path below surfaces the error */ });
      }
      const [firstPage, trashCountResp, draftsResp] = await Promise.all([
        firstPagePromise,
        trashProbe(),
        // Drafts are always fetched (their own tab + badge) — never trashed, so
        // no trash param. Deliberately NOT branch-scoped (`location_id` omitted):
        // a draft is pre-fulfillment and may have no resolved branch yet, so a
        // merchant must see every draft regardless of which branch view they're
        // parked on — otherwise a draft that resolved to another branch silently
        // vanishes from the Draft tab. A failed draft fetch must not break the
        // active list.
        draftsFetch().catch(() => ({ orders: [], pagination: { total: 0 } })),
      ]);
      // The list endpoint caps each response at `per_page` rows. Older orders
      // live on later pages — without them the header counts, card search and
      // the advanced filters would only ever see the newest 100 rows. Pull the
      // remaining pages and concatenate so the whole tenant history is in
      // memory for the client-side slices. `last_page === 1` (the common case)
      // adds zero extra requests.
      let orders = firstPage.orders;
      const lastPage = firstPage.pagination?.last_page ?? 1;
      if (lastPage > 1) {
        const restPages = await Promise.all(
          Array.from({ length: lastPage - 1 }, (_, i) => fetchOrders({ ...listParams, page: i + 2 })),
        );
        orders = restPages.reduce((acc, resp) => acc.concat(resp.orders), orders);
      }
      setAllOrders(applyLocalEdits(orders.map(apiOrderToDummy)));
      setDraftOrders(applyLocalEdits(draftsResp.orders.map(apiOrderToDummy)));
      if (trashCountResp.pagination.total >= 0) {
        setTrashedOrderCount(trashCountResp.pagination.total);
      }
      hasLoadedRef.current = true;
    } catch (err) {
      if (!opts?.silent) {
        setOrdersError(err instanceof Error ? err.message : 'Failed to load orders.');
        setAllOrders([]);
      }
    } finally {
      loadInFlightRef.current = false;
      if (!opts?.silent) setOrdersLoading(false);
    }
  }, [trashView, locationId, applyLocalEdits]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  // Load real drivers from the backend so inline-assign + the driver panel show
  // the merchant's actual roster instead of the old hard-coded DUMMY_DRIVERS.
  // Errors are surfaced via a banner with a Retry button. Three attempts with
  // exponential backoff (400ms / 1.2s / 2.5s) — covers most transient 500s
  // from the deployed API without making the user stare at a spinner.
  // The last successful list is preserved across failures so the dropdown
  // doesn't suddenly empty out if a refresh attempt 500s.
  const loadAvailableDrivers = useCallback(async () => {
    // The roster serves assignment and the driver panel only; a role that can
    // read neither drivers nor dispatch would just get a refusal banner.
    if (!canDo('viewDriverRoster')) {
      setAvailableDrivers([]);
      setDriversLoading(false);
      return;
    }
    setDriversLoading(true);
    setDriversError(null);
    const attempt = async () => {
      // assignable: the Orders table assign-driver modal must never offer a
      // blocked, unverified, or archived driver (isAssignableDriver documents why).
      const { drivers } = await fetchDrivers({ per_page: 100, assignable: true });
      setAvailableDrivers(drivers.filter(isAssignableDriver).map(apiDriverToAvailable));
    };
    const delays = [0, 400, 1200, 2500];
    let lastErr: unknown = null;
    for (const delay of delays) {
      if (delay > 0) {
        await new Promise((r) => setTimeout(r, delay));
      }
      try {
        await attempt();
        setDriversError(null);
        setDriversLoading(false);
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    const message = lastErr instanceof Error ? lastErr.message : 'Failed to load drivers';
    setDriversError(message);
    console.error('Failed to load drivers after 4 attempts', lastErr);
    setDriversLoading(false);
  }, []);

  useEffect(() => {
    void loadAvailableDrivers();
  }, [loadAvailableDrivers]);

  // Refresh drivers periodically (30s) — the merchant typically adds a driver
  // in the Drivers tab and then comes back to Orders to assign it. Without
  // this they'd see "no drivers in your fleet yet" until they hard-refresh.
  useEffect(() => {
    const iv = window.setInterval(() => { void loadAvailableDrivers(); }, 30000);
    return () => window.clearInterval(iv);
  }, [loadAvailableDrivers]);

  // Refresh orders AND drivers the moment the tab regains focus. Background
  // tabs get their intervals throttled by the browser, so an order created in
  // another tab (customer module) would otherwise sit invisible until the
  // next throttled poll tick — reading as "new orders need a hard refresh".
  useWindowFocusRefresh(() => {
    void loadOrders({ silent: true });
    void loadAvailableDrivers();
  });

  // Light polling (every 20s) to pick up auto-assignment changes — replaces
  // the random mock-driver simulation that used to live here. A real WS layer
  // is on the roadmap; until then polling is good enough for single-operator
  // dashboards and adds ~3 requests/min of load.
  useEffect(() => {
    const iv = setInterval(() => { void loadOrders({ silent: true }); }, 20000);
    return () => clearInterval(iv);
  }, [loadOrders]);

  return {
    allOrders,
    setAllOrders,
    draftOrders,
    setDraftOrders,
    ordersLoading,
    ordersError,
    availableDrivers,
    driversError,
    driversLoading,
    trashedOrderCount,
    setTrashedOrderCount,
    loadOrders,
    loadAvailableDrivers,
  };
}
