import React from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';
import DeliveryCard from './DeliveryCard';
import DeliveryCardListToolbar from './DeliveryCardListToolbar';
import DeliveryFiltersPanel from './DeliveryFiltersPanel';
import TablePagination from '../../../../../components/common/TablePagination';
import type { SortBy, DeliveryCustomerKey } from '../types';

interface DeliveryCardListProps {
  /** Cards for the CURRENT page only — the pane mounts at most `perPage` of
   *  them, while the pager below reports the full filtered count. */
  cardDeliveries: Delivery[];
  /** Live customer contacts keyed by Delivery.id — threaded into each card's
   *  inline detail panel so the contact block renders for real API deliveries. */
  deliveryCustomers: Record<string, DeliveryCustomerKey>;
  selectedDelivery: Delivery | null;

  // Toolbar
  showFilters: boolean;
  setShowFilters: (v: boolean) => void;
  activeFilterCount: number;
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  sortBy: SortBy;
  setSortBy: (v: SortBy) => void;

  // Filters
  dateStart: string;
  dateEnd: string;
  onApplyDateRange: (from: string, to: string) => void;
  distanceRange: [number, number];
  setDistanceRange: (r: [number, number]) => void;
  driverFilter: string[];
  setDriverFilter: (v: string[]) => void;
  cardStatusFilter: Delivery['status'][];
  setCardStatusFilter: (v: Delivery['status'][]) => void;
  /** Driver filter options, keyed by driver id — see useDeliveryFilters for
   *  why this can't be a bare name list. */
  uniqueDrivers: Array<{ value: string; label: string }>;

  // Paging (client-side over the filtered set)
  currentPage: number;
  totalPages: number;
  perPage: number;
  /** Total filtered deliveries across all pages — what the footer counts. */
  totalCards: number;
  onPageChange: (page: number) => void;
  onPerPageChange: (size: number) => void;

  // Card events
  onCardClick: (d: Delivery) => void;
  onStatusChange: (d: Delivery, s: Delivery['status']) => void;
  onAssign: (d: Delivery) => void;
  onCloseDetail: () => void;
}

const DeliveryCardList: React.FC<DeliveryCardListProps> = (props) => {
  const {
    cardDeliveries,
    deliveryCustomers,
    selectedDelivery,
    showFilters,
    setShowFilters,
    activeFilterCount,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    dateStart,
    dateEnd,
    onApplyDateRange,
    distanceRange,
    setDistanceRange,
    driverFilter,
    setDriverFilter,
    cardStatusFilter,
    setCardStatusFilter,
    uniqueDrivers,
    currentPage,
    totalPages,
    perPage,
    totalCards,
    onPageChange,
    onPerPageChange,
    onCardClick,
    onStatusChange,
    onAssign,
    onCloseDetail,
  } = props;
  return (
    <div className="w-full h-[60vh] lg:h-auto lg:flex-1 flex flex-col min-h-0 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Filters + Search header */}
      <div className="px-3 py-2.5 border-b border-gray-100 shrink-0">
        <DeliveryCardListToolbar
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters(!showFilters)}
          activeFilterCount={activeFilterCount}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
        />

        {/* Filter panel */}
        {showFilters && (
          <DeliveryFiltersPanel
            dateStart={dateStart}
            dateEnd={dateEnd}
            onApplyDateRange={onApplyDateRange}
            distanceRange={distanceRange}
            setDistanceRange={setDistanceRange}
            driverFilter={driverFilter}
            setDriverFilter={setDriverFilter}
            cardStatusFilter={cardStatusFilter}
            setCardStatusFilter={setCardStatusFilter}
            uniqueDrivers={uniqueDrivers}
            activeFilterCount={activeFilterCount}
          />
        )}
      </div>

      {/* Scrollable card list */}
      <div className="flex-1 overflow-y-auto">
        {cardDeliveries.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-12 text-gray-400">
            <svg className="w-10 h-10 mb-2" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 00-.879-2.121l-2.007-2.008a2.999 2.999 0 00-2.12-.879H14.25M2.25 6h9" />
            </svg>
            <p className="text-[12px] font-medium">No deliveries found</p>
          </div>
        ) : (
          <div className="p-2 space-y-2">
            {cardDeliveries.map(d => (
              <DeliveryCard
                key={d.id}
                delivery={d}
                customerContact={deliveryCustomers[d.id] ?? null}
                isSelected={selectedDelivery?.id === d.id}
                onCardClick={onCardClick}
                onStatusChange={onStatusChange}
                onAssign={onAssign}
                onCloseDetail={onCloseDetail}
              />
            ))}
          </div>
        )}
      </div>

      {/* Pager — pinned to the bottom of the pane, outside the scroll area. */}
      <TablePagination
        compact
        className="shrink-0 border-t border-gray-100"
        currentPage={currentPage}
        totalPages={totalPages}
        pageSize={perPage}
        totalRows={totalCards}
        pageSizeLabel="Deliveries per page"
        onPageChange={onPageChange}
        onPageSizeChange={onPerPageChange}
      />
    </div>
  );
};

export default DeliveryCardList;
