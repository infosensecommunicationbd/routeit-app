import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchWallet, WALLET_CHANGED_EVENT } from '../../../../../services/wallet';

export interface WalletBalance {
  /** Balance in major units. */
  balance: number;
  currency: string;
}

/**
 * The customer's wallet balance for the order wizard.
 *
 * Read each time the wizard opens and again whenever something changes the
 * wallet (an order paid from it, a top-up), so the "Balance" on the Wallet
 * option and the "after this order" figure on Review are never stale. A failed
 * read leaves `wallet` null: the wizard then shows the option as unavailable
 * rather than guessing a balance.
 */
export const useWalletBalance = (show: boolean) => {
  const [wallet, setWallet] = useState<WalletBalance | null>(null);
  const [loaded, setLoaded] = useState(false);
  const aliveRef = useRef(true);

  const reload = useCallback(() => {
    fetchWallet()
      .then((w) => {
        if (!aliveRef.current) return;
        setWallet({ balance: Number(w.balance) || 0, currency: w.currency });
        setLoaded(true);
      })
      .catch(() => {
        if (!aliveRef.current) return;
        setWallet(null);
        setLoaded(true);
      });
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  useEffect(() => {
    if (!show) return;
    setLoaded(false);
    reload();
  }, [show, reload]);

  useEffect(() => {
    if (!show) return;
    window.addEventListener(WALLET_CHANGED_EVENT, reload);
    return () => window.removeEventListener(WALLET_CHANGED_EVENT, reload);
  }, [show, reload]);

  return { wallet, walletLoaded: loaded, reloadWallet: reload };
};
