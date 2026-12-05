import type React from 'react';
import {
  emptyAddress,
  parseAddressString,
  type AddressData,
} from '../../../../../components/common/AddressFields';
import { MAX_DROPOFFS } from './constants';
import { catalogLineDetails, emptyDropoffStop } from './helpers';
import type { CustomerOrderItemDraft } from './publicTypes';
import type { DropoffStop, SavedAddressOption } from './types';
import type { CatalogPick } from '../../../../dashboard/orders/components/CatalogPickerModal';

interface ItemHandlersArgs {
  items: CustomerOrderItemDraft[];
  setItems: React.Dispatch<React.SetStateAction<CustomerOrderItemDraft[]>>;
}

export const createItemHandlers = ({ items, setItems }: ItemHandlersArgs) => ({
  updateItem: (index: number, field: keyof CustomerOrderItemDraft, value: string | number) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  },
  removeItem: (index: number) => {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  },
  /**
   * Add a line from the merchant catalog (the only way to add items now).
   * Picking a variant already in the cart bumps its quantity rather than
   * duplicating the row; otherwise the leading blank draft item is reused,
   * else a new row is appended. The `price` is a client preview only — the
   * backend re-derives the authoritative price from `product_variant_id`.
   */
  addCatalogItem: (pick: CatalogPick) => {
    const { product, variant } = pick;
    const variantSuffix = variant.name?.trim() ? ` · ${variant.name}` : '';
    const newRow: CustomerOrderItemDraft = {
      name: `${product.name}${variantSuffix}`,
      quantity: 1,
      price: Number(variant.price) || 0,
      product_id: product.id,
      product_variant_id: variant.id,
      sku: variant.sku,
      // Photo, stock on hand, and the variant's physical metrics (so the
      // package-details card can auto-fill weight + bounding-box dimensions
      // from the cart) — one derivation, shared with a reopened draft's lines.
      ...catalogLineDetails(product, variant),
    };
    setItems((prev) => {
      const existingIdx = prev.findIndex((it) => it.product_variant_id === variant.id);
      if (existingIdx >= 0) {
        // Picking it again adds one — unless that would pass what's on hand
        // (same rule as the merchant wizard; the API refuses overselling).
        const stock = variant.on_hand_quantity;
        return prev.map((it, i) =>
          i === existingIdx
            ? { ...it, quantity: typeof stock === 'number' && it.quantity + 1 > stock ? it.quantity : it.quantity + 1 }
            : it,
        );
      }
      const blankIdx = prev.findIndex((it) => !it.name.trim() && !it.product_variant_id);
      if (blankIdx >= 0) {
        return prev.map((it, i) => (i === blankIdx ? newRow : it));
      }
      return [...prev, newRow];
    });
  },
});

interface PickupHandlersArgs {
  savedAddresses: SavedAddressOption[];
  setPickupSavedId: React.Dispatch<React.SetStateAction<number | null>>;
  setPickupAddress: React.Dispatch<React.SetStateAction<AddressData>>;
  setPickupLat: React.Dispatch<React.SetStateAction<number | null>>;
  setPickupLng: React.Dispatch<React.SetStateAction<number | null>>;
}

export const createPickupHandlers = ({
  savedAddresses,
  setPickupSavedId,
  setPickupAddress,
  setPickupLat,
  setPickupLng,
}: PickupHandlersArgs) => ({
  selectPickupSaved: (id: number) => {
    const found = savedAddresses.find((s) => s.id === id);
    if (!found) return;
    setPickupSavedId(id);
    setPickupAddress(found.address);
    // Forward the saved address's pinned coordinates so the backend uses them
    // instead of re-geocoding the address text. Null (older rows without a pin)
    // falls through to the backend's country-biased geocode.
    setPickupLat(found.latitude);
    setPickupLng(found.longitude);
  },
  onUsePickupCustom: () => {
    setPickupSavedId(null);
    setPickupAddress(emptyAddress());
    setPickupLat(null);
    setPickupLng(null);
  },
});

interface DropoffHandlersArgs {
  dropoffs: DropoffStop[];
  savedAddresses: SavedAddressOption[];
  setDropoffs: React.Dispatch<React.SetStateAction<DropoffStop[]>>;
}

export const createDropoffHandlers = ({
  dropoffs,
  savedAddresses,
  setDropoffs,
}: DropoffHandlersArgs) => {
  const updateDropoff = (index: number, patch: Partial<DropoffStop>) => {
    setDropoffs((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };
  return {
    updateDropoff,
    selectDropoffSaved: (index: number, id: number) => {
      const found = savedAddresses.find((s) => s.id === id);
      if (!found) return;
      updateDropoff(index, {
        savedId: id,
        address: found.address,
        // Forward the saved pin coords (null for older rows → backend geocode).
        lat: found.latitude,
        lng: found.longitude,
      });
    },
    selectRecentDropoff: (index: number, raw: string) => {
      updateDropoff(index, {
        address: parseAddressString(raw),
        savedId: null,
        lat: null,
        lng: null,
      });
    },
    addDropoffStop: () => {
      if (dropoffs.length >= MAX_DROPOFFS) return;
      setDropoffs((prev) => [
        // Collapse all existing stops so the newly added one is the only
        // expanded card — keeps the section scannable when there are many.
        ...prev.map((s) => ({ ...s, expanded: false })),
        emptyDropoffStop(),
      ]);
    },
    removeDropoffStop: (index: number) => {
      // The first stop is required and can't be removed.
      if (index === 0 || dropoffs.length <= 1) return;
      setDropoffs((prev) => prev.filter((_, i) => i !== index));
    },
    moveDropoffStop: (index: number, direction: -1 | 1) => {
      setDropoffs((prev) => {
        const target = index + direction;
        if (target < 0 || target >= prev.length) return prev;
        const next = prev.slice();
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        return next;
      });
    },
    toggleDropoffExpanded: (index: number) => {
      setDropoffs((prev) => prev.map((s, i) => (i === index ? { ...s, expanded: !s.expanded } : s)));
    },
  };
};
