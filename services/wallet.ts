import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

// ----- Types -----
//
// Mirrors the shape returned by the routeit-api Wallet domain:
//   GET    /api/customer/wallet                      → { wallet }
//   POST   /api/customer/wallet/top-up               → { wallet }
//   POST   /api/customer/wallet/redeem-promo         → { wallet, transaction, promo, credited_cents }
//   GET    /api/customer/payment-methods             → { payment_methods }
//   POST   /api/customer/payment-methods             → { payment_method }
//   DELETE /api/customer/payment-methods/{id}        → { success: true }
//   POST   /api/customer/payment-methods/{id}/set-default → { payment_method }
//
// Money: request bodies use major units (e.g. 25.00). Responses include
// both `balance` (major, decimal) and `balance_cents` (int) for callers
// that want to avoid floating-point math. Transaction `amount` is in
// major units as well.

export type WalletTransactionType =
  | 'top_up'
  | 'order_payment'
  | 'refund'
  | 'cashback'
  | 'promo'
  | 'withdrawal';

export type WalletTransactionStatus = 'completed' | 'pending' | 'failed';

export interface WalletTransaction {
  id: number | string;
  type: WalletTransactionType;
  /** Display label — e.g. "Wallet top-up", "Order #ABC-1024 — Express". */
  description: string;
  /** ISO 8601 timestamp. */
  date: string;
  /** Major units. Positive = credit to the wallet, negative = debit. */
  amount: number;
  status: WalletTransactionStatus;
  /** Linked order number, when the transaction was triggered by an order. */
  orderNumber?: string | null;
  /** Display label for the payment source — e.g. "Visa •• 4242",
   *  "Wallet balance". */
  method?: string | null;
}

export interface WalletState {
  id: number;
  /** Balance in major units (decimal). */
  balance: number;
  /** Balance in cents (integer) — handy when avoiding float math. */
  balance_cents: number;
  /** ISO currency code, e.g. "USD". */
  currency: string;
  /** ISO 8601 timestamp of the last balance change — surfaced as the
   *  "Updated …" line on the wallet card. Backend emits it via formatWallet. */
  updated_at?: string | null;
  /** Cents spent (order payments) in the current tenant-tz month, summed
   *  over ALL ledger rows server-side — not the truncated transaction tail.
   *  Feeds the "This month spent" tile. */
  spent_this_month_cents?: number;
  /** Cents topped up in the current tenant-tz month, summed over ALL ledger
   *  rows server-side. Feeds the "This month topped up" tile. */
  topped_up_this_month_cents?: number;
  transactions: WalletTransaction[];
}

export interface SavedPaymentMethod {
  id: number | string;
  brand: string;
  last4: string;
  exp_month: number | null;
  exp_year: number | null;
  holder_name: string;
  is_default: boolean;
}

export interface PromoSummary {
  id?: number | string;
  code: string;
  /** Major units. The amount the promo credited to the wallet. */
  amount?: number;
  /** ISO 8601 expiry timestamp, when the promo carries one. */
  expires_at?: string | null;
}

export interface RedeemPromoResult {
  wallet: WalletState;
  transaction: WalletTransaction;
  promo: PromoSummary;
  /** Integer cents credited — preferred over `transaction.amount` to
   *  avoid float drift when surfacing "$X.XX credited" toasts. */
  credited_cents: number;
}

export interface AddPaymentMethodPayload {
  brand: string;
  last4: string;
  exp_month: number;
  exp_year: number;
  holder_name: string;
  is_default?: boolean;
}

// ----- Internal helpers -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function getToken(): string {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return session.token;
}

function authHeaders(token: string, extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
    ...extra,
  };
  const tenantDomain = getAuthSession()?.tenant?.domain;
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;
  return headers;
}

function formatEnvelopeError(payload: { message?: string; errors?: Record<string, string[]> }): string {
  const errors = payload.errors;
  if (errors && typeof errors === 'object') {
    const firstField = Object.keys(errors)[0];
    const firstMessage = firstField ? errors[firstField]?.[0] : null;
    if (firstMessage) {
      const label = firstField.includes('.') ? ` [${firstField}]` : '';
      return `${firstMessage}${label}`;
    }
  }
  return payload.message || 'Request failed';
}

async function authorizedGet<T>(path: string, token: string): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: authHeaders(token),
  }, { label: `wallet get ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(formatEnvelopeError(payload));
  }
  return payload.data;
}

async function authorizedPost<T>(path: string, token: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `wallet post ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(formatEnvelopeError(payload));
  }
  return payload.data;
}

async function authorizedDelete(path: string, token: string): Promise<void> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  }, { label: `wallet delete ${path}` });
  const payload = await parseApiEnvelope<unknown>(response);
  if (!response.ok || !payload.success) {
    throw new Error(formatEnvelopeError(payload));
  }
}

