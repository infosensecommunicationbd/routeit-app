import type { ApiInvoice } from '../../../../../services/invoices';
import type { InvoiceFilters } from './types';

export function filterInvoices(
  invoices: ApiInvoice[],
  filters: InvoiceFilters,
  printedIds: Set<string>,
): ApiInvoice[] {
  let result = invoices;
  if (filters.paymentMethod.length > 0) {
    result = result.filter(i => filters.paymentMethod.includes(i.payment_method));
  }
  if (filters.source.length > 0) {
    result = result.filter(i => filters.source.includes(i.source));
  }
  if (filters.printStatus.length > 0 && filters.printStatus.length < 2) {
    if (filters.printStatus.includes('printed')) {
      result = result.filter(i => printedIds.has(String(i.id)));
    } else {
      result = result.filter(i => !printedIds.has(String(i.id)));
    }
  }
  const minAmount = filters.amountMin.trim() ? Number(filters.amountMin) : null;
  const maxAmount = filters.amountMax.trim() ? Number(filters.amountMax) : null;
  if (minAmount !== null && Number.isFinite(minAmount)) {
    result = result.filter(i => Number(i.total) >= minAmount);
  }
  if (maxAmount !== null && Number.isFinite(maxAmount)) {
    result = result.filter(i => Number(i.total) <= maxAmount);
  }
  return result;
}

export function countActiveFilters(filters: InvoiceFilters): number {
  return [
    filters.paymentMethod.length > 0,
    filters.source.length > 0,
    filters.printStatus.length > 0 && filters.printStatus.length < 2,
    filters.amountMin.trim() !== '' || filters.amountMax.trim() !== '',
  ].filter(Boolean).length;
}
