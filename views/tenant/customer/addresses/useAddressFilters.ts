import { useMemo, useState } from 'react';
import type { SavedAddress } from './types';

/**
 * Address list filters — the customer-side mirror of `useOrderFilters`.
 * The Addresses table has a far simpler data model than Orders, so this
 * surfaces just the three fields the table renders: Label, Phone, and
 * Status (default vs standard — the column formerly headed "Default").
 *
 * Returns the filtered `visible` list plus the option sets / counts the
 * FilterPanel needs, matching the shape the My orders filter hook returns
 * so the toolbar wiring reads identically across both surfaces.
 */
export function useAddressFilters(addresses: SavedAddress[]) {
  const [labelFilter, setLabelFilter] = useState<string[]>([]);
  const [phoneFilter, setPhoneFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);

  // Distinct labels present in the list (Home, Work, …) — searchable
  // multi-select, same as the Orders driver/address filters.
  const labelOptions = useMemo(() => {
    const set = new Set<string>();
    addresses.forEach((a) => { if (a.label) set.add(a.label); });
    return Array.from(set).map((l) => ({ value: l, label: l }));
  }, [addresses]);

  // Only addresses that actually carry a phone become options; the
  // phone-less rows ("-" in the table) are excluded so the dropdown
  // doesn't offer an empty value.
  const phoneOptions = useMemo(() => {
    const set = new Set<string>();
    addresses.forEach((a) => { if (a.phone) set.add(a.phone); });
    return Array.from(set).map((p) => ({ value: p, label: p }));
  }, [addresses]);

  const statusCounts = useMemo(() => {
    const def = addresses.reduce((n, a) => n + (a.isDefault ? 1 : 0), 0);
    return { default: def, standard: addresses.length - def };
  }, [addresses]);

  const visible = useMemo(() => addresses.filter((a) => {
    if (labelFilter.length > 0 && !labelFilter.includes(a.label)) return false;
    if (phoneFilter.length > 0 && (!a.phone || !phoneFilter.includes(a.phone))) return false;
    if (statusFilter.length > 0 && !statusFilter.includes(a.isDefault ? 'default' : 'standard')) return false;
    return true;
  }), [addresses, labelFilter, phoneFilter, statusFilter]);

  const activeFilterCount =
    (labelFilter.length > 0 ? 1 : 0) +
    (phoneFilter.length > 0 ? 1 : 0) +
    (statusFilter.length > 0 ? 1 : 0);

  const clearAllFilters = () => {
    setLabelFilter([]);
    setPhoneFilter([]);
    setStatusFilter([]);
  };

  return {
    labelFilter, setLabelFilter,
    phoneFilter, setPhoneFilter,
    statusFilter, setStatusFilter,
    labelOptions,
    phoneOptions,
    statusCounts,
    visible,
    activeFilterCount,
    clearAllFilters,
  };
}
