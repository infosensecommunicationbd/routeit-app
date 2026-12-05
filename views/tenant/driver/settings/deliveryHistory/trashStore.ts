/**
 * Per-driver client-side trash for the Delivery history page. "Deleting" a
 * history row is a personal view preference - it must NEVER touch the real
 * order - so the state lives in localStorage keyed by the signed-in driver,
 * mirroring the scoped-key pattern in utils/dashboardDarkMode.ts.
 *
 * State shape:
 *   { trashed: { [orderId]: trashedAtISO }, purged: number[] }
 * - trashed: rows the driver moved to Trash (restorable for 10 days).
 * - purged:  rows permanently removed (never shown again, even though the
 *            order still comes back from the API).
 * Trashed rows older than 10 days are auto-moved to `purged` on read.
 */
import { getAuthSession } from '../../../../../services/auth';

export const TRASH_RETENTION_DAYS = 10;
const DAY_MS = 86_400_000;

interface StoredTrash {
  trashed: Record<string, string>;
  purged: number[];
}

function storageKey(): string {
  const uid = getAuthSession()?.user?.id ?? 'anon';
  return `routeit_driver_delivery_trash__${uid}`;
}

function read(): StoredTrash {
  if (typeof window === 'undefined') return { trashed: {}, purged: [] };
  try {
    const raw = window.localStorage.getItem(storageKey());
    if (!raw) return { trashed: {}, purged: [] };
    const parsed = JSON.parse(raw);
    return {
      trashed: parsed && typeof parsed.trashed === 'object' && parsed.trashed ? parsed.trashed : {},
      purged: Array.isArray(parsed?.purged) ? parsed.purged.map((n: unknown) => Number(n)).filter(Number.isFinite) : [],
    };
  } catch {
    return { trashed: {}, purged: [] };
  }
}

function write(state: StoredTrash): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(), JSON.stringify(state));
  } catch {
    /* quota / private mode - non-fatal, the view just won't persist */
  }
}

export interface TrashSnapshot {
  /** orderId -> ISO timestamp it was trashed. */
  trashedAt: Record<number, string>;
  /** orderIds permanently removed. */
  purged: Set<number>;
}

/**
 * Read the trash state, auto-expiring anything that has sat in Trash for >= 10
 * days (moved to `purged` so it never reappears). This is the "automatic
 * permanent delete after 10 days" - it runs on every page load.
 */
export function loadTrash(): TrashSnapshot {
  const stored = read();
  const now = Date.now();
  const trashedAt: Record<number, string> = {};
  const purged = new Set<number>(stored.purged);
  let changed = false;

  for (const [idStr, at] of Object.entries(stored.trashed)) {
    const id = Number(idStr);
    if (!Number.isFinite(id)) continue;
    const ageDays = (now - new Date(at).getTime()) / DAY_MS;
    if (ageDays >= TRASH_RETENTION_DAYS) {
      purged.add(id);
      changed = true;
    } else {
      trashedAt[id] = at;
    }
  }

  if (changed) {
    write({ trashed: trashedAt as unknown as Record<string, string>, purged: [...purged] });
  }
  return { trashedAt, purged };
}

export function addToTrash(id: number): void {
  const state = read();
  if (!state.trashed[id]) {
    state.trashed[id] = new Date().toISOString();
    write(state);
  }
}

export function restoreFromTrash(id: number): void {
  const state = read();
  if (state.trashed[id]) {
    delete state.trashed[id];
    write(state);
  }
}

export function permanentlyDelete(id: number): void {
  const state = read();
  delete state.trashed[id];
  if (!state.purged.includes(id)) state.purged.push(id);
  write(state);
}

/** Whole days left before a trashed row is auto-purged (0..10). */
export function daysRemaining(trashedAtIso: string): number {
  const ageDays = (Date.now() - new Date(trashedAtIso).getTime()) / DAY_MS;
  return Math.max(0, Math.ceil(TRASH_RETENTION_DAYS - ageDays));
}
