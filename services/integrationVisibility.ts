import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Which not-yet-working integrations the platform currently shows.
 *
 * The API owns the list of switches (keys, labels, descriptions); this reader
 * only asks the public endpoint for `{ key: boolean }` pairs. Every key is
 * treated as HIDDEN until the answer arrives and again if the request fails,
 * so a slow or broken response can never show something that does not work.
 *
 * The answer is loaded once per page load and shared by every component that
 * asks; `refreshIntegrationVisibility()` reloads it (the admin page calls it
 * after saving so the sidebar updates without a refresh).
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export type IntegrationVisibilityMap = Record<string, boolean>;

export interface IntegrationVisibilityState {
  /** False until the first request has finished, whether it worked or not. */
  loaded: boolean;
  switches: IntegrationVisibilityMap;
}

const EMPTY: IntegrationVisibilityMap = Object.freeze({}) as IntegrationVisibilityMap;

let state: IntegrationVisibilityState = { loaded: false, switches: EMPTY };
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: IntegrationVisibilityState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Keep only real booleans; anything else is treated as hidden. */
function onlyBooleans(raw: unknown): IntegrationVisibilityMap {
  const out: IntegrationVisibilityMap = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw as Record<string, unknown>).forEach(([key, value]) => {
      out[key] = value === true;
    });
  }
  return out;
}

async function request(): Promise<void> {
  try {
    const response = await fetchWithDiagnostics(
      `${API_BASE_URL}/platform/integration-visibility`,
      { method: 'GET', headers: { Accept: 'application/json' } },
      { label: 'integration visibility' },
    );
    const envelope = await parseApiEnvelope<IntegrationVisibilityMap>(response);
    if (!response.ok || !envelope.success) throw new Error(envelope.message || 'Request failed');
    publish({ loaded: true, switches: onlyBooleans(envelope.data) });
  } catch {
    publish({ loaded: true, switches: EMPTY });
  }
}

/** Load the switches once; later callers reuse the same request. */
export function loadIntegrationVisibility(): Promise<void> {
  if (state.loaded) return Promise.resolve();
  if (!inflight) inflight = request().finally(() => { inflight = null; });
  return inflight;
}

/** Ask the API again (after an admin changes a switch). */
export function refreshIntegrationVisibility(): Promise<void> {
  inflight = request().finally(() => { inflight = null; });
  return inflight;
}

export function getIntegrationVisibility(): IntegrationVisibilityState {
  return state;
}

export function subscribeIntegrationVisibility(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** True only when the switch is known and on. */
export function isIntegrationVisible(switches: IntegrationVisibilityMap, key: string): boolean {
  return switches[key] === true;
}

/** Test helper: forget what was loaded. */
export function resetIntegrationVisibilityForTests(): void {
  inflight = null;
  state = { loaded: false, switches: EMPTY };
}
