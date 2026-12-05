import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { fetchOrder } from '../../../../../services/orders';
import { orderContentLockReason } from '../../../../../services/orderStatus';
import { isStorePickupOrder, type FulfillmentMode } from '../../fulfillment';
import type {
  AddressPoint,
  DispatchStrategy,
  DriverAssignmentMode,
  OrderType,
  PaymentMethodOption,
  VehicleType,
  WeightUnit,
} from '../types';
import { splitOrderNumberStem, emptyAddressPoint } from '../helpers';
import { getMerchantTimezone, utcIsoToMerchantWallParts } from '../../../../../utils/date';
import type { useOrderItems } from './useOrderItems';
import type { AppliedCoupon } from './useCouponCode';

/** One draft line whose price was refreshed from the catalog when the wizard
 *  opened, so the change can be shown rather than silently applied. */
export interface RepricedItem {
  name: string;
  from: number;
  to: number;
}

/**
 * Setter bag for the edit-mode prefill — one entry per wizard field the
 * fetched order writes back into, drawn from every hook group. Fully typed
 * so tsc flags any missed wire if a hook group's setter shape changes.
 */
export interface EditOrderPrefillSetters {
  // Order reference (useOrderReference)
  setRefId: Dispatch<SetStateAction<string>>;
  setOriginalRefId: Dispatch<SetStateAction<string>>;
  setPrefixStem: Dispatch<SetStateAction<string>>;
  setShowCustomRef: Dispatch<SetStateAction<boolean>>;
  // Customer (useCustomerSelection)
  setCustomerSearch: Dispatch<SetStateAction<string>>;
  setEditCustomerId: Dispatch<SetStateAction<number | null>>;
  setIsWalkIn: Dispatch<SetStateAction<boolean>>;
  seedGuestIdentity: (identity: { firstName: string; lastName: string; phone: string; email: string }) => void;
  // Route points (useOrderRoutePoints)
  setDeliverTo: Dispatch<SetStateAction<AddressPoint[]>>;
  setCollectionFrom: Dispatch<SetStateAction<AddressPoint>>;
  // Items + package metrics (useOrderItems)
  setOrderItems: ReturnType<typeof useOrderItems>['setOrderItems'];
  setMeasurementMode: Dispatch<SetStateAction<'weight' | 'dimensions' | 'both'>>;
  setWeightUnit: Dispatch<SetStateAction<WeightUnit>>;
  setPackageWeightInput: Dispatch<SetStateAction<string>>;
  setPackageLengthCm: Dispatch<SetStateAction<string>>;
  setPackageWidthCm: Dispatch<SetStateAction<string>>;
  setPackageHeightCm: Dispatch<SetStateAction<string>>;
  setPackageType: Dispatch<SetStateAction<string>>;
  setHandling: Dispatch<SetStateAction<string[]>>;
  // Order options (useOrderOptionsState)
  setTags: Dispatch<SetStateAction<string[]>>;
  setPaymentMethod: Dispatch<SetStateAction<PaymentMethodOption>>;
  setCashOnDelivery: Dispatch<SetStateAction<boolean>>;
  setCodAmount: Dispatch<SetStateAction<string>>;
  setOtherPaymentDetails: Dispatch<SetStateAction<string>>;
  setPriority: Dispatch<SetStateAction<'normal' | 'high' | 'urgent'>>;
  setOrderType: Dispatch<SetStateAction<OrderType>>;
  setScheduledDate: Dispatch<SetStateAction<string>>;
  setScheduledTime: Dispatch<SetStateAction<string>>;
  setDispatchNotes: Dispatch<SetStateAction<string>>;
  // Driver assignment (useDriverAssignment)
  setDispatchStrategy: Dispatch<SetStateAction<DispatchStrategy>>;
  setVehicleType: Dispatch<SetStateAction<VehicleType | null>>;
  setDriverAssignment: Dispatch<SetStateAction<DriverAssignmentMode>>;
  setSelectedDriverId: Dispatch<SetStateAction<string>>;
  // Fulfillment mode (orchestrator state)
  setFulfillment: Dispatch<SetStateAction<FulfillmentMode | null>>;
  // Delivery fee (useDeliveryFeeQuote)
  setDeliveryFeeOverride: Dispatch<SetStateAction<number | undefined>>;
  // Coupon (useCouponCode) — re-hydrates the applied chip from the order's
  // persisted discount so saving untouched keeps the discount.
  setAppliedCoupon: Dispatch<SetStateAction<AppliedCoupon | null>>;
  // COD dirty flag (useOrderOptionsState) — a persisted COD amount was set
  // deliberately, so the auto-sync must not clobber it on edit.
  setCodAmountDirty: Dispatch<SetStateAction<boolean>>;
  // Draft flag (orchestrator state) — set true when the opened order is still
  // a draft so the footer shows "Publish order" instead of "Save changes".
  setIsDraft: (v: boolean) => void;
}

