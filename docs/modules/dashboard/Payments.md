# Payments

> Module: `dashboard` · Source: [views/dashboard/payments/PaymentsView.tsx](../../../views/dashboard/payments/PaymentsView.tsx) · Route `/dashboard/payments` · Documented from current code

## Route(s)
- `/dashboard/payments` — tenant merchant subdomain ; wrapped by `ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']}` and rendered inside `DashboardLayout` (`ActiveBranchProvider`). Registered in [App.tsx](../../../App.tsx) as `<Route path="payments" element={<PaymentsView />} />`.

## Purpose
The merchant billing hub. A logged-in merchant uses it to review invoices/receipts for their tenant, manage the cards Routeit bills them on, and track refund requests against delivered orders. It also shows the merchant's Routeit plan at a glance, with a link to Settings → Plan & billing for the full picture.

The page is a single component with a four-tab pill switcher; there is no separate detail route — everything opens as modals over the active tab.

## Layout & on-screen sections
Top to bottom (`dashboard-page` wrapper):

1. **`FeedbackToast`** — fixed top-right green success toast, shown for ~3s after any action.
2. **`TabNavigation`** — pill-style tab bar: `Overview`, `Invoices`, `Payment methods`, `Refunds` (`tabs` config in `constants.tsx`).
4. **`TabContent`** — renders the active tab:
   - **Overview** (`OverviewTab`): three cost-summary cards (Total paid / Pending / Overdue), the shared **`SessionPlanCard`** (plan name, status pill, trial end or period end from the session's `tenant.plan` block, **Manage plan** → Settings → Plan & billing), a **Recent invoices** list (first 5), and a **Spending breakdown** stacked bar with legend.
   - **Invoices** (`InvoicesTab`): a shared `DataTable` of invoices (Invoice #, Date, Due date, Amount, Status) with search, column toggle, CSV export, pagination, a collapsible status filter panel, and per-row `View` / `Download PDF` actions.
   - **Payment methods** (`PaymentMethodsTab`): a `Refresh` button, header with `Add payment method`, then a grid of stylized card/bank tiles with `Set as default` / `Remove` (two-click confirm), and an SSL security notice.
   - **Refunds** (`RefundsTab`): a `Refresh` button, `Request refund` button, three summary cards (Total refunded / Pending / Total requests), and a vertical refund timeline.
5. Modals rendered at the bottom: `InvoiceDetailModal`, `RequestRefundModal`, `AddPaymentMethodModal`.

## Components used
- [main/components/TabNavigation.tsx](../../../views/dashboard/payments/main/components/TabNavigation.tsx) — pill tab bar (`PaymentsTabId = 'overview' | 'invoices' | 'methods' | 'refunds'`).
- [main/components/TabContent.tsx](../../../views/dashboard/payments/main/components/TabContent.tsx) — per-tab switch, owns loading/error/empty gating for each tab.
- [main/components/FeedbackToast.tsx](../../../views/dashboard/payments/main/components/FeedbackToast.tsx) — success toast.
- [components/OverviewTab.tsx](../../../views/dashboard/payments/components/OverviewTab.tsx)
- [components/InvoicesTab.tsx](../../../views/dashboard/payments/components/InvoicesTab.tsx)
- [components/PaymentMethodsTab.tsx](../../../views/dashboard/payments/components/PaymentMethodsTab.tsx)
- [components/RefundsTab.tsx](../../../views/dashboard/payments/components/RefundsTab.tsx)
- Shared: `DataTable` ([components/common/DataTable.tsx](../../../components/common/DataTable.tsx)), `InlineLoader` ([components/common/InlineLoader.tsx](../../../components/common/InlineLoader.tsx)), `EmptyState` ([components/common/EmptyState.tsx](../../../components/common/EmptyState.tsx)), `FilterDropdown` helpers (`MultiSelectDropdown`, `ClearAllButton`, `FilterButton`) ([components/common/FilterDropdown.tsx](../../../components/common/FilterDropdown.tsx)).
- Icons + `formatCurrency` / `formatDate` / status-color helpers live in [constants.tsx](../../../views/dashboard/payments/constants.tsx).
- Adapters + card-form parser in [main/helpers.ts](../../../views/dashboard/payments/main/helpers.ts); data hook in [main/usePaymentsData.ts](../../../views/dashboard/payments/main/usePaymentsData.ts).

## Data & API
The page owns three independent data sources via `usePaymentsData()`. All three fetch **once on mount** (no polling) and expose `loadX` refetch callbacks. All calls go to `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`) with bearer auth + `X-Tenant-Domain`.

**Invoices** — [services/invoices.ts](../../../services/invoices.ts):
- `GET /platform/merchant/invoices?per_page=200` (`fetchInvoices`) → mapped through `adaptApiInvoice`.
- `DELETE /platform/merchant/invoices/{id}` (`deleteInvoice`) — wired in `handleDeleteSelectedInvoice`, but that handler is currently `void`-ed (not yet passed into the modal).

**Refunds** — [services/refunds.ts](../../../services/refunds.ts):
- `GET /platform/merchant/refunds?per_page=200` (`fetchMerchantRefunds`) → mapped through `adaptMerchantRefund`.
- `POST /platform/merchant/orders/{orderId}/refunds` (`createRefund`) exists in the service but is **not** called — see Notes.

**Payment methods** — [services/merchantPaymentMethods.ts](../../../services/merchantPaymentMethods.ts):
- `GET /platform/merchant/payment-methods` (`fetchMerchantPaymentMethods`)
- `POST /platform/merchant/payment-methods` (`addMerchantPaymentMethod`)
- `DELETE /platform/merchant/payment-methods/{id}` (`deleteMerchantPaymentMethod`)
- `POST /platform/merchant/payment-methods/{id}/set-default` (`setDefaultMerchantPaymentMethod`)

**Mock data is still mixed in** ([data/mockDashboardData.ts](../../../data/mockDashboardData.ts)):
- `OverviewTab` renders its **Recent invoices** list, pending/overdue invoice **counts**, and spending breakdown from `mockInvoices` — only the three top-line dollar totals (`totalPaid` / `totalPending` / `totalOverdue`) come from live `invoices`.
- `InvoicesTab` shows live `filteredInvoices` in the table, but its **status-filter counts** are computed from `mockInvoices`.
- `RequestRefundModal` populates its order dropdown from `mockOrders`.

## State & interactions
Key `PaymentsView` state: `activeTab`, `selectedInvoice`, `invoiceFilter` (status multi-select), `showFilters`, `showAddMethod`, `newCard` form, `showRequestRefund`, `refundForm`, `actionFeedback`, `showRemoveConfirm`. Plus the `usePaymentsData` hook's invoices/refunds/payment-methods + their loading/error.

- `filteredInvoices` = live invoices filtered by selected statuses; totals are `useMemo` reductions over live invoices (`status === 'paid' | 'pending' | 'overdue'`). Note `adaptApiInvoice` collapses every fetched invoice to `status: 'paid'`, so pending/overdue live totals are effectively `$0` until the backend exposes a payment-lifecycle field.
- **Set default method** → `setDefaultMerchantPaymentMethod` then refetch + toast.
- **Remove method** → two-step confirm: first click arms a 4s `showRemoveConfirm` window; second click calls `deleteMerchantPaymentMethod`, refetch, toast.
- **Add card** → `parseNewCardForm` normalizes number/expiry/brand (BIN→brand), then `addMerchantPaymentMethod`, refetch, toast; invalid input flashes a validation toast.
- **Request refund** → optimistic local insert only (`setRefunds`) with `status: 'pending'`; closes modal, toasts "Refund request submitted (pending sync)".
- **Refresh** buttons on the Methods and Refunds tabs call `loadPaymentMethods` / `loadRefunds`.
- No edit-mode (amber) surface, bulk actions, or deep-links beyond the modals on this page.

## Dialogs & modals
- **`InvoiceDetailModal`** ([dialogs/InvoiceDetailModal.tsx](../../../views/dashboard/payments/dialogs/InvoiceDetailModal.tsx)) — opened by clicking an invoice (Overview recent list or Invoices table `View`). Branded header, issue/due/status/payment-method meta, line-item table, totals, and `Download PDF` (CSV via `downloadCsv`), `Print` (`window.print()`), `Send` (toast-only), plus a `Pay now` button when status is not `paid`. The `Send`/`Pay now` actions are visual-only — see Notes.
- **`RequestRefundModal`** ([dialogs/RequestRefundModal.tsx](../../../views/dashboard/payments/dialogs/RequestRefundModal.tsx)) — order dropdown (delivered `mockOrders`), amount (auto-filled from order total), reason select, details textarea. Submit is gated on order+amount+reason; calls `handleRefundSubmit` (optimistic only).
- **`AddPaymentMethodModal`** ([dialogs/AddPaymentMethodModal.tsx](../../../views/dashboard/payments/dialogs/AddPaymentMethodModal.tsx)) — card number, cardholder, expiry `MM/YY`, CVV; submit runs `handleAddMethodSubmit`.

## Empty, loading & error states
Per tab, gated inside `TabContent`:
- **Loading** → `InlineLoader` with tab-specific message (e.g. "Loading invoices...").
- **Error** → `EmptyState` ("We couldn't load your invoices/refunds/payment methods") with the error message as `hint`.
- **No data** → Invoices: `EmptyState` "No invoices yet". Refunds: `EmptyState` "No refunds yet" (with a `Refresh` button above). Payment methods: `PaymentMethodsTab` renders its own dashed "No payment methods" placeholder with an inline `Add payment method` CTA.
- Overview gates on the **invoices** loading/error state (it has no independent fetch).

## File map
```
views/dashboard/payments/
├─ PaymentsView.tsx           # page shell: tab state, modals, action handlers
├─ constants.tsx              # icons, formatCurrency/Date, status colors, tabs config
├─ components/
│  ├─ OverviewTab.tsx         # summary cards, plan card, recent invoices, spending bar
│  ├─ InvoicesTab.tsx         # DataTable of invoices + filter panel + row actions
│  ├─ PaymentMethodsTab.tsx   # card/bank tiles, set-default / remove
│  └─ RefundsTab.tsx          # summary cards + refund timeline
├─ dialogs/
│  ├─ InvoiceDetailModal.tsx  # invoice receipt view + print/download/send
│  ├─ RequestRefundModal.tsx  # refund request form
│  └─ AddPaymentMethodModal.tsx # add-card form
└─ main/
   ├─ usePaymentsData.ts      # fetch hook (invoices / refunds / payment methods)
   ├─ helpers.ts              # adaptApiInvoice / adaptMerchantRefund / adaptMerchantPaymentMethod / parseNewCardForm
   └─ components/
      ├─ TabNavigation.tsx    # pill tab bar
      ├─ TabContent.tsx       # per-tab render + loading/error/empty gating
      └─ FeedbackToast.tsx    # success toast
```

## Notes
- **Mixed live/mock state.** Refunds and payment methods are fully wired to live endpoints; invoices are live in the table and top-line totals but several Overview/filter surfaces still read `mockInvoices`/`mockOrders`. The `ProgressReportView` note calling Payments a "UI scaffold, no API wiring yet" is stale for the methods/refunds/invoices-list paths.
- **`adaptApiInvoice` always sets `status: 'paid'`** and mirrors `dueDate` from `created_at`, because the merchant invoice service tracks `print_status`, not a payment lifecycle. Pending/overdue live totals therefore read `$0`.
- **Refund creation is optimistic-only.** `handleRefundSubmit` appends to local state and never hits `POST /platform/merchant/orders/{orderId}/refunds` — there's a `TODO(api)` noting the form collects a mock string order id, and no "create refund by order reference" endpoint exists yet.
- **Invoice delete is wired but unused.** `handleDeleteSelectedInvoice` (→ `deleteInvoice`) is implemented and `void`-ed; the modal's `Send` and `Pay now` buttons are visual-only (`TODO(api)` for missing mark-paid/void endpoints).
- The plan card reads the session's plan block, which is refreshed on login and `/auth/me`; a plan change approved mid-session shows on the next refresh.
