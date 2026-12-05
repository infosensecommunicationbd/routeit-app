import type React from 'react';
import { useEffect, useRef } from 'react';
import { fetchAddresses } from '../../../../../services/addresses';
import { fetchPaymentMethods, type SavedPaymentMethod } from '../../../../../services/wallet';
import type { CustomerPaymentMethod } from '../../orderData';
import { apiToOption } from './helpers';
import { isPaymentMethodOffered } from './paymentOptions';
import type { SavedAddressOption } from './types';

interface Args {
  show: boolean;
  setSavedAddresses: React.Dispatch<React.SetStateAction<SavedAddressOption[]>>;
  setAddressesLoaded: React.Dispatch<React.SetStateAction<boolean>>;
  setSavedCards: React.Dispatch<React.SetStateAction<SavedPaymentMethod[]>>;
  setSelectedCardId: React.Dispatch<React.SetStateAction<number | string | null>>;
  setPaymentMethod: React.Dispatch<React.SetStateAction<CustomerPaymentMethod>>;
  /** Flipped on once the saved-cards read has settled (with cards, with none,
   *  or failed), so the wizard can tell "no card on file" from "not known
   *  yet". */
  setCardsLoaded?: React.Dispatch<React.SetStateAction<boolean>>;
  /** Called once per open with the customer's default saved address (or the
   *  first one when none is flagged default), so the wizard can pre-fill the
   *  drop off. Not called when the customer has no saved addresses. */
  onDefaultAddress?: (option: SavedAddressOption) => void;
  /** False while a saved draft is being edited: the draft's own address and
   *  payment choice stand, so neither the default address nor the default
   *  card is put in over them. Defaults to true (a new order). */
  preselectDefaults?: boolean;
}

/**
 * Loads saved addresses + saved payment methods from the backend each time the
 * modal becomes visible. Saved addresses feed the DROPOFF pickers; the pickup is
 * now locked to the branch chosen up front (see `useBranchSelection`), so this
 * hook no longer sets a default pickup. Pre-selects the default saved address
 * (via `onDefaultAddress`) and the default saved card.
 * Silently falls through to the manual-entry surfaces when either endpoint
 * errors (no wallet provisioned yet, 404, offline) so checkout never blocks.
 */
export const useOrderModalData = ({
  show,
  setSavedAddresses,
  setAddressesLoaded,
  setSavedCards,
  setSelectedCardId,
  setPaymentMethod,
  setCardsLoaded,
  onDefaultAddress,
  preselectDefaults = true,
}: Args) => {
  // The effects below are keyed on `show` alone, so they'd otherwise capture the
  // callback from the render that opened the modal. A ref keeps the latest one
  // reachable without re-running the fetch.
  const onDefaultAddressRef = useRef(onDefaultAddress);
  onDefaultAddressRef.current = onDefaultAddress;
  const preselectDefaultsRef = useRef(preselectDefaults);
  preselectDefaultsRef.current = preselectDefaults;

  // Load saved addresses (for the dropoff pickers). Pickup is branch-locked, so
  // no default pickup is set here.
  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    fetchAddresses()
      .then(({ addresses }) => {
        if (cancelled) return;
        const options = addresses.map(apiToOption);
        setSavedAddresses(options);
        setAddressesLoaded(true);
        // Hand the customer's default address (falling back to the first saved
        // one) to the wizard so the drop off starts pre-filled instead of
        // showing an empty stop under a dropdown that already reads "Home".
        const preferred = options.find((o) => o.isDefault) ?? options[0];
        if (preferred && preselectDefaultsRef.current) onDefaultAddressRef.current?.(preferred);
      })
      .catch(() => {
        if (cancelled) return;
        setSavedAddresses([]);
        setAddressesLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [show]);

  // Load saved payment methods from the wallet endpoint so the customer
  // can pick a card on file instead of typing one in. Pre-selects the
  // default card (when one exists) and bumps the payment method to
  // 'card' so the receipt reflects the choice. Silently swallows
  // failures — no wallet provisioned yet, 404, offline — and falls
  // through to the legacy three-option select.
  useEffect(() => {
    if (!show) {
      setCardsLoaded?.(false);
      return;
    }
    let cancelled = false;
    fetchPaymentMethods()
      .then((cards) => {
        if (cancelled) return;
        setSavedCards(cards);
        setCardsLoaded?.(true);
        const def = cards.find((c) => c.is_default) || cards[0] || null;
        if (def && preselectDefaultsRef.current) {
          // Only where the wizard offers card: pre-selecting it otherwise
          // would submit a method the customer never saw on screen.
          if (isPaymentMethodOffered('card')) {
            setSelectedCardId(def.id);
            setPaymentMethod('card');
          }
        }
      })
      .catch(() => {
        if (cancelled) return;
        setSavedCards([]);
        setCardsLoaded?.(true);
      });
    return () => {
      cancelled = true;
    };
  }, [show]);
};
