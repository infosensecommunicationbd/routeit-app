import React, { useState, useMemo } from 'react';
import { defaultDateFrom, todayStr } from './analytics/helpers';
import { useAnalyticsRaw, useAnalyticsEndpoints } from './analytics/useAnalyticsData';
import { useDerivedMetrics } from './analytics/useDerivedMetrics';
import { useAnalyticsExport } from './analytics/useAnalyticsExport';
import { useKpis } from './analytics/useKpis';
import type { AnalyticsSection, DrillDown, DriverFilter, DriverSortKey, ItemSortBy } from './analytics/types';
import { FilterBar } from './analytics/components/FilterBar';
import { KpiRow } from './analytics/components/KpiRow';
import { OverviewSection } from './analytics/components/OverviewSection';
import { OrdersSection } from './analytics/components/OrdersSection';
import { DriversSection } from './analytics/components/DriversSection';
import { DispatchMetricsSection } from './analytics/components/DispatchMetricsSection';
import { CustomerMetricsSection } from './analytics/components/CustomerMetricsSection';
import { DriverDetailModal } from './analytics/components/DriverDetailModal';
import { DrillDownModal } from './analytics/components/DrillDownModal';
import { AnalyticsLoadingContext } from './analytics/components/ChartCard';
import { useMerchantBrand } from '../../services/merchantBrand';

