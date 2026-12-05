import { useEffect, useMemo, useState } from 'react';
import { fetchPickupBranches, type CoveringBranch } from '../../../../../services/orders';

interface Args {
  show: boolean;
}

/**
 * Loads every active branch the customer can order from and holds the branch
 * chosen up front on the opening screen. The pick is the FIXED pickup origin for
 * the order (both takeaway and store pickup): the backend treats
 * `pickup_location_id` as authoritative and bills the delivery leg from the
 * branch's own coordinates, so the customer's pickup section is locked to it.
 *
 * The FIRST active branch is auto-selected so the wizard opens straight on the
 * items step (there is no separate branch-picker screen). Multi-branch merchants
 * let the customer switch stores from the "Pickup location" dropdown on the
 * Delivery step — the pickup stays read-only either way. A merchant with no
 * branch records yields an empty list — the caller falls back to the legacy
 * editable pickup and lets the backend auto-resolve the nearest branch.
 */
export const useBranchSelection = ({ show }: Args) => {
  const [branches, setBranches] = useState<CoveringBranch[]>([]);
  const [branchesLoaded, setBranchesLoaded] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);

  useEffect(() => {
    if (!show) {
      // Reset on close so a reopened wizard re-picks a branch from scratch.
      setSelectedBranchId(null);
      setBranchesLoaded(false);
      return;
    }
    let cancelled = false;
    fetchPickupBranches()
      .then((list) => {
        if (cancelled) return;
        setBranches(list);
        setBranchesLoaded(true);
        // Auto-select the first branch so the wizard opens on items — there is
        // no up-front branch-picker screen anymore. Multi-branch customers
        // re-pick from the Delivery-step "Pickup location" dropdown. A branch
        // chosen before the list arrived (a reopened draft's own) is kept
        // when it is still one of them.
        setSelectedBranchId((current) => (
          current != null && list.some((b) => b.id === current) ? current : list[0]?.id ?? null
        ));
      })
      .catch(() => {
        if (cancelled) return;
        setBranches([]);
        setBranchesLoaded(true);
        setSelectedBranchId(null);
      });
    return () => { cancelled = true; };
  }, [show]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) ?? null,
    [branches, selectedBranchId],
  );

  return { branches, branchesLoaded, selectedBranchId, setSelectedBranchId, selectedBranch };
};
