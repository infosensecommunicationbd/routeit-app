import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import type { OrderStatus } from './orderStatus';

/**
 * Parcel scanning: checking a scanned code against the orders on this account,
 * and reading back what has been scanned.
 *
 * A scan never changes an order. It answers "does this parcel belong here",
 * which is the question the warehouse is actually asking; marking something
 * delivered is the proof-of-delivery flow's job and has its own evidence
 * requirements.
 */

// ----- Types -----

export type ScanStage = 'pickup' | 'checkpoint' | 'delivery';
export type ScanFormat = 'qr' | 'barcode' | 'manual';

/**
 * Why a scan resolved the way it did.
 *
 * Only `not_found` is a miss. `ok` is a clean match, and `label_only` is a
 * label made by hand (real, but with no order behind it). The rest matched an
 * order and still deserve saying out loud — the right parcel at the wrong
 * moment is the thing a scanner exists to catch.
 */
export type ScanResult =
  | 'ok'
  | 'label_only'
  | 'not_found'
  | 'order_closed'
  | 'draft_order'
  | 'already_delivered'
  | 'already_picked_up'
  | 'already_scanned'
  | 'out_of_range';

export type ScanLocationMatch =
  | 'within_range'
  | 'outside_range_warning'
  | 'location_unavailable';

export interface ScanRecord {
  id: number;
  code: string;
  stage: ScanStage;
  format: ScanFormat;
  matched: boolean;
  result: ScanResult;
  message: string | null;
  order_id: number | null;
  /** The order the code belongs to, as stored ("#abc-0012"). */
  order_number?: string | null;
  /** The label the code was read off, when it came off one. */
  label_number?: string | null;
  /** Name of the team member who scanned. */
  scanned_by?: string | null;
  /** Metres from the delivery address, when both points were known. */
  distance_from_dropoff_m: number | null;
  location_match: ScanLocationMatch | null;
  scanned_at: string | null;
}

export interface ScannedOrder {
  id: number;
  order_number: string;
  status: OrderStatus;
  /** The order is in the archive. */
  archived?: boolean;
  customer_name: string | null;
  customer_phone?: string | null;
  dropoff_address: string | null;
  driver_name?: string | null;
  item_count?: number;
  store_pickup?: boolean;
  created_at: string | null;
}

/** The label a code was read off. The only thing matched for a hand-made label. */
export interface ScannedLabel {
  id: number;
  label_number: string;
  tracking_code: string;
  source: 'order' | 'manual';
  order_reference: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  dropoff_address: string | null;
  print_status: 'printed' | 'not_printed';
  in_trash: boolean;
}

export interface ScanVerification {
  scan: ScanRecord;
  matched: boolean;
  result: ScanResult;
  message: string;
  /** Null when nothing matched, and for a label made by hand. */
  order: ScannedOrder | null;
  label?: ScannedLabel | null;
  /** When this parcel last matched at the same stage, if it ever did. */
  previous_scan_at?: string | null;
}

export interface ScanContext {
  stage?: ScanStage;
  format?: ScanFormat;
  latitude?: number | null;
  longitude?: number | null;
  accuracy_m?: number | null;
}

// ----- Internals -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

async function authorizedRequest<T>(
  method: string,
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;

  const init: RequestInit = { method, headers };
  if (body) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    init,
    { label: `scanning ${method.toLowerCase()} ${path}` },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

// ----- Exported API functions -----

/**
 * Check one scanned code.
 *
 * A code that matches nothing resolves rather than throwing — "not on this
 * account" is an answer, and the picker needs to see it on screen as fast as
 * a match. Only a transport or auth failure rejects.
 */
export async function verifyScan(code: string, context: ScanContext = {}): Promise<ScanVerification> {
  return authorizedRequest<ScanVerification>('POST', '/platform/merchant/scans/verify', {
    code,
    stage: context.stage ?? 'checkpoint',
    format: context.format ?? 'manual',
    latitude: context.latitude ?? null,
    longitude: context.longitude ?? null,
    accuracy_m: context.accuracy_m ?? null,
  });
}

/** Recent scans on this account, newest first. `orderId` keeps one order's. */
export async function fetchScanLog(limit = 100, orderId?: number): Promise<ScanRecord[]> {
  const query = new URLSearchParams({ limit: String(limit) });
  if (orderId !== undefined) query.set('order_id', String(orderId));
  const data = await authorizedRequest<{ scans: ScanRecord[] }>(
    'GET',
    `/platform/merchant/scans?${query.toString()}`,
  );
  return Array.isArray(data.scans) ? data.scans : [];
}

/**
 * The device's position, if it will give one up quickly.
 *
 * Resolves to null rather than rejecting on every failure path — denial, no
 * hardware, timeout. Location makes a delivery scan more useful; it must never
 * be the reason a parcel cannot be scanned, so the caller gets null and
 * carries on.
 */
export function tryGetPosition(timeoutMs = 4000): Promise<GeolocationPosition | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: GeolocationPosition | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    // Belt and braces: some browsers never fire either callback when a
    // permission prompt is dismissed rather than answered.
    const timer = window.setTimeout(() => finish(null), timeoutMs);

    navigator.geolocation.getCurrentPosition(
      (position) => { window.clearTimeout(timer); finish(position); },
      () => { window.clearTimeout(timer); finish(null); },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 },
    );
  });
}