const AnalyticsView: React.FC = () => {
  // Merchant currency drives every money figure on the page. Reading it here
  // also re-renders the tree when the brand cache loads, so the currency-aware
  // helpers (formatCurrency / compactCurrency) refresh from USD to the tenant
  // currency on the first populated frame.
  const { currency } = useMerchantBrand();
  const [dateFrom, setDateFrom] = useState<string>(defaultDateFrom);
  const [dateTo, setDateTo] = useState<string>(todayStr);
  const [activeSection, setActiveSection] = useState<AnalyticsSection>('overview');
  const [driverSortKey, setDriverSortKey] = useState<DriverSortKey>('deliveries');
  const [driverSortDir, setDriverSortDir] = useState<'asc' | 'desc'>('desc');

  // Drill-down modals
  const [drillDown, setDrillDown] = useState<DrillDown>(null);
  // Export is now handled by inline ExportButton in each tab
  const [selectedDriver, setSelectedDriver] = useState<string | null>(null);
  const [expandedDrivers, setExpandedDrivers] = useState(false);
  const [expandedDriverIds, setExpandedDriverIds] = useState<Set<string>>(new Set());
  const [driverFilter, setDriverFilter] = useState<DriverFilter>('all');
  const [itemSortBy, setItemSortBy] = useState<ItemSortBy>('orders');

  const rangeDays = useMemo(() => {
    if (!dateFrom || !dateTo) return 7;
    const from = new Date(dateFrom + 'T00:00:00');
    const to = new Date(dateTo + 'T00:00:00');
    return Math.max(1, Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  }, [dateFrom, dateTo]);

  const handleDriverSort = (key: DriverSortKey) => {
    if (driverSortKey === key) {
      setDriverSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setDriverSortKey(key);
      setDriverSortDir('desc');
    }
  };

  /* ── Real-data fetch: orders, drivers, stats (single snapshot, then client-side date filter) ── */
  const { rawData, isLoadingAnalytics, analyticsError, analyticsData, derived } = useAnalyticsRaw(dateFrom, dateTo);

  /* ── Backend analytics endpoints (range-aware, fetched per date-range change) ── */
  const {
    overviewData, slaData, driverPerfData, dispatchData, refundsData,
    slaLoading, driverPerfLoading, dispatchLoading, refundsLoading,
    overviewError, slaError, driverPerfError, dispatchError, refundsError,
  } = useAnalyticsEndpoints(dateFrom, dateTo);

  /* ── Derived display values shared across sections ── */
  const {
    drivers, changes, slaDisplay, driverAvgTimes, driverExtendedMetrics,
    driverMetricsData, dispatchMetricsData, customerMetricsData,
  } = useDerivedMetrics(rawData, analyticsData, derived, overviewData, slaData, driverPerfData, dispatchData, refundsData);

  const peakHourIndex = useMemo(() => {
    let maxVal = 0;
    let maxIdx = 0;
    analyticsData.ordersByHour.forEach((h, i) => {
      if (h.orders > maxVal) { maxVal = h.orders; maxIdx = i; }
    });
    return maxIdx;
  }, [analyticsData]);

  const maxPopularOrders = Math.max(...analyticsData.popularItems.map(i => i.orders));
  const maxPopularRevenue = Math.max(...analyticsData.popularItems.map(i => i.revenue));
  const totalStatusCount = analyticsData.ordersByStatus.reduce((sum, s) => sum + s.count, 0);

  // Group revenue data for chart (bucket into ~7 groups when range is long)
  const revenueChartData = useMemo(() => {
    const raw = analyticsData.revenueByDay;
    if (rangeDays <= 10) return raw;
    const bucketSize = Math.ceil(raw.length / 7);
    const grouped: { date: string; endDate?: string; amount: number }[] = [];
    for (let i = 0; i < raw.length; i += bucketSize) {
      const slice = raw.slice(i, i + bucketSize);
      const total = slice.reduce((s, d) => s + d.amount, 0);
      const avg = Math.round(total / slice.length);
      // amount is the per-day AVERAGE of the bucket; carry the bucket span so the
      // chart/drill-down can label it as a date range rather than a single day.
      grouped.push({ date: slice[0].date, endDate: slice[slice.length - 1].date, amount: avg });
    }
    return grouped;
  }, [analyticsData, rangeDays]);

  // Sorted popular items by selected metric
  const sortedPopularItems = useMemo(() => {
    const arr = [...analyticsData.popularItems];
    arr.sort((a, b) => itemSortBy === 'orders' ? b.orders - a.orders : b.revenue - a.revenue);
    return arr;
  }, [analyticsData.popularItems, itemSortBy]);

  const dateRangeLabel = useMemo(() => {
    const fmt = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${fmt(dateFrom)} – ${fmt(dateTo)}`;
  }, [dateFrom, dateTo]);

  const toggleDriverExpand = (id: string) => {
    setExpandedDriverIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const sortedDrivers = useMemo(() => {
    const arr = [...drivers];
    arr.sort((a, b) => {
      let cmp = 0;
      switch (driverSortKey) {
        case 'name': cmp = a.name.localeCompare(b.name); break;
        case 'deliveries': cmp = a.completedDeliveries - b.completedDeliveries; break;
        case 'onTime': cmp = a.onTimeRate - b.onTimeRate; break;
        case 'accept': cmp = a.acceptanceRate - b.acceptanceRate; break;
        case 'avgTime': cmp = (driverAvgTimes[a.id] ?? 0) - (driverAvgTimes[b.id] ?? 0); break;
        case 'rating': cmp = a.rating - b.rating; break;
      }
      return driverSortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [driverSortKey, driverSortDir, driverAvgTimes, drivers]);

  const filteredDrivers = useMemo(() => {
    switch (driverFilter) {
      case 'top':
        return sortedDrivers.filter(d => d.rating >= 4.5 && d.onTimeRate >= 90);
      case 'attention':
        return sortedDrivers.filter(d => d.onTimeRate < 85 || d.acceptanceRate < 80 || d.rating < 4.0);
      case 'inactive':
        return sortedDrivers.filter(d => d.status === 'offline' || d.status === 'idle');
      default:
        return sortedDrivers;
    }
  }, [sortedDrivers, driverFilter]);

  /* KPI data */
  const completedOrders = analyticsData.ordersByStatus.find(s => s.status === 'Delivered')?.count ?? 0;
  const cancelledOrders = analyticsData.ordersByStatus.find(s => s.status === 'Cancelled')?.count ?? 0;
  /** Late deliveries in range — summed from the driver-performance endpoint
   *  (the order schema has no per-day "late" flag). Null until loaded. */
  const lateCount = useMemo(
    () => driverPerfData ? driverPerfData.reduce((s, r) => s + (r.late_deliveries ?? 0), 0) : null,
    [driverPerfData],
  );
  const kpis = useKpis(analyticsData, cancelledOrders, changes, overviewData, currency);

  const handleExport = useAnalyticsExport({
    rangeDays, dateRangeLabel, currency, analyticsData, completedOrders, cancelledOrders,
    changes, filteredDrivers, driverPerfData,
    dispatchMetricsData, customerMetricsData,
  });

  return (
    <AnalyticsLoadingContext.Provider value={isLoadingAnalytics && !rawData}>
    <div className="dashboard-page min-h-screen">
      {/* ── Top bar ── */}
      <FilterBar
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        dateFrom={dateFrom}
        dateTo={dateTo}
        setDateFrom={setDateFrom}
        setDateTo={setDateTo}
        handleExport={handleExport}
      />

      {/* ── Subtle loading indicator — shown only during initial fetch.
           Per-section empty states handle the "no data / error" cases. ── */}
      {isLoadingAnalytics && !rawData && (
        <div className="mb-3 flex items-center justify-center gap-2 text-xs text-gray-500 py-2">
          <div className="w-3 h-3 border-2 border-gray-200 border-t-[#2548AB] rounded-full animate-spin" />
          <span className="font-medium">Loading analytics…</span>
        </div>
      )}

      {/* ── Error banner — surface a failed primary snapshot (otherwise every section
           silently renders empty) or a failed overview-deltas fetch. ── */}
      {(analyticsError || (overviewError && activeSection === 'overview')) && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <svg className="mt-0.5 h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <span className="font-medium">
            {analyticsError
              ? "Couldn't load analytics. Some figures may be missing — try a different date range or reload."
              : "Couldn't load overview metrics for this range."}
          </span>
        </div>
      )}

      {/* ── KPI row (Overview only — per-tab stats live in each tab) ── */}
      {activeSection === 'overview' && (
        <KpiRow kpis={kpis} setActiveSection={setActiveSection} />
      )}

      {/* ─── OVERVIEW SECTION ─── */}
      {activeSection === 'overview' && (
        <OverviewSection
          analyticsData={analyticsData}
          revenueChartData={revenueChartData}
          totalStatusCount={totalStatusCount}
          peakHourIndex={peakHourIndex}
          setActiveSection={setActiveSection}
          setDrillDown={setDrillDown}
          slaData={slaData}
          slaLoading={slaLoading}
          slaError={slaError}
          slaDisplay={slaDisplay}
        />
      )}

      {/* ─── ORDERS SECTION ─── */}
      {activeSection === 'orders' && (
        <OrdersSection
          analyticsData={analyticsData}
          drivers={drivers}
          driverPerfData={driverPerfData}
          driverAvgTimes={driverAvgTimes}
          completedOrders={completedOrders}
          lateCount={lateCount}
          changes={changes}
          sortedPopularItems={sortedPopularItems}
          maxPopularOrders={maxPopularOrders}
          maxPopularRevenue={maxPopularRevenue}
          itemSortBy={itemSortBy}
          setItemSortBy={setItemSortBy}
          expandedDrivers={expandedDrivers}
          setExpandedDrivers={setExpandedDrivers}
          setSelectedDriver={setSelectedDriver}
        />
      )}

      {/* ─── DRIVERS SECTION ─── */}
      {activeSection === 'drivers' && (
        <DriversSection
          drivers={drivers}
          filteredDrivers={filteredDrivers}
          driverFilter={driverFilter}
          setDriverFilter={setDriverFilter}
          driverSortKey={driverSortKey}
          driverSortDir={driverSortDir}
          handleDriverSort={handleDriverSort}
          driverAvgTimes={driverAvgTimes}
          driverExtendedMetrics={driverExtendedMetrics}
          expandedDriverIds={expandedDriverIds}
          toggleDriverExpand={toggleDriverExpand}
          driverMetricsData={driverMetricsData}
          driverPerfLoading={driverPerfLoading}
          driverPerfError={driverPerfError}
          handleExport={handleExport}
        />
      )}

      {/* ─── DISPATCH METRICS SECTION ─── done 2026-05-18, wired to /analytics/dispatch */}
      {activeSection === 'dispatchMetrics' && (
        <DispatchMetricsSection
          dispatchData={dispatchData}
          dispatchLoading={dispatchLoading}
          dispatchError={dispatchError}
          dispatchMetricsData={dispatchMetricsData}
          handleExport={handleExport}
        />
      )}

      {/* ─── CUSTOMER METRICS SECTION ─── */}
      {activeSection === 'customerMetrics' && (
        <CustomerMetricsSection
          analyticsData={analyticsData}
          refundsData={refundsData}
          refundsLoading={refundsLoading}
          refundsError={refundsError}
          customerMetricsData={customerMetricsData}
          handleExport={handleExport}
        />
      )}

      {/* ===== Driver Detail Modal ===== */}
      <DriverDetailModal
        selectedDriver={selectedDriver}
        drivers={drivers}
        topDrivers={analyticsData.topDrivers}
        driverAvgTimes={driverAvgTimes}
        setSelectedDriver={setSelectedDriver}
        setActiveSection={setActiveSection}
      />

      {/* ===== Drill-down Modal ===== */}
      <DrillDownModal drillDown={drillDown} setDrillDown={setDrillDown} />
    </div>
    </AnalyticsLoadingContext.Provider>
  );
};

export default AnalyticsView;