// ----- Internal: boundary normalization -----
//
// The backend (WalletService::formatTransaction) emits the timestamp as
// `created_at` and nests the linked order number inside `metadata.order_number`.
// The frontend consumes `tx.date` and `tx.orderNumber`, so remap once here at
// the API boundary — keeping every downstream consumer unchanged. The backend
// has no `method` string (only `metadata.payment_method_id`), so leave it null.
// Exported so the merchant-side customer wallet fetcher (services/customers.ts)
// can apply the identical boundary normalization to the same payload shape.
export function normalizeWalletTransaction(tx: WalletTransaction): WalletTransaction {
  const raw = tx as WalletTransaction & {
    created_at?: string;
    metadata?: { order_number?: string | null } | null;
  };
  return {
    ...tx,
    date: tx.date ?? raw.created_at ?? '',
    orderNumber: raw.metadata?.order_number ?? tx.orderNumber ?? null,
    method: tx.method ?? null,
  };
}

// ----- Exported API functions -----

/**
 * Fired whenever something moves money in or out of the customer's wallet
 * (an order paid from it, a cancelled one handing the money back). Screens
 * that show the balance listen and read it again, so the figure never stays
 * stale after the order wizard or an order page changed it.
 */
export const WALLET_CHANGED_EVENT = 'routeit:wallet-changed';

export function notifyWalletChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(WALLET_CHANGED_EVENT));
}

export async function fetchWallet(): Promise<WalletState> {
  const token = getToken();
  const data = await authorizedGet<{ wallet: WalletState }>('/customer/wallet', token);
  const wallet = data.wallet;
  return {
    ...wallet,
    transactions: (wallet.transactions ?? []).map(normalizeWalletTransaction),
  };
}

/**
 * Step 1 of a real top-up: ask the backend to create a Stripe PaymentIntent for
 * `amount` (major units). Returns the `client_secret` the Stripe Payment Element
 * confirms against. No balance moves yet — the wallet is only credited after the
 * card is actually charged (see `confirmTopUp`). Replaces the old mint endpoint.
 */
export async function createTopUpIntent(amount: number): Promise<{ client_secret: string; payment_intent_id: string }> {
  const token = getToken();
  return authorizedPost<{ client_secret: string; payment_intent_id: string }>(
    '/customer/wallet/top-up/intent',
    token,
    { amount },
  );
}

/**
 * Step 2: after the Payment Element reports the charge succeeded, confirm with
 * the backend so it verifies the intent server-side and credits the wallet
 * (idempotent — the webhook may also credit; whichever lands first wins).
 * Returns the updated wallet.
 */
export async function confirmTopUp(paymentIntentId: string): Promise<WalletState> {
  const token = getToken();
  const data = await authorizedPost<{ wallet: WalletState }>(
    '/customer/wallet/top-up/confirm',
    token,
    { payment_intent_id: paymentIntentId },
  );
  return {
    ...data.wallet,
    transactions: (data.wallet.transactions ?? []).map(normalizeWalletTransaction),
  };
}

export async function redeemPromoCode(code: string): Promise<RedeemPromoResult> {
  const token = getToken();
  const result = await authorizedPost<RedeemPromoResult>('/customer/wallet/redeem-promo', token, { code });
  return {
    ...result,
    transaction: normalizeWalletTransaction(result.transaction),
    wallet: {
      ...result.wallet,
      transactions: (result.wallet.transactions ?? []).map(normalizeWalletTransaction),
    },
  };
}

export async function fetchPaymentMethods(): Promise<SavedPaymentMethod[]> {
  const token = getToken();
  const data = await authorizedGet<{ payment_methods: SavedPaymentMethod[] }>(
    '/customer/payment-methods',
    token,
  );
  return data.payment_methods;
}

export async function addPaymentMethod(payload: AddPaymentMethodPayload): Promise<SavedPaymentMethod> {
  const token = getToken();
  const data = await authorizedPost<{ payment_method: SavedPaymentMethod }>(
    '/customer/payment-methods',
    token,
    payload as unknown as Record<string, unknown>,
  );
  return data.payment_method;
}

export async function deletePaymentMethod(id: number | string): Promise<void> {
  const token = getToken();
  await authorizedDelete(`/customer/payment-methods/${encodeURIComponent(String(id))}`, token);
}

export async function setDefaultPaymentMethod(id: number | string): Promise<SavedPaymentMethod> {
  const token = getToken();
  const data = await authorizedPost<{ payment_method: SavedPaymentMethod }>(
    `/customer/payment-methods/${encodeURIComponent(String(id))}/set-default`,
    token,
    {},
  );
  return data.payment_method;
}
