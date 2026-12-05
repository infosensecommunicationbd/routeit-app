import React, { useState, useMemo, useCallback } from 'react';
import type { Invoice } from '../../../data/mockDashboardData';
import { deleteInvoice } from '../../../services/invoices';
import {
  addMerchantPaymentMethod,
  deleteMerchantPaymentMethod,
  setDefaultMerchantPaymentMethod,
} from '../../../services/merchantPaymentMethods';

import { InvoiceDetailModal } from './dialogs/InvoiceDetailModal';
import { AddPaymentMethodModal } from './dialogs/AddPaymentMethodModal';

import {
  adaptMerchantRefund,
  adaptMerchantPaymentMethod,
  parseNewCardForm,
} from './main/helpers';
import { usePaymentsData } from './main/usePaymentsData';
import { FeedbackToast } from './main/components/FeedbackToast';
import { TabNavigation, type PaymentsTabId } from './main/components/TabNavigation';
import { TabContent } from './main/components/TabContent';

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

const PaymentsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PaymentsTabId>('overview');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [showAddMethod, setShowAddMethod] = useState(false);
  const [newCard, setNewCard] = useState({ number: '', name: '', expiry: '', cvv: '' });
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState<string | null>(null);
  const [addingMethod, setAddingMethod] = useState(false);

  // "Total invoiced" excludes cancelled / failed orders (see sumInvoicedTotal).
  // There's no verified payment field yet, so we don't claim these are "paid".
  const {
    invoices,
    totalInvoiced,
    invoicesLoading,
    invoicesError,
    loadInvoices,
    refunds,
    refundsLoading,
    refundsError,
    loadRefunds,
    paymentMethods,
    paymentMethodsLoading,
    paymentMethodsError,
    loadPaymentMethods,
  } = usePaymentsData();

  const flashFeedback = useCallback((message: string) => {
    setActionFeedback(message);
    setTimeout(() => setActionFeedback(null), 3000);
  }, []);

  const refundRows = useMemo(() => refunds.map(adaptMerchantRefund), [refunds]);
  const paymentMethodRows = useMemo(
    () => paymentMethods.map(adaptMerchantPaymentMethod),
    [paymentMethods],
  );

  /* ---------------------------------------------------------------- */
  /*  Payment Methods Handlers                                         */
  /* ---------------------------------------------------------------- */
  const handleSetDefault = useCallback(
    async (id: string) => {
      try {
        await setDefaultMerchantPaymentMethod(id);
        await loadPaymentMethods();
        flashFeedback('Default payment method updated.');
      } catch (err) {
        flashFeedback(err instanceof Error ? err.message : 'Failed to update default payment method');
      }
    },
    [loadPaymentMethods, flashFeedback],
  );

  const handleRemoveMethod = useCallback(
    async (id: string) => {
      if (showRemoveConfirm !== id) {
        setShowRemoveConfirm(id);
        setTimeout(() => setShowRemoveConfirm((current) => (current === id ? null : current)), 4000);
        return;
      }
      setShowRemoveConfirm(null);
      try {
        await deleteMerchantPaymentMethod(id);
        await loadPaymentMethods();
        flashFeedback('Payment method removed.');
      } catch (err) {
        flashFeedback(err instanceof Error ? err.message : 'Failed to remove payment method');
      }
    },
    [showRemoveConfirm, loadPaymentMethods, flashFeedback],
  );

  /* ---------------------------------------------------------------- */
  /*  Add Payment Method Submit Handler                                */
  /* ---------------------------------------------------------------- */
  const handleAddMethodSubmit = async () => {
    // Guard against a double-click racing a second create before the first
    // request resolves (which would add a duplicate card).
    if (addingMethod) return;
    const parsed = parseNewCardForm(newCard);
    if (!parsed) {
      flashFeedback('Please enter a valid card number and expiry (MM/YY).');
      return;
    }
    setAddingMethod(true);
    try {
      await addMerchantPaymentMethod(parsed);
      setShowAddMethod(false);
      setNewCard({ number: '', name: '', expiry: '', cvv: '' });
      await loadPaymentMethods();
      flashFeedback('Payment method added.');
    } catch (err) {
      flashFeedback(err instanceof Error ? err.message : 'Failed to add payment method');
    } finally {
      setAddingMethod(false);
    }
  };

  /* ---------------------------------------------------------------- */
  /*  Invoice action wiring                                            */
  /* ---------------------------------------------------------------- */
  // Bridge the modal's "delete" action through to the real backend.
  // `selectedInvoice.id` is a stringified numeric server id (see
  // `adaptApiInvoice`), so parseInt is safe.
  const handleDeleteSelectedInvoice = useCallback(async () => {
    if (!selectedInvoice) return;
    const numericId = Number.parseInt(selectedInvoice.id, 10);
    if (!Number.isFinite(numericId)) return;
    try {
      await deleteInvoice(numericId);
      setSelectedInvoice(null);
      flashFeedback('Invoice moved to trash.');
      await loadInvoices();
    } catch (err) {
      flashFeedback(err instanceof Error ? err.message : 'Failed to delete invoice');
    }
  }, [selectedInvoice, loadInvoices, flashFeedback]);

  /* ---------------------------------------------------------------- */
  /*  Main Render                                                      */
  /* ---------------------------------------------------------------- */
  return (
    <div className="dashboard-page">
      {/* Global action feedback toast */}
      <FeedbackToast message={actionFeedback} />

      {/* Pill-style Tab Navigation */}
      <TabNavigation activeTab={activeTab} setActiveTab={setActiveTab} />



      {/* Tab Content */}
      <TabContent
        activeTab={activeTab}
        invoices={invoices}
        invoicesLoading={invoicesLoading}
        invoicesError={invoicesError}
        setSelectedInvoice={setSelectedInvoice}
        totalPaid={totalInvoiced}
        setActiveTab={setActiveTab}
        paymentMethodsLoading={paymentMethodsLoading}
        paymentMethodsError={paymentMethodsError}
        paymentMethodRows={paymentMethodRows}
        showRemoveConfirm={showRemoveConfirm}
        onSetDefault={handleSetDefault}
        onRemoveMethod={handleRemoveMethod}
        onAddMethod={() => setShowAddMethod(true)}
        loadPaymentMethods={loadPaymentMethods}
        refundsLoading={refundsLoading}
        refundsError={refundsError}
        refundRows={refundRows}
        loadRefunds={loadRefunds}
      />

      {/* Invoice Detail Modal */}
      <InvoiceDetailModal
        selectedInvoice={selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
        onDelete={handleDeleteSelectedInvoice}
      />

      {/* Add Payment Method Modal */}
      {showAddMethod && (
        <AddPaymentMethodModal
          newCard={newCard}
          onSetNewCard={setNewCard}
          onClose={() => setShowAddMethod(false)}
          onSubmit={handleAddMethodSubmit}
          submitting={addingMethod}
        />
      )}
    </div>
  );
};

export default PaymentsView;
