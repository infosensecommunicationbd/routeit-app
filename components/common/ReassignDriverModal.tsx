import React, { useEffect, useMemo, useState } from 'react';
import ProfileAvatar from './ProfileAvatar';
import DriverRating from './DriverRating';
import { FILTER_STYLES, MultiSelectDropdown } from './FilterDropdown';
import { DRIVER_STATUS_OPTIONS, driverStatusDotClass, driverStatusLabel, normalizeDriverStatus, type CanonicalDriverStatus } from '../../services/driverStatus';

/**
 * Driver shape the modal works with. Both the Orders page (AvailableDriver)
 * and Deliveries page (DriverRow from ApiDriver) map their data into this
 * shape before passing to the modal — keeps the modal decoupled from either
 * caller's internal types.
 */
export interface ReassignDriverCandidate {
  id: string;
  name: string;
  vehicle: string;
  status: 'online' | 'available' | 'busy' | 'idle' | 'offline';
  rating: number;
  /** On-time percentage 0-100. Optional — falls back to "—" in the list. */
  onTimeRate?: number | null;
  /** How many orders the driver is currently working on. */
  activeOrders: number;
  /** Open tickets against the driver, used by the Tickets filter. Optional;
   *  defaults to 0 when the caller doesn't have the figure. */
  openTickets?: number;
  /** ISO timestamp of the driver's last activity. Powers the Inactivity
   *  filter. Null when the driver has never been active. */
  lastActiveAt?: string | null;
  avatar?: string | null;
}

interface Props {
  /** Order or delivery label shown in the header (e.g. "#icag-1022"). */
  orderLabel: string;
  /** ID of the driver currently assigned, or null if unassigned. The matching
   *  row in `drivers` renders with a "Currently assigned" badge. */
  currentDriverId: string | null;
  drivers: ReassignDriverCandidate[];
  /** True while the candidate list is being fetched. */
  isLoading?: boolean;
  /** Async — the parent handles the API call. Resolve to close the modal,
   *  reject to keep the modal open and show the error. */
  onAssign: (driver: ReassignDriverCandidate) => Promise<void> | void;
  onClose: () => void;
  /** Optional inline error from the parent (e.g. API rejection). */
  errorMessage?: string | null;
}

/* Presence rank for the default sort: free drivers first, then those already
   holding work, offline last. Colours and labels come from the shared
   vocabulary so this modal reads exactly like the roster. */
const STATUS_RANK: Record<CanonicalDriverStatus, number> = {
  online: 0, idle: 1, busy: 2, offline: 3,
};

const formatLastActive = (iso?: string | null): string => {
  if (!iso) return 'Never';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0 || Number.isNaN(diff)) return 'Never';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
};

