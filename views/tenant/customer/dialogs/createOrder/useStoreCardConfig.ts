import { useEffect, useState } from 'react';
import { loadStoreCardConfig, type StoreCardConfig } from '../../../../../services/storeStripe';

const UNKNOWN: StoreCardConfig & { loaded: boolean } = { available: false, publishableKey: '', loaded: false };

/**
 * Whether the store takes card payments, read each time the wizard opens.
 * `loaded` is false until the answer lands, so the wizard can tell "not yet
 * known" from "not offered" and not drop a card draft's method too early.
 */
export const useStoreCardConfig = (show: boolean) => {
  const [config, setConfig] = useState(UNKNOWN);

  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    void loadStoreCardConfig().then((c) => {
      if (!cancelled) setConfig({ ...c, loaded: true });
    });
    return () => { cancelled = true; };
  }, [show]);

  return config;
};
