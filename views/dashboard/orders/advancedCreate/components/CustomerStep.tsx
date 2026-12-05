import React from 'react';
import ProfileAvatar from '../../../../../components/common/ProfileAvatar';
import { FilterButton, MultiSelectDropdown, ClearAllButton, FILTER_STYLES } from '../../../../../components/common/FilterDropdown';
import type { Customer } from '../../../../../data/mockDashboardData';
import { inputClass } from '../constants';
import GuestCustomerFields from './GuestCustomerFields';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Customer step — search + filter panel, the new-customer / walk-in cards,
// and the customer cards fetched from the API.
export const CustomerStep: React.FC<{
  wizard: WizardGroups['wizard'];
  customer: WizardGroups['customer'];
  mapPaneVisible: boolean;
}> = ({ wizard, customer, mapPaneVisible }) => {
  const { openNewCustomerModal } = wizard;
  const {
    customerSearch, setCustomerSearch,
    customersLoading, customersError,
    selectedCustomer,
    customerShowFilters, setCustomerShowFilters,
    customerTypeFilter, setCustomerTypeFilter,
    customerStatusFilter, setCustomerStatusFilter,
    customerRatingFilter, setCustomerRatingFilter,
    customerFilterPanelRef,
    customerCards, customerActiveFilterCount,
    pickCustomer, deselectCustomer, selectWalkIn,
    isWalkIn,
    guest, updateGuestField,
  } = customer;

  // Once a saved customer is picked, the 30-card grid collapses down to just
  // the selected card so it doesn't push the pickup / drop-off form below the
  // fold — the merchant reopens the full list with "Change". Picking a new
  // customer re-collapses; deselecting (no selection) re-opens automatically.
  const [listExpanded, setListExpanded] = React.useState(false);
  const listCollapsed = !!selectedCustomer && !listExpanded;
  const handlePickCustomer = (c: Customer) => {
    pickCustomer(c);
    setListExpanded(false);
  };

  // Single source of truth for a saved-customer card, rendered both in the full
  // grid and (when collapsed) as the lone selected card.
  const renderCustomerCard = (c: Customer) => {
    const isActive = selectedCustomer?.id === c.id;
    return (
      <button
        key={c.id}
        type="button"
        onClick={() => (isActive ? deselectCustomer() : handlePickCustomer(c))}
        className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
          isActive
            ? 'border-[#2548AB] bg-[#2548AB]/5 shadow-sm ring-2 ring-[#2548AB]/15 dark:border-blue-400 dark:bg-blue-500/15 dark:ring-blue-400/30'
            : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
        }`}
      >
        <ProfileAvatar name={c.name} avatar={c.avatar} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-semibold text-gray-900 dark:text-slate-100 break-words">{c.name}</p>
            <span className={`rounded-full px-1.5 py-px text-[9px] font-bold uppercase tracking-wide ${
              c.type === 'vip'
                ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-400/25 dark:text-amber-50 dark:ring-amber-300/50'
                : c.type === 'new'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-400/25 dark:text-emerald-50 dark:ring-emerald-300/50'
                  // Regular: switch to a neutral slate palette in dark mode so the
                  // blue-on-blue brand colour doesn't disappear against the page
                  // chrome (which is also blue-tinted slate). Pure white text for
                  // unambiguous contrast against the slate badge bg.
                  : 'bg-blue-50 text-[#2548AB] ring-1 ring-blue-200 dark:bg-slate-600 dark:!text-white dark:ring-slate-400/60'
            }`}>{c.type === 'vip' ? 'VIP' : c.type.charAt(0).toUpperCase() + c.type.slice(1)}</span>
            {c.guest && (
              <span className="rounded-full bg-amber-50 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200 dark:bg-amber-400/25 dark:text-amber-50 dark:ring-amber-300/50">Guest</span>
            )}
            {c.addresses.length > 0 && (
              <span className="text-[10px] text-gray-500 dark:text-slate-400">{c.addresses.length} saved {c.addresses.length === 1 ? 'address' : 'addresses'}</span>
            )}
          </div>
          <p className="text-[11px] text-gray-500 dark:text-slate-400 break-all">{c.phone}</p>
          <p className="text-[11px] text-gray-500 dark:text-slate-400 break-all">{c.email}</p>
        </div>
        {isActive && (
          <span className="mt-1 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-[#2548AB] text-white">
            <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </span>
        )}
      </button>
    );
  };
  return (
    <div className="space-y-4" ref={customerFilterPanelRef}>
      {/* Search + filters only drive the saved-customer list, so they hide in
          one-time / guest mode (nothing to search). */}
      {!isWalkIn && (
      <>
      <div className="flex items-center gap-2">
        <FilterButton
          showFilters={customerShowFilters}
          onToggle={() => setCustomerShowFilters(v => !v)}
          activeCount={customerActiveFilterCount}
        />
        <div className="relative flex-1">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500 dark:text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
            placeholder="Search…"
            className={`${inputClass} pl-9 ${customerSearch ? 'pr-9' : ''}`}
          />
          {customerSearch && (
            <button
              type="button"
              onClick={() => setCustomerSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {customerShowFilters && (
        <div className={FILTER_STYLES.panel}>
          {customerActiveFilterCount > 0 && (
            <div className="flex justify-end mb-2.5">
              <ClearAllButton
                count={customerActiveFilterCount}
                onClear={() => { setCustomerTypeFilter([]); setCustomerStatusFilter([]); setCustomerRatingFilter([]); }}
              />
            </div>
          )}
          <div className={`${FILTER_STYLES.grid} grid-cols-1 sm:grid-cols-3`}>
            <MultiSelectDropdown
              label="Customer type"
              selected={customerTypeFilter}
              options={[
                { value: 'regular', label: 'Regular' },
                { value: 'vip', label: 'VIP' },
                { value: 'new', label: 'New' },
              ]}
              onChange={(v) => setCustomerTypeFilter(v as Customer['type'][])}
              placeholder="All types"
              allLabel="All types"
            />
            <MultiSelectDropdown
              label="Account status"
              selected={customerStatusFilter}
              // Blocked customers are not selectable for a new order, so the
              // wizard omits the "Blocked" option entirely (unlike the
              // Customers management list).
              options={[
                { value: 'active', label: 'Active', dotColor: 'bg-emerald-500' },
                { value: 'inactive', label: 'Inactive', dotColor: 'bg-gray-400' },
              ]}
              onChange={(v) => setCustomerStatusFilter(v as Customer['status'][])}
              placeholder="All"
              allLabel="All"
            />
            <MultiSelectDropdown
              label="Rating"
              selected={customerRatingFilter}
              options={[
                { value: '4.5', label: '4.5+' },
                { value: '4.0', label: '4.0+' },
                { value: '3.5', label: '3.5+' },
              ]}
              onChange={(v) => setCustomerRatingFilter(v as Array<'4.5' | '4.0' | '3.5'>)}
              placeholder="All ratings"
              allLabel="All ratings"
            />
          </div>
        </div>
      )}
      </>
      )}

      {/* Primary action cards — pinned above the (scrollable) list so they
          stay reachable no matter how many saved customers exist. */}
      <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${mapPaneVisible ? '' : 'lg:grid-cols-3'}`}>
        {/* New customer card */}
        <button
          type="button"
          onClick={openNewCustomerModal}
          className="flex items-start gap-2.5 rounded-xl border border-dashed border-[#2548AB]/40 bg-[#2548AB]/5 px-3 py-2.5 text-left transition-all hover:border-[#2548AB] hover:bg-[#2548AB]/10 dark:border-blue-400/40 dark:bg-blue-500/15 dark:hover:border-blue-400/70 dark:hover:bg-blue-500/25"
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#2548AB]/10 text-[#2548AB] dark:bg-blue-500/25 dark:text-blue-200">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">Create new customer profile</p>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">Save this customer's details for future orders.</p>
          </div>
        </button>

        {/* Walk-in card */}
        <button
          type="button"
          onClick={selectWalkIn}
          className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
            isWalkIn
              ? 'border-[#2548AB] bg-[#2548AB]/5 shadow-sm ring-2 ring-[#2548AB]/15 dark:border-blue-400 dark:bg-blue-500/15 dark:ring-blue-400/30'
              : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
          }`}
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-400/20 dark:text-amber-200">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">One-time / guest order</p>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">For a walk-in or phone customer. We keep their name and contact so you can find the order later.</p>
          </div>
          {isWalkIn && (
            <span className="mt-1 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-[#2548AB] text-white">
              <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </span>
          )}
        </button>
      </div>

      {/* Guest / one-time capture — every walk-in is now listed in the customer
          book (flagged as a guest on the backend), so we collect at least a
          first name and a phone or an email. Last name stays optional; the
          values mirror into the first dropoff as the recipient. */}
      {isWalkIn && (
        <GuestCustomerFields guest={guest} onChange={updateGuestField} showIssue={!!wizard.stepError} />
      )}

      {/* Saved-customer list — count header + bounded scroll region so a long
          list can't push the pickup / drop-off form below the fold. Once a
          customer is selected the grid collapses to the chosen card, with a
          "Change" link to reopen the full list. */}
      {!isWalkIn && !customersError && !customersLoading && customerCards.length > 0 && (
        <div className="flex items-center justify-between px-0.5">
          <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400">
            Saved customers ({customerCards.length})
          </p>
          {listCollapsed ? (
            <button
              type="button"
              onClick={() => setListExpanded(true)}
              className="flex items-center gap-1 text-[11px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] dark:text-blue-300 dark:hover:text-blue-200"
            >
              Change
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          ) : (
            customerCards.length > 6 && (
              <p className="text-[11px] text-gray-400 dark:text-slate-500">Scroll for more</p>
            )
          )}
        </div>
      )}

      {!isWalkIn && (listCollapsed && selectedCustomer ? (
        // Collapsed — just the selected card. Rendered from `selectedCustomer`
        // directly so it shows even if the active filters would exclude it.
        <div className={`grid grid-cols-1 gap-3 p-0.5 sm:grid-cols-2 ${mapPaneVisible ? '' : 'lg:grid-cols-3'}`}>
          {renderCustomerCard(selectedCustomer)}
        </div>
      ) : (
        <div className="max-h-[26rem] overflow-y-auto overflow-x-hidden rounded-xl">
          <div className={`grid grid-cols-1 gap-3 p-0.5 sm:grid-cols-2 ${mapPaneVisible ? '' : 'lg:grid-cols-3'}`}>
            {/* API loading / empty / error states */}
            {customersError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700 sm:col-span-2">
                {customersError}
              </div>
            )}
            {!customersError && customersLoading && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-4 text-center text-[11px] text-gray-500 sm:col-span-2 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
                Loading customers…
              </div>
            )}
            {!customersError && !customersLoading && customerCards.length === 0 && (
              <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/40 px-3 py-4 text-center text-[11px] text-gray-500 sm:col-span-2 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
                {customerSearch.trim() || customerTypeFilter.length > 0 || customerStatusFilter.length > 0 || customerRatingFilter.length > 0
                  ? 'No customers match these filters.'
                  : 'No customers yet - add one from the Customers page or use "New customer" above.'}
              </div>
            )}

            {/* Customer cards from the API */}
            {customerCards.map((c: Customer) => renderCustomerCard(c))}
          </div>
        </div>
      ))}
    </div>
  );
};

export default CustomerStep;
