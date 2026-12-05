import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDriverOrders, type DriverOrder } from '../../../../../services/driverApp';
import {
  addToTrash,
  daysRemaining,
  loadTrash,
  permanentlyDelete,
  restoreFromTrash,
} from './trashStore';

export interface TrashedDelivery {
  order: DriverOrder;
  trashedAt: string;
  daysLeft: number;
}

export interface UseDeliveryHistory {
  loading: boolean;
  activeOrders: DriverOrder[];
  trashedOrders: TrashedDelivery[];
  moveToTrash: (id: number) => void;
  restore: (id: number) => void;
  purge: (id: number) => void;
}

export function useDeliveryHistory(): UseDeliveryHistory {
  const [orders, setOrders] = useState<DriverOrder[]>([]);
  const [loading, setLoading] = useState(true);
  // Bump to re-derive the active/trash split after a trash mutation.
  const [trashVersion, setTrashVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const completed = await fetchDriverOrders('completed');
        if (cancelled) return;
        setOrders(completed);
      } catch {
        if (cancelled) return;
        setOrders([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Re-reading also runs the 10-day auto-purge in loadTrash().
  const trash = useMemo(() => loadTrash(), [trashVersion, orders]);

  const activeOrders = useMemo(
    () => orders.filter((o) => !trash.trashedAt[o.id] && !trash.purged.has(o.id)),
    [orders, trash],
  );

  const trashedOrders = useMemo<TrashedDelivery[]>(
    () => orders
      .filter((o) => trash.trashedAt[o.id])
      .map((o) => ({ order: o, trashedAt: trash.trashedAt[o.id], daysLeft: daysRemaining(trash.trashedAt[o.id]) }))
      .sort((a, b) => b.trashedAt.localeCompare(a.trashedAt)),
    [orders, trash],
  );

  const moveToTrash = useCallback((id: number) => { addToTrash(id); setTrashVersion((v) => v + 1); }, []);
  const restore = useCallback((id: number) => { restoreFromTrash(id); setTrashVersion((v) => v + 1); }, []);
  const purge = useCallback((id: number) => { permanentlyDelete(id); setTrashVersion((v) => v + 1); }, []);

  return { loading, activeOrders, trashedOrders, moveToTrash, restore, purge };
}
