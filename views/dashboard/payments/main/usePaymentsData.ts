import React, { useState, useCallback, useEffect } from 'react';
import type { Invoice } from '../../../../data/mockDashboardData';
import { fetchInvoices } from '../../../../services/invoices';
import {
  fetchMerchantRefunds,
  type MerchantRefund,
} from '../../../../services/refunds';
import {
  fetchMerchantPaymentMethods,
  type MerchantPaymentMethod,
} from '../../../../services/merchantPaymentMethods';
import { adaptApiInvoice, sumInvoicedTotal } from './helpers';

export interface UsePaymentsDataResult {
  // Invoices
  invoices: Invoice[];
  /** Sum of invoice totals, excluding cancelled / failed orders. */
  totalInvoiced: number;
  invoicesLoading: boolean;
  invoicesError: string | null;
  loadInvoices: () => Promise<void>;

  // Refunds
  refunds: MerchantRefund[];
  setRefunds: React.Dispatch<React.SetStateAction<MerchantRefund[]>>;
  refundsLoading: boolean;
  refundsError: string | null;
  loadRefunds: () => Promise<void>;

  // Payment methods
  paymentMethods: MerchantPaymentMethod[];
  paymentMethodsLoading: boolean;
  paymentMethodsError: string | null;
  loadPaymentMethods: () => Promise<void>;
}

/**
 * Centralized data-fetch hook for the Payments view. Owns the three
 * independent data sources (invoices, refunds, payment methods) along
 * with their loading / error state and refetch callbacks.
 */
export function usePaymentsData(): UsePaymentsDataResult {
  // Real invoice data
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [totalInvoiced, setTotalInvoiced] = useState(0);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [invoicesError, setInvoicesError] = useState<string | null>(null);

  // done 2026-05-18 — GET /platform/merchant/refunds now wired
  const [refunds, setRefunds] = useState<MerchantRefund[]>([]);
  const [refundsLoading, setRefundsLoading] = useState(false);
  const [refundsError, setRefundsError] = useState<string | null>(null);

  // done 2026-05-18 — GET/POST/DELETE/SET-DEFAULT /platform/merchant/payment-methods wired
  const [paymentMethods, setPaymentMethods] = useState<MerchantPaymentMethod[]>([]);
  const [paymentMethodsLoading, setPaymentMethodsLoading] = useState(false);
  const [paymentMethodsError, setPaymentMethodsError] = useState<string | null>(null);

  const loadInvoices = useCallback(async () => {
    setInvoicesLoading(true);
    setInvoicesError(null);
    try {
      const res = await fetchInvoices({ per_page: 200 });
      setInvoices((res.invoices ?? []).map(adaptApiInvoice));
      // Prefer the server's tenant-wide figure (the list is one capped page);
      // fall back to summing the loaded rows.
      const serverTotal = Number(res.total_invoiced);
      setTotalInvoiced(
        res.total_invoiced != null && Number.isFinite(serverTotal)
          ? serverTotal
          : sumInvoicedTotal(res.invoices ?? []),
      );
    } catch (err) {
      setInvoicesError(err instanceof Error ? err.message : 'Failed to load invoices');
    } finally {
      setInvoicesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const loadRefunds = useCallback(async () => {
    setRefundsLoading(true);
    setRefundsError(null);
    try {
      const res = await fetchMerchantRefunds({ per_page: 200 });
      setRefunds(res.data ?? []);
    } catch (err) {
      setRefundsError(err instanceof Error ? err.message : 'Failed to load refunds');
    } finally {
      setRefundsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRefunds();
  }, [loadRefunds]);

  const loadPaymentMethods = useCallback(async () => {
    setPaymentMethodsLoading(true);
    setPaymentMethodsError(null);
    try {
      const list = await fetchMerchantPaymentMethods();
      setPaymentMethods(list ?? []);
    } catch (err) {
      setPaymentMethodsError(err instanceof Error ? err.message : 'Failed to load payment methods');
    } finally {
      setPaymentMethodsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPaymentMethods();
  }, [loadPaymentMethods]);

  return {
    invoices,
    totalInvoiced,
    invoicesLoading,
    invoicesError,
    loadInvoices,
    refunds,
    setRefunds,
    refundsLoading,
    refundsError,
    loadRefunds,
    paymentMethods,
    paymentMethodsLoading,
    paymentMethodsError,
    loadPaymentMethods,
  };
}
