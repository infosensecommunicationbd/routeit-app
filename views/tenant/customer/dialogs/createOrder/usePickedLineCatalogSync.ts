import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchCustomerCatalogProducts } from '../../../../../services/inventory';
import { withCatalogDetails, withFreshStock } from './helpers';
import type { CustomerOrderItemDraft } from './publicTypes';

interface Args {
  show: boolean;
  /** Branch the order ships from — the store whose stock the lines are held
   *  to. Null (a merchant with no branch records) reads the default store. */
  branchId: number | null;
  items: CustomerOrderItemDraft[];
  setItems: React.Dispatch<React.SetStateAction<CustomerOrderItemDraft[]>>;
}

/**
 * Keeps the picked lines in step with the store being ordered from.
 *
 * A line is stamped with its stock when it is picked, from a catalog read for
 * the branch selected at that moment. That figure goes stale in three ways,
 * and each one re-reads the catalog for the CURRENT branch here:
 *
 *  - the customer switches store — every limit on screen belonged to the
 *    other branch;
 *  - a saved draft is reopened — its lines carry no stock (or photo, or
 *    weight) at all until the catalog is read;
 *  - the API refuses the order for stock — the caller asks for a refresh.
 *
 * Quantities are never changed: a line that now exceeds its limit says so and
 * holds the Items step, so the customer sees what changed. Nothing is read
 * while the cart has no catalog lines.
 */
export const usePickedLineCatalogSync = ({ show, branchId, items, setItems }: Args) => {
  // The effect is keyed on the branch and the refresh counter only — picking
  // another item must not re-read the catalog (a fresh pick already carries
  // this branch's stock) — so the lines are read through a ref.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!show) return;
    if (!itemsRef.current.some((item) => item.product_variant_id != null)) return;
    let cancelled = false;
    fetchCustomerCatalogProducts({ per_page: 100, location_id: branchId })
      .then(({ products }) => {
        if (cancelled) return;
        setItems((prev) => withFreshStock(withCatalogDetails(prev, products), products));
      })
      .catch(() => {
        // The lines keep the figures they have; the API still refuses an
        // oversold order, and that refusal asks for another refresh.
      });
    return () => { cancelled = true; };
    // setItems is a stable useState setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, branchId, revision]);

  /** Read the catalog again for the current branch and refresh the lines. */
  const refreshPickedLines = useCallback(() => setRevision((n) => n + 1), []);

  return { refreshPickedLines };
};
