import { useState } from 'react';
import { formatAddressString, parseAddressString } from '../../../../components/common/AddressFields';
import type { AddressInputValue } from '../../../../components/common/AddressInput';
import { toUsablePoint } from '../../../../utils/coordinates';

interface DraftLike {
  address: string;
  coordinates?: { lat: number; lng: number } | null;
}

/**
 * The structured address of the location being edited.
 *
 * A location stores one flattened line ("street, city, state, postal,
 * country"). The edit form used to re-parse that line on EVERY render, and the
 * parse is positional — so a comma typed into the address box ("…Avenue,
 * tangail") shifted every part along and the half-typed text landed in the
 * Country / State / City dropdowns. Now the line is parsed once, when editing
 * starts, and the form edits the structured value from then on. The flattened
 * line is still written back to the draft for the existing save path, but is
 * never read back while editing. Coordinates keep coming from the draft, which
 * the background geocode may still update.
 */
export function useLocationDraftAddress<T extends DraftLike>(
  editingLocationId: string | null,
  draft: T | null,
  setDraft: React.Dispatch<React.SetStateAction<T | null>>,
) {
  const [edited, setEdited] = useState<{ id: string; value: AddressInputValue } | null>(null);

  const structured = edited && edited.id === editingLocationId
    ? edited.value
    : { ...parseAddressString(draft?.address || ''), latitude: null, longitude: null };

  const value: AddressInputValue = {
    ...structured,
    latitude: draft?.coordinates?.lat ?? null,
    longitude: draft?.coordinates?.lng ?? null,
  };

  const onChange = (next: AddressInputValue) => {
    if (!editingLocationId) return;
    setEdited({ id: editingLocationId, value: next });
    const formatted = formatAddressString(next) || next.street;
    setDraft((prev) => (prev
      ? { ...prev, address: formatted, coordinates: toUsablePoint(next.latitude, next.longitude) }
      : prev));
  };

  return { value, onChange };
}
