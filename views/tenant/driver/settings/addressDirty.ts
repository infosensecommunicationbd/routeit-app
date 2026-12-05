import type { AddressInputValue } from '../../../../components/common/AddressInput';

/**
 * Whether the home address form differs from what was last loaded or saved.
 *
 * Raw `!==` on every field read a freshly loaded address as "edited": the
 * address picker rewrites parts of the value as it settles (it resolves names
 * to world-table ids, trims, and re-reads coordinates at a different
 * precision), so the live value never matched the snapshot taken from the
 * server payload. This compares meaning instead: text ignoring case and
 * surrounding / repeated spaces, coordinates at ~1 m, and the place names —
 * the ids are derived from those names, so they are not compared themselves.
 */

const text = (value: string | null | undefined): string =>
  (value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

const coordinate = (value: number | null | undefined): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 1e5) / 1e5 : null;

export function isHomeAddressDirty(
  snapshot: AddressInputValue | null,
  current: AddressInputValue,
): boolean {
  if (!snapshot) return false;
  return (
    text(snapshot.street) !== text(current.street) ||
    coordinate(snapshot.latitude) !== coordinate(current.latitude) ||
    coordinate(snapshot.longitude) !== coordinate(current.longitude) ||
    text(snapshot.city) !== text(current.city) ||
    text(snapshot.state) !== text(current.state) ||
    text(snapshot.country) !== text(current.country) ||
    text(snapshot.postalCode) !== text(current.postalCode)
  );
}

/**
 * The baseline after the address value changes. Before the person has touched
 * anything (`userTouched` false) a change is the address picker settling on its
 * own, so the baseline follows it; once they have, the baseline stays put so
 * their edits show as unsaved. With no baseline yet, there is nothing to keep.
 */
export function nextHomeAddressBaseline(
  snapshot: AddressInputValue | null,
  next: AddressInputValue,
  userTouched: boolean,
): AddressInputValue | null {
  if (!snapshot) return snapshot;
  return userTouched ? snapshot : { ...next };
}
