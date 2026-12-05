import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Public account-deletion request (the form on /delete-account).
 *
 * Unauthenticated on purpose: the people who need it cannot sign in. The API
 * only records the request for an admin to verify; nothing is deleted here and
 * the response is the same whether or not an account exists for the email.
 */

export type DeletionAppType = 'customer' | 'driver' | 'merchant';
export type DeletionScope = 'all_data' | 'specific_data';

export interface DeletionRequestInput {
  full_name: string;
  email: string;
  phone: string;
  app_type: DeletionAppType;
  store: string;
  scope: DeletionScope;
  details: string;
  confirm: boolean;
  /** Honeypot: hidden from people, so it stays empty unless a bot fills it. */
  website: string;
}

export interface DeletionRequestReceipt {
  reference: string;
  message: string;
}

/** Thrown with the server's message and any per-field errors it returned. */
export class DeletionRequestError extends Error {
  fieldErrors: Record<string, string>;

  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.fieldErrors = fieldErrors;
  }
}

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export async function submitDeletionRequest(input: DeletionRequestInput): Promise<DeletionRequestReceipt> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/data-requests/deletion`,
    {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    { label: 'deletion-request post' },
  );
  const payload = await parseApiEnvelope<{ reference: string }>(response);

  if (!response.ok || !payload.success || !payload.data) {
    const fieldErrors: Record<string, string> = {};
    for (const [field, messages] of Object.entries(payload.errors ?? {})) {
      if (messages?.[0]) fieldErrors[field] = messages[0];
    }
    throw new DeletionRequestError(payload.message || '', fieldErrors);
  }

  return { reference: payload.data.reference, message: payload.message };
}
