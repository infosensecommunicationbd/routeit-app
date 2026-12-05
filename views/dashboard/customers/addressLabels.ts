/**
 * Address-label uniqueness for a customer's address book.
 *
 * A label is how a human tells one saved address from another — it is what the
 * order wizard's address picker, the customer's own "My addresses" page, and
 * the delivery confirmation all show. Two addresses both called "Home" make
 * every one of those surfaces ambiguous, and the merchant creating them is the
 * one person who can still tell them apart.
 *
 * Nothing stopped it before: every new draft row starts life labelled "Home"
 * (see `newAddress` / `emptyAddressDraft`), so adding a second address and
 * filling it in produced a duplicate by default rather than by mistake.
 *
 * Shared by the Add customer modal and the customer edit page so both enforce
 * the identical rule — comparison is trimmed and case-insensitive, since "home"
 * and "Home" are the same label to a reader.
 */

export const DUPLICATE_ADDRESS_LABEL_MESSAGE =
  'This label is already used by another address. Pick a different one.';

/** Normalized form used for comparison. Empty string means "no label yet", which
 *  never conflicts — an unlabelled draft isn't a duplicate of anything. */
export const normalizeAddressLabel = (label: string): string => label.trim().toLowerCase();

export interface LabelledAddressRow {
  /** Stable row key, used to key the returned error map. */
  key: string;
  /** Resolved display label (custom text already applied). */
  label: string;
}

/**
 * Flag every row whose label repeats one that appeared earlier in the list.
 *
 * Only the later occurrences are flagged, never the first: the merchant keeps
 * the address they labelled first and renames the collision, which is both the
 * smaller edit and the one that matches what they were doing.
 *
 * Pass only rows that will actually be saved. A blank draft row still carries
 * the default "Home" label, and flagging it would show an error against a row
 * the merchant has not typed into yet.
 */
export function findDuplicateAddressLabels(
  rows: LabelledAddressRow[],
): Record<string, string> {
  const seen = new Set<string>();
  const errors: Record<string, string> = {};

  for (const row of rows) {
    const normalized = normalizeAddressLabel(row.label);
    if (!normalized) continue;
    if (seen.has(normalized)) {
      errors[row.key] = DUPLICATE_ADDRESS_LABEL_MESSAGE;
    } else {
      seen.add(normalized);
    }
  }

  return errors;
}

/**
 * Single-row variant for surfaces that save one address at a time (the edit
 * page): true when `label` collides with any of `otherLabels`.
 */
export function isDuplicateAddressLabel(label: string, otherLabels: string[]): boolean {
  const normalized = normalizeAddressLabel(label);
  if (!normalized) return false;
  return otherLabels.some((other) => normalizeAddressLabel(other) === normalized);
}