export const ReassignDriverModal: React.FC<Props> = ({
  orderLabel, currentDriverId, drivers, isLoading = false, onAssign, onClose, errorMessage,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [ratingFilter, setRatingFilter] = useState<string[]>([]);
  const [activeOrdersFilter, setActiveOrdersFilter] = useState<string[]>([]);
  const [ticketFilter, setTicketFilter] = useState<string[]>([]);
  const [inactivityFilter, setInactivityFilter] = useState<string[]>([]);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const hasActiveFilters =
    search.trim().length > 0 ||
    statusFilter.length > 0 ||
    ratingFilter.length > 0 ||
    activeOrdersFilter.length > 0 ||
    ticketFilter.length > 0 ||
    inactivityFilter.length > 0;

  const clearAllFilters = () => {
    setSearch('');
    setStatusFilter([]);
    setRatingFilter([]);
    setActiveOrdersFilter([]);
    setTicketFilter([]);
    setInactivityFilter([]);
  };

  // Close on Escape so the keyboard flow matches every other dashboard modal.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const currentDriver = useMemo(
    () => drivers.find(d => d.id === currentDriverId) ?? null,
    [drivers, currentDriverId],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { online: 0, idle: 0, busy: 0, offline: 0 };
    drivers.forEach(d => { const s = normalizeDriverStatus(d.status); counts[s] = (counts[s] ?? 0) + 1; });
    return counts;
  }, [drivers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const monthMs = 30 * 24 * 60 * 60 * 1000;

    const matchesRating = (rating: number): boolean => {
      if (ratingFilter.length === 0) return true;
      return ratingFilter.some(v => {
        if (v === '4.5+') return rating >= 4.5;
        if (v === '4+') return rating >= 4;
        if (v === 'below4') return rating < 4;
        return true;
      });
    };

    const matchesActiveOrders = (activeOrders: number): boolean => {
      if (activeOrdersFilter.length === 0) return true;
      return activeOrdersFilter.some(v => {
        if (v === 'has_orders') return activeOrders > 0;
        if (v === 'no_orders') return activeOrders === 0;
        return true;
      });
    };

    const matchesTickets = (openTickets: number): boolean => {
      if (ticketFilter.length === 0) return true;
      return ticketFilter.includes('has_tickets') ? openTickets > 0 : true;
    };

    const matchesInactivity = (lastActiveAt: string | null | undefined): boolean => {
      if (inactivityFilter.length === 0) return true;
      if (!inactivityFilter.includes('1month')) return true;
      if (!lastActiveAt) return true;
      return now - new Date(lastActiveAt).getTime() >= monthMs;
    };

    const result = drivers.filter(d => {
      if (q) {
        const hay = `${d.name} ${d.vehicle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter.length > 0 && !statusFilter.includes(normalizeDriverStatus(d.status))) return false;
      if (!matchesRating(d.rating)) return false;
      if (!matchesActiveOrders(d.activeOrders)) return false;
      if (!matchesTickets(d.openTickets ?? 0)) return false;
      if (!matchesInactivity(d.lastActiveAt)) return false;
      return true;
    });

    return result.sort((a, b) => {
      if (a.id === currentDriverId) return -1;
      if (b.id === currentDriverId) return 1;
      return (STATUS_RANK[normalizeDriverStatus(a.status)] - STATUS_RANK[normalizeDriverStatus(b.status)])
        || (a.activeOrders - b.activeOrders)
        || (b.rating - a.rating);
    });
  }, [drivers, search, statusFilter, ratingFilter, activeOrdersFilter, ticketFilter, inactivityFilter, currentDriverId]);

  const handlePick = async (driver: ReassignDriverCandidate) => {
    if (submittingId) return;
    if (driver.id === currentDriverId) return;
    setSubmittingId(driver.id);
    try {
      await onAssign(driver);
    } finally {
      setSubmittingId(null);
    }
  };

  const headerTitle = currentDriver ? 'Reassign driver' : 'Assign driver';

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4 md:p-8"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-5xl h-[90vh] shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between flex-shrink-0">
          <div>
            <h3 className="text-base font-bold text-gray-900">{headerTitle} for {orderLabel}</h3>
            <p className="text-xs text-gray-500 mt-1">
              {currentDriver
                ? <>Currently <span className="font-semibold text-gray-700">{currentDriver.name}</span> - pick a new driver below</>
                : 'Sorted by availability, load, and rating'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Filters */}
        <div className="px-6 py-4 border-b border-gray-100 flex-shrink-0 bg-gray-50/50">
          <div className="flex items-center gap-2 mb-3">
            <div className="relative flex-1">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search drivers by name or vehicle…"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40"
              />
            </div>
            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-colors flex-shrink-0"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
                Clear filters
              </button>
            )}
          </div>

          <div className={`${FILTER_STYLES.grid} grid-cols-2 sm:grid-cols-3 lg:grid-cols-5`}>
            <MultiSelectDropdown
              label="Status"
              selected={statusFilter}
              options={DRIVER_STATUS_OPTIONS.map((s) => ({ value: s, label: driverStatusLabel(s), count: statusCounts[s], dotColor: driverStatusDotClass(s) }))}
              onChange={setStatusFilter}
              placeholder={`All (${drivers.length})`}
              allLabel="All statuses"
            />

            <MultiSelectDropdown
              label="Rating"
              selected={ratingFilter}
              options={[
                { value: '4.5+', label: '4.5+' },
                { value: '4+', label: '4.0+' },
                { value: 'below4', label: 'Below 4' },
              ]}
              onChange={setRatingFilter}
              placeholder="All"
              allLabel="All ratings"
            />

            <MultiSelectDropdown
              label="Active orders"
              selected={activeOrdersFilter}
              options={[
                { value: 'has_orders', label: 'Has orders' },
                { value: 'no_orders', label: 'No orders' },
              ]}
              onChange={setActiveOrdersFilter}
              placeholder="All"
              allLabel="All"
            />

            <MultiSelectDropdown
              label="Tickets"
              selected={ticketFilter}
              options={[
                { value: 'has_tickets', label: 'Has tickets' },
              ]}
              onChange={setTicketFilter}
              placeholder="All"
              allLabel="All"
            />

            <MultiSelectDropdown
              label="Inactivity"
              selected={inactivityFilter}
              options={[
                { value: '1month', label: 'Inactive 1mo+' },
              ]}
              onChange={setInactivityFilter}
              placeholder="All"
              allLabel="All"
            />
          </div>
        </div>

        {/* Body — driver list */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {isLoading ? (
            <p className="text-center text-sm text-gray-500 py-12">Loading drivers…</p>
          ) : drivers.length === 0 ? (
            <p className="text-center text-sm text-gray-500 py-12">No assignable drivers — a driver must be verified and not blocked before they can take orders</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-sm text-gray-500 py-12">No drivers match your filters</p>
          ) : (
            <div className="space-y-2">
              {filtered.map(d => {
                const isCurrent = d.id === currentDriverId;
                const isSubmitting = submittingId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    disabled={isCurrent || isSubmitting}
                    onClick={() => handlePick(d)}
                    className={`w-full flex items-center gap-4 p-4 rounded-xl border text-left transition-all
                      ${isCurrent
                        ? 'border-[#2548AB]/40 bg-[#2548AB]/[0.04] cursor-default'
                        : isSubmitting
                          ? 'border-[#2548AB]/30 bg-blue-50/50 cursor-wait opacity-80'
                          : 'border-gray-200 hover:border-[#2548AB]/40 hover:bg-blue-50/30 cursor-pointer group'}`}
                  >
                    <ProfileAvatar name={d.name} avatar={d.avatar ?? undefined} size="md" />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-gray-900 truncate">{d.name}</p>
                        <span className={`w-2 h-2 rounded-full ${driverStatusDotClass(d.status)}`} />
                        <span className="text-[11px] font-medium text-gray-500">{driverStatusLabel(d.status)}</span>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#2548AB]/10 text-[#2548AB] uppercase tracking-wide">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                            Currently assigned
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">{d.vehicle}</p>
                      <div className="flex items-center gap-4 mt-1.5 text-[11px] text-gray-500">
                        <DriverRating rating={d.rating} />
                        <span>{d.activeOrders} active</span>
                        <span>{typeof d.onTimeRate === 'number' ? `${Math.round(d.onTimeRate)}% on-time` : 'On-time'}</span>
                        <span>Last active: {formatLastActive(d.lastActiveAt)}</span>
                        {(d.openTickets ?? 0) > 0 && (
                          <span className="text-amber-600 font-medium">{d.openTickets} open {d.openTickets === 1 ? 'ticket' : 'tickets'}</span>
                        )}
                      </div>
                    </div>

                    {!isCurrent && (
                      <span className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex-shrink-0 bg-[#2548AB] text-white transition-opacity
                        ${isSubmitting ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                      >
                        {isSubmitting ? 'Assigning…' : 'Assign'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {errorMessage && (
          <div className="px-6 py-2 bg-red-50 border-t border-red-100 text-xs font-medium text-red-700 flex-shrink-0">
            {errorMessage}
          </div>
        )}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between flex-shrink-0 bg-gray-50/50">
          <p className="text-xs text-gray-500">
            {filtered.length} of {drivers.length} {drivers.length === 1 ? 'driver' : 'drivers'} shown
          </p>
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-all"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