/**
 * Edit-mode prefill for the create-order wizard — fetches the order once and
 * prefills every wizard field so the save round-trips faithfully. Owns the
 * editLoading / editError gate state and the one-shot editPrefilledRef. The
 * effect body moved verbatim out of AdvancedCreateOrderView; its identifiers
 * now arrive through the typed setter bag above.
 */
export function useEditOrderPrefill({
  isEditMode,
  editOrderId,
  setters,
}: {
  isEditMode: boolean;
  editOrderId: number | undefined;
  setters: EditOrderPrefillSetters;
}) {
  const {
    setRefId, setOriginalRefId, setPrefixStem, setShowCustomRef,
    setCustomerSearch, setEditCustomerId,
    setIsWalkIn, seedGuestIdentity,
    setDeliverTo, setCollectionFrom,
    setOrderItems, setMeasurementMode, setWeightUnit, setPackageWeightInput,
    setPackageLengthCm, setPackageWidthCm, setPackageHeightCm, setPackageType, setHandling,
    setTags, setPaymentMethod, setCashOnDelivery, setCodAmount, setOtherPaymentDetails,
    setPriority, setOrderType, setScheduledDate, setScheduledTime, setDispatchNotes,
    setDispatchStrategy, setVehicleType, setDriverAssignment, setSelectedDriverId,
    setFulfillment, setDeliveryFeeOverride,
    setAppliedCoupon, setCodAmountDirty,
    setIsDraft,
  } = setters;
  const [editLoading, setEditLoading] = useState(isEditMode);
  const [editError, setEditError] = useState<string | null>(null);
  /** Draft lines whose price was refreshed from the catalog on open, so the
   *  wizard can tell the merchant rather than silently changing the total. */
  const [repricedItems, setRepricedItems] = useState<RepricedItem[]>([]);
  const editPrefilledRef = useRef(false);

  // Edit mode — fetch the order once and prefill every wizard field so the
  // save round-trips faithfully (a partial prefill would blank omitted
  // fields, since the save sends the full payload).
  useEffect(() => {
    if (!isEditMode || editOrderId === undefined || editPrefilledRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const { order } = await fetchOrder(editOrderId);
        if (cancelled) return;

        // Never open the wizard on an order whose content is frozen. Hiding the
        // Edit buttons isn't enough on its own: this route is reachable by deep
        // link, by the browser's back button after a status change, and by the
        // Deliveries panel's "Open order to edit", which forwards every order
        // here regardless of status. The API refuses the save too — this just
        // stops the merchant filling in a form that could never be submitted.
        const lockReason = orderContentLockReason(order.status);
        if (lockReason) {
          setEditError(lockReason);
          setEditLoading(false);
          editPrefilledRef.current = true;
          return;
        }

        // Remember whether this order is still a draft so the wizard shows the
        // Publish action and the exit warning offers "Save draft".
        setIsDraft(order.status === 'draft');

        setRefId(order.order_number || '');
        setOriginalRefId(order.order_number || '');
        // Lock the prefix chip to this order's actual stem (keeps any
        // merchant middle segment intact) rather than re-deriving from
        // the session, which may not match older orders.
        const editStem = splitOrderNumberStem(order.order_number || '');
        if (editStem) setPrefixStem(editStem);
        // Start collapsed/read-only when editing — the merchant only
        // opens the editable suffix via the "Use a custom ID" button if
        // they actually want to change the existing reference.
        setShowCustomRef(false);
        // A guest / walk-in order has no linked customer record. Restore
        // walk-in MODE instead of seeding the search box with the stored
        // name — seeding "Walk-in customer" surfaced legacy look-alike
        // records with no check mark anywhere, which read as a broken
        // selection. The guest form gets the saved identity back so the
        // One-time / guest card shows selected with the name filled in.
        const isGuestOrder = !order.customer_id;
        if (isGuestOrder) {
          setCustomerSearch('');
          setIsWalkIn(true);
          const rawName = (order.customer?.name || '').trim();
          const name = rawName.toLowerCase() === 'walk-in customer' ? '' : rawName;
          const [firstName, ...rest] = name.split(/\s+/).filter(Boolean);
          seedGuestIdentity({
            firstName: firstName ?? '',
            lastName: rest.join(' '),
            phone: order.customer?.phone || '',
            email: order.customer?.email || '',
          });
        } else {
          setCustomerSearch(order.customer?.name || '');
        }
        // Remember the linked customer so the matching card re-highlights
        // once the customers list (driven by the search above) resolves.
        setEditCustomerId(order.customer_id ?? null);

        const stops = (order.stops && order.stops.length > 0)
          ? order.stops
          : [{
              full_name: order.customer?.name,
              phone: order.customer?.phone ?? undefined,
              email: order.customer?.email ?? undefined,
              address: order.customer?.address ?? order.dropoff?.address ?? '',
              lat: order.dropoff?.lat ?? undefined,
              lng: order.dropoff?.lng ?? undefined,
              dropoff_type: 'customer' as const,
              proof_required: true,
            }];
        setDeliverTo(stops.map((s) => {
          const hasCoords = s.lat != null && s.lng != null;
          return {
            ...emptyAddressPoint(),
            fullName: s.full_name ?? '',
            phone: s.phone ?? '',
            email: s.email ?? '',
            address: s.address ?? '',
            coords: hasCoords ? { lat: s.lat as number, lng: s.lng as number } : null,
            locationSource: hasCoords ? 'geocoded' : null,
            notesForDriver: s.notes ?? '',
            dropoffType: (s.dropoff_type ?? 'customer') as AddressPoint['dropoffType'],
            proofRequired: s.proof_required ?? true,
          };
        }));

        const pHasCoords = order.pickup?.lat != null && order.pickup?.lng != null;
        setCollectionFrom({
          ...emptyAddressPoint(),
          address: order.pickup?.address ?? '',
          coords: pHasCoords ? { lat: order.pickup!.lat as number, lng: order.pickup!.lng as number } : null,
          locationSource: pHasCoords ? 'geocoded' : null,
          notesForDriver: order.pickup?.notes ?? '',
        });

        // A draft holds a PRICE SNAPSHOT, so a catalog price change after the
        // draft was saved left it quietly out of date — the merchant would
        // publish at last week's price without ever being told. Refresh those
        // lines here, on open, so the corrected total is visible while there is
        // still a chance to react.
        //
        // A line the merchant priced by hand is left exactly as they set it:
        // `catalog_price` records what the catalog said when the line was
        // written, so a line whose price still matches it was never touched,
        // and anything else is a deliberate override that must survive.
        // `current_catalog_price` is only populated for drafts, so live orders
        // fall through this untouched and never re-price.
        const repriced: Array<{ name: string; from: number; to: number }> = [];
        setOrderItems((order.items ?? []).map((i) => {
          const current = i.current_catalog_price;
          const wasUntouched = i.catalog_price != null && i.catalog_price === i.price;
          const shouldReprice = current != null && wasUntouched && current !== i.price;
          if (shouldReprice) repriced.push({ name: i.name, from: i.price, to: current });
          return {
            name: i.name,
            description: i.description ?? '',
            quantity: i.quantity,
            price: shouldReprice ? current : i.price,
            image: i.image ?? undefined,
            // Carry the catalog linkage so picker-added lines render as
            // read-only product rows (matching the create layout) instead
            // of the editable free-text form. Custom items leave these null.
            product_id: i.product_id ?? undefined,
            product_variant_id: i.product_variant_id ?? undefined,
            sku: i.sku ?? undefined,
          };
        }));
        setRepricedItems(repriced);

        const pd = order.package_details;
        if (pd) {
          const hasW = pd.weight_kg != null;
          const hasD = pd.length_cm != null || pd.width_cm != null || pd.height_cm != null;
          setMeasurementMode(hasW && hasD ? 'both' : hasD ? 'dimensions' : 'weight');
          setWeightUnit('kg');
          setPackageWeightInput(pd.weight_kg != null ? String(pd.weight_kg) : '');
          setPackageLengthCm(pd.length_cm != null ? String(pd.length_cm) : '');
          setPackageWidthCm(pd.width_cm != null ? String(pd.width_cm) : '');
          setPackageHeightCm(pd.height_cm != null ? String(pd.height_cm) : '');
          setPackageType(pd.package_type ?? '');
          setHandling(pd.handling ?? []);
        }

        setTags(order.tags ?? []);
        // The merchant editor cannot offer a wallet payment; the server keeps a
        // wallet-paid order's method whatever an edit sends, so show it as the
        // closest option here.
        setPaymentMethod(order.payment_method === 'wallet' ? 'other' : order.payment_method);
        setCashOnDelivery(order.payment_method === 'cash');
        setCodAmount(order.cod_amount != null ? String(order.cod_amount) : '');
        // Only a COD figure that DISAGREES with the order total was chosen
        // deliberately; pin that one so the auto-sync leaves it alone. Marking
        // every stored amount dirty — which a COD order always has — pinned it
        // for every edit, so changing an item's quantity moved the total and
        // left the collect amount on the old figure.
        //
        // `order.total` is itemsSubtotal + deliveryFee - discount server-side,
        // the same basis the wizard's `orderTotalDue` syncs to. The one-cent
        // tolerance covers rounding drift between the previewed fee and the
        // one stamped at save: a merchant who really meant a different figure
        // is never out by a single cent, but a cent of drift would otherwise
        // switch the auto-sync back off and reopen this bug silently.
        if (
          order.cod_amount != null &&
          Math.abs(Math.round(order.cod_amount * 100) - Math.round((order.total ?? 0) * 100)) > 1
        ) {
          setCodAmountDirty(true);
        }
        setOtherPaymentDetails(order.payment_details ?? '');
        setPriority(order.priority ?? 'normal');

        if (order.scheduled_at) {
          // Read the stored UTC instant back as the MERCHANT-tz wall clock,
          // so re-saving doesn't shift the time by the browser-vs-merchant
          // offset (the inverse of wallTimeToUtcIso on the submit path).
          const parts = utcIsoToMerchantWallParts(order.scheduled_at, getMerchantTimezone());
          if (parts) {
            setOrderType('scheduled');
            setScheduledDate(parts.date);
            setScheduledTime(parts.time);
          }
        }

        if (order.dispatch_strategy) setDispatchStrategy(order.dispatch_strategy as DispatchStrategy);
        setVehicleType((order.vehicle_preference ?? null) as VehicleType | null);
        setDispatchNotes(order.dispatch_notes ?? '');

        // Restore the store-pickup mode when the order was created as one (the
        // signal is the marker in its dispatch notes / instructions). Keeps the
        // editor consistent — no driver step, dropoff locked to the store — and
        // re-stamps the marker + manual strategy on save.
        if (isStorePickupOrder(order)) setFulfillment('store_pickup');

        const driverId = order.driver?.id;
        if (driverId != null && /^\d+$/.test(String(driverId))) {
          setDriverAssignment('manual');
          setSelectedDriverId(String(driverId));
        } else if (!isStorePickupOrder(order)) {
          // Driverless order: mirror its persisted intent. 'manual'
          // strategy = deliberately unassigned → reopen in "Don't assign".
          // Any other strategy = still waiting on auto dispatch (e.g. a
          // held scheduled order the release cron will assign) → reopen in
          // Auto so an unrelated edit can't flip it to manual and strand it.
          setDriverAssignment(String(order.dispatch_strategy ?? '').toLowerCase() === 'manual' ? 'none' : 'auto');
        }

        // Lock in the persisted fee so saving without touching pricing
        // preserves the original charge.
        if (order.delivery_fee != null) setDeliveryFeeOverride(order.delivery_fee);

        // Re-hydrate the applied coupon chip from the persisted discount.
        // Keeping it applied round-trips `coupon_code` on save, which is how
        // the backend knows to PRESERVE the discount (absence = removed).
        if (order.discount_code) {
          setAppliedCoupon({ code: order.discount_code, discount: order.discount_amount ?? 0 });
        }

        editPrefilledRef.current = true;
      } catch (err) {
        if (!cancelled) setEditError(err instanceof Error ? err.message : 'Failed to load the order for editing.');
      } finally {
        if (!cancelled) setEditLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isEditMode, editOrderId]);

  return { editLoading, editError, repricedItems };
}
