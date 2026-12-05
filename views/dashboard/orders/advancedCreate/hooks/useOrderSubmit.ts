import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import {
  createOrder,
  createCustomerOrder,
  updateOrder,
  publishDraft as apiPublishDraft,
  fetchNextOrderNumber,
  type CreateOrderPayload,
  type CreateCustomerOrderPayload,
} from '../../../../../services/orders';
import type {
  DeliveryFeesSettings,
  DeliveryFeeType,
  DeliveryQuoteResponse,
} from '../../../../../services/settings';
import type { Customer } from '../../../../../data/mockDashboardData';
import type { AvailableDriver } from '../../types';
import { withStorePickupMarker } from '../../fulfillment';
import { guestContactIssue } from '../helpers';
import type {
  AddressPoint,
  DispatchStrategy,
  DriverAssignmentMode,
  GuestIdentity,
  OrderType,
  PaymentMethodOption,
  TenantLocationOption,
  VehicleType,
} from '../types';
import { normalizeAddressText } from '../helpers';
import { wallTimeToUtcIso } from '../../../../../utils/date';
import type { useOrderItems } from './useOrderItems';
import type { AppliedCoupon } from './useCouponCode';

/**
 * Submit path for the create-order wizard — the pre-submit validation list,
 * the full CreateOrderPayload build (store-pickup override included), the
 * 3-way create / update / customer-order branch, and the 409 duplicate
 * recovery. Moved verbatim out of AdvancedCreateOrderView; every input
 * arrives as a typed parameter so the payload field list cannot drift.
 */
export function useOrderSubmit({
  isCustomerMode,
  isEditMode,
  editOrderId,
  isStorePickup,
  isDraftOrder,
  navigate,
  customerSearch,
  selectedCustomer,
  isWalkIn,
  guest,
  deliverTo,
  collectionFrom,
  pickupLocationId,
  tenantLocations,
  orderItems,
  refId,
  setRefId,
  setRefIdServerError,
  orderType,
  scheduledDate,
  scheduledTime,
  tenantTimezone,
  paymentMethod,
  otherPaymentDetails,
  cashOnDelivery,
  codAmount,
  priority,
  tags,
  dispatchNotes,
  vehicleType,
  dispatchStrategy,
  driverAssignment,
  selectedDriverId,
  activeDriver,
  measurementMode,
  submittedWeightKg,
  submittedVolumeL,
  submittedLengthCm,
  submittedWidthCm,
  submittedHeightCm,
  packageType,
  handling,
  derivedDeliveryType,
  deliveryFeesData,
  customerQuote,
  deliveryFeeOverride,
  effectiveDeliveryFee,
  deliveryFeeForPayload,
  previewPostcode,
  couponCode,
  setAppliedCoupon,
  setCouponError,
}: {
  isCustomerMode: boolean;
  isEditMode: boolean;
  editOrderId: number | undefined;
  isStorePickup: boolean;
  /** True when the wizard is editing an order that is still a draft. Drives the
   *  footer's primary action (Publish vs Save changes / Add order). */
  isDraftOrder: boolean;
  navigate: NavigateFunction;
  customerSearch: string;
  selectedCustomer: Customer | null;
  /** True while the one-time / guest card is active — gates the guest
   *  first-name requirement and the customer_first_name/last_name payload. */
  isWalkIn: boolean;
  /** Identity captured in the guest form (first name required, rest optional). */
  guest: GuestIdentity;
  deliverTo: AddressPoint[];
  collectionFrom: AddressPoint;
  pickupLocationId: number | string | null;
  tenantLocations: TenantLocationOption[];
  orderItems: ReturnType<typeof useOrderItems>['orderItems'];
  refId: string;
  setRefId: Dispatch<SetStateAction<string>>;
  setRefIdServerError: Dispatch<SetStateAction<string | null>>;
  orderType: OrderType;
  scheduledDate: string;
  scheduledTime: string;
  /** Merchant IANA timezone the wall-clock schedule is anchored to. */
  tenantTimezone: string;
  paymentMethod: PaymentMethodOption;
  otherPaymentDetails: string;
  cashOnDelivery: boolean;
  codAmount: string;
  priority: 'normal' | 'high' | 'urgent';
  tags: string[];
  dispatchNotes: string;
  vehicleType: VehicleType | null;
  dispatchStrategy: DispatchStrategy;
  driverAssignment: DriverAssignmentMode;
  selectedDriverId: string;
  activeDriver: AvailableDriver | null;
  measurementMode: 'weight' | 'dimensions' | 'both';
  submittedWeightKg: number | undefined;
  submittedVolumeL: number | undefined;
  submittedLengthCm: number | undefined;
  submittedWidthCm: number | undefined;
  submittedHeightCm: number | undefined;
  packageType: string;
  handling: string[];
  derivedDeliveryType: DeliveryFeeType;
  deliveryFeesData: DeliveryFeesSettings | null;
  customerQuote: DeliveryQuoteResponse | null;
  deliveryFeeOverride: number | undefined;
  effectiveDeliveryFee: number;
  /** The fee to persist (resolved by useDeliveryFeeQuote) — a real number when
   *  any quote source is loaded for the current type, else undefined so the
   *  backend recomputes. */
  deliveryFeeForPayload: number | undefined;
  previewPostcode: string | null;
  /** Applied coupon code, if any — sent as `coupon_code` so the backend
   *  re-validates and applies the discount at create/update time. */
  couponCode: string | undefined;
  setAppliedCoupon: Dispatch<SetStateAction<AppliedCoupon | null>>;
  setCouponError: Dispatch<SetStateAction<string>>;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const validationIssues = useMemo(() => {
    const issues: string[] = [];
    const guestIssue = isWalkIn ? guestContactIssue(guest) : null;
    if (guestIssue) issues.push(guestIssue);
    // A picked customer satisfies this on its own — `customerSearch` is just the
    // search-box text, so a selected customer with an empty box and a cleared
    // recipient name would otherwise fail as "Customer name required".
    if (!(selectedCustomer || customerSearch.trim() || deliverTo[0]?.fullName.trim())) issues.push('Customer name required.');
    if (!collectionFrom.address.trim()) issues.push('Pickup address required.');
    deliverTo.forEach((point, index) => {
      if (!point.address.trim()) issues.push(deliverTo.length === 1 ? 'Dropoff address required.' : `Dropoff ${index + 1} address required.`);
    });
    if (driverAssignment === 'manual' && !selectedDriverId) issues.push('Select a driver.');
    if (paymentMethod === 'cash' && !codAmount.trim()) issues.push('COD amount required.');
    if (orderType === 'scheduled') {
      if (!scheduledDate || !scheduledTime) issues.push('Scheduled date and time required.');
      else {
        // Judge "past" against the merchant-tz wall clock, not the browser's.
        const iso = wallTimeToUtcIso(scheduledDate, scheduledTime, tenantTimezone);
        if (iso && new Date(iso).getTime() < Date.now()) issues.push('Scheduled time is in the past.');
      }
    }
    return issues;
  }, [paymentMethod, codAmount, collectionFrom.address, customerSearch, deliverTo, driverAssignment, selectedDriverId, orderType, scheduledDate, scheduledTime, tenantTimezone, isWalkIn, guest]);

  // Full CreateOrderPayload build (store-pickup + "don't assign" overrides
  // included), extracted so both the live submit AND the draft save/publish
  // paths build the identical payload from the current wizard state.
  const buildPayload = (): CreateOrderPayload => {
    const firstDropoff = deliverTo[0];
    const filteredItems = orderItems.filter(i => i.name.trim());
    const hasFilledItems = filteredItems.length > 0;

    // Build the structured dropoffs array — preserves per-stop detail that the
    // legacy single customer_address field flattens away.
    // Anchor the picked wall clock to the MERCHANT timezone → exact UTC
    // instant. The backend (app.timezone = UTC) then stores the correct
    // moment regardless of the browser's zone.
    const orderScheduledAt = orderType === 'scheduled' && scheduledDate && scheduledTime
      ? (wallTimeToUtcIso(scheduledDate, scheduledTime, tenantTimezone) || undefined)
      : undefined;
    const dropoffs: CreateOrderPayload['dropoffs'] = deliverTo.map((stop) => {
      return {
        // A blank recipient/phone means "same as the customer" — the wizard
        // shows their name + phone as the field placeholder rather than
        // pre-filling it, so fall back here to what the merchant was shown.
        full_name: stop.fullName.trim() || selectedCustomer?.name || undefined,
        phone: stop.phone.trim() || selectedCustomer?.phone || undefined,
        email: stop.email || undefined,
        address: stop.address,
        lat: stop.coords?.lat,
        lng: stop.coords?.lng,
        notes: stop.notesForDriver || undefined,
        dropoff_type: stop.dropoffType || undefined,
        proof_required: stop.proofRequired || undefined,
        scheduled_at: orderScheduledAt,
      };
    });

    const payload: CreateOrderPayload = {
      customer_name: customerSearch.trim() || selectedCustomer?.name || firstDropoff?.fullName || 'Walk-in customer',
      customer_email: firstDropoff?.email || undefined,
      customer_phone: firstDropoff?.phone || undefined,
      customer_address: firstDropoff?.address || '',
      payment_method: paymentMethod,
      payment_details: paymentMethod === 'other' && otherPaymentDetails.trim()
        ? otherPaymentDetails.trim()
        : undefined,
      delivery_type: derivedDeliveryType,
      scheduled_at: orderScheduledAt,
      // `notes` is now the user-written dispatch note only. All structured
      // metadata below travels in its own typed field.
      notes: undefined,
      items: hasFilledItems
        ? filteredItems.map(i => ({
            name: i.name.trim(),
            quantity: i.quantity,
            price: i.price,
            description: i.description.trim() || undefined,
            // Forward the merchant-attached item photo (data URL or
            // existing /storage/ path). Backend persists it to disk via
            // OrderService::persistItemImages so the photo lives on the
            // order detail forever instead of being dropped at submit.
            image: i.image || undefined,
            // Catalog linkage — only present on inventory-picker lines.
            // Persisting it lets the edit wizard re-render these as
            // read-only product rows instead of editable custom items.
            product_id: i.product_id,
            product_variant_id: i.product_variant_id,
            sku: i.sku,
          }))
        : [{ name: refId.trim() || `${derivedDeliveryType} order`, quantity: Math.max(1, deliverTo.length), price: Number(codAmount) || 0 }],

      // Typed extensions — previously dropped or concatenated into `notes`.
      customer_id: selectedCustomer?.id || undefined,
      // Guest vs. regular. A saved customer (picked from the list or created via
      // "New customer profile") links by customer_id and is never a guest.
      // Every other order is a one-time / guest — the backend still lists the
      // customer but flags it `guest = true` (login-less, unverified). See
      // OrderService::resolveCustomerForOrder.
      is_guest: selectedCustomer ? false : true,
      // Split name captured in the guest form — lets the backend store a clean
      // first/last on the guest customer instead of splitting customer_name.
      customer_first_name: isWalkIn ? (guest.firstName.trim() || undefined) : undefined,
      customer_last_name: isWalkIn ? (guest.lastName.trim() || undefined) : undefined,
      // The "Order ID" the merchant sees and can edit IS the order_number;
      // backend uses it verbatim when present (with a clean 409 on
      // duplicates) and otherwise auto-generates the next sequential.
      // We also keep ref_id in lockstep so any external-system filters
      // that key off ref_id still match.
      order_number: refId.trim() || undefined,
      ref_id: refId.trim() || undefined,
      priority,
      dispatch_notes: dispatchNotes.trim() || undefined,
      tags: tags.length > 0 ? tags : undefined,
      vehicle_preference: vehicleType || undefined,
      dispatch_strategy: dispatchStrategy,
      // Pin whichever driver the merchant actually saw on Review — manual pick
      // OR the auto-recommended driver they implicitly accepted by submitting.
      // Without this, the auto path drops the driver and the backend's online-
      // only auto-dispatch silently leaves the order unassigned when no live
      // drivers are signed in. Backend expects an integer — string ids from the
      // legacy mock roster are filtered out so we never trip its validator.
      driver_id: activeDriver && /^\d+$/.test(activeDriver.id) ? activeDriver.id : undefined,
      pickup_address: collectionFrom.address || undefined,
      pickup_lat: collectionFrom.coords?.lat,
      pickup_lng: collectionFrom.coords?.lng,
      // Link the pickup to the saved warehouse ONLY when the merchant kept that
      // location's address (a real numeric tenant_locations id — skip the
      // synthetic 'profile' option and any hand-typed custom address). The
      // backend then resolves the pickup pin from the live location, so editing
      // the warehouse in Settings moves the pin on this order too.
      pickup_location_id: (() => {
        if (pickupLocationId == null) return undefined;
        const loc = tenantLocations.find((l) => String(l.id) === String(pickupLocationId));
        const idNum = loc ? Number(loc.id) : NaN;
        if (!loc || !Number.isFinite(idNum)) return undefined;
        const matches = normalizeAddressText(loc.address).toLowerCase()
          === normalizeAddressText(collectionFrom.address).toLowerCase();
        return matches ? idNum : undefined;
      })(),
      pickup_notes: collectionFrom.notesForDriver.trim() || undefined,
      cod_amount: paymentMethod === 'cash' && codAmount.trim() ? Number(codAmount) : undefined,
      // Lock in the fee that was confirmed in the Review summary so the receipt
      // matches the preview. `deliveryFeeForPayload` (resolved in
      // useDeliveryFeeQuote) is the resolved fee whenever ANY quote source is
      // loaded for the current type — merchant rates, a customer OR merchant
      // server quote, an explicit override, or store pickup — and undefined
      // only when nothing resolved, in which case OrderService recomputes
      // server-side. This closes the gap where a failed rates-fetch but a
      // successful server quote dropped the reviewed fee from the payload.
      delivery_fee: deliveryFeeForPayload,
      // Applied coupon — the backend re-validates against ITS total and
      // aborts with a 422 if the code went stale, so a coupon can never
      // silently vanish from a created order. Sent for store pickup too:
      // items keep real prices there, so the discount still applies.
      coupon_code: couponCode,
      // Explicit fulfillment mode — the backend zeroes the delivery fee
      // for store_pickup on its side, so pricing is guarded even if a
      // client ever forgets to send delivery_fee: 0.
      fulfillment_type: isStorePickup ? 'store_pickup' : 'takeaway',
      // Honor the measurement mode: a "Weight" pin sends weight only;
      // "Dimensions" sends only L/W/H/derived volume; "Both" sends all.
      // This gating is the single source of payload safety — the inputs
      // themselves are preserved across mode switches (changeMeasurementMode
      // no longer wipes hidden fields), so toggling tabs never loses data.
      weight_kg: measurementMode !== 'dimensions' ? submittedWeightKg : undefined,
      volume_l: measurementMode !== 'weight' ? submittedVolumeL : undefined,
      length_cm: measurementMode !== 'weight' ? submittedLengthCm : undefined,
      width_cm: measurementMode !== 'weight' ? submittedWidthCm : undefined,
      height_cm: measurementMode !== 'weight' ? submittedHeightCm : undefined,
      package_type: packageType || undefined,
      handling: handling.length > 0 ? handling : undefined,
      customer_postcode: previewPostcode ?? undefined,
      delivery_options: {
        // `fragile` mirrors the structured handling code now that
        // Fragile lives on the handling multi-select instead of a tag.
        fragile: handling.includes('fragile'),
        contactless_dropoff: deliverTo.some((p) => p.dropoffType === 'safe_drop'),
        notify_customer: tags.includes('Notify customer'),
        return_if_unavailable: tags.includes('Return if away'),
      },
      dropoffs,
    };

    // "Don't assign": create the order unassigned and keep the backend's
    // auto-dispatch away from it — the same manual-strategy escape hatch the
    // store-pickup path uses (OrderService::shouldAutoAssign skips only
    // 'manual'). For scheduled orders the release cron likewise leaves
    // 'manual' orders alone, so they surface on the orders board at release
    // time waiting for the merchant to pick a driver.
    if (driverAssignment === 'none') {
      payload.driver_id = undefined;
      payload.dispatch_strategy = 'manual';
    }

    // Store pickup: the customer collects at the store. Force the order's
    // dropoff to the store (pickup) location, keep the chosen customer as the
    // recipient, drop the driver, zero the delivery fee, and stamp the marker
    // into dispatch notes so the fulfillment mode is recoverable downstream.
    if (isStorePickup) {
      const storeAddress = collectionFrom.address.trim() || firstDropoff?.address || '';
      const customerName = selectedCustomer?.name || customerSearch.trim() || firstDropoff?.fullName || 'Walk-in customer';
      payload.customer_name = customerName;
      payload.customer_email = selectedCustomer?.email || firstDropoff?.email || undefined;
      payload.customer_phone = selectedCustomer?.phone || firstDropoff?.phone || undefined;
      payload.customer_address = storeAddress;
      // First-class fulfillment marker so store-pickup orders are represented
      // the same way from both the merchant and customer surfaces (the backend
      // fee-zeroing + dispatch-skip branches key off this column). The
      // dispatch-notes marker below stays as a legacy/text fallback.
      payload.fulfillment_type = 'store_pickup';
      payload.driver_id = undefined;
      // 'manual' strategy keeps the backend's auto-dispatch from offering this
      // order to a driver (OrderService::shouldAutoAssign skips everything but
      // 'manual'). Combined with no driver_id, the order is created unassigned
      // and simply waits at the store for the customer — no driver involved.
      payload.dispatch_strategy = 'manual';
      // Store pickup defaults to $0 but an explicit Review-step charge is
      // honored — effectiveDeliveryFee already resolves to (override ?? 0)
      // for store pickup, so the generic delivery_fee above carries the
      // right figure; forcing 0 here would clobber the optional charge.
      payload.delivery_fee = effectiveDeliveryFee;
      payload.dispatch_notes = withStorePickupMarker(payload.dispatch_notes);
      payload.dropoffs = [{
        full_name: customerName,
        phone: payload.customer_phone,
        email: payload.customer_email,
        address: storeAddress,
        lat: collectionFrom.coords?.lat,
        lng: collectionFrom.coords?.lng,
        dropoff_type: 'customer',
        scheduled_at: orderScheduledAt,
      }];
    }

    return payload;
  };

  const handleSubmit = async () => {
    if (validationIssues.length > 0) return;
    setIsSubmitting(true);
    setSubmitError('');
    const payload = buildPayload();

    try {
      if (isCustomerMode) {
        // Customer flow — identity is the authenticated user; driver is always auto.
        const customerPayload: CreateCustomerOrderPayload = {
          payment_method: payload.payment_method,
          payment_details: payload.payment_details,
          delivery_type: payload.delivery_type,
          notes: payload.notes,
          items: payload.items,
          ref_id: payload.ref_id,
          priority: payload.priority,
          tags: payload.tags,
          scheduled_at: payload.scheduled_at,
          cod_amount: payload.cod_amount,
          delivery_fee: payload.delivery_fee,
          weight_kg: payload.weight_kg,
          volume_l: payload.volume_l,
          length_cm: payload.length_cm,
          width_cm: payload.width_cm,
          height_cm: payload.height_cm,
          package_type: payload.package_type,
          handling: payload.handling,
          customer_postcode: payload.customer_postcode,
          delivery_options: payload.delivery_options,
          pickup_address: payload.pickup_address,
          pickup_lat: payload.pickup_lat,
          pickup_lng: payload.pickup_lng,
          pickup_notes: payload.pickup_notes,
          coupon_code: payload.coupon_code,
          dropoffs: payload.dropoffs ?? [],
        };
        const result = await createCustomerOrder(customerPayload);
        navigate('/customer/dashboard/orders', { state: { createdOrderId: result.order.id } });
      } else if (isEditMode && editOrderId !== undefined) {
        const result = await updateOrder(editOrderId, payload);
        navigate(`/dashboard/orders/${result.order.id}`, { state: { updatedOrderId: result.order.id } });
      } else {
        const result = await createOrder(payload);
        navigate('/dashboard/orders', { state: { createdOrderId: result.order.id } });
      }
    } catch (error) {
      console.error('Failed to create order', error);
      const detail = error instanceof Error ? error.message : '';
      // Backend's clean 409 message starts with "Order #X already
      // exists" — pin that on the Order ID field so the merchant
      // sees the inline red error next to the input rather than a
      // generic top-of-form notice. Re-grab a fresh suggestion at
      // the same time so they don't have to do it manually.
      if (/already exists/i.test(detail)) {
        setRefIdServerError(detail);
        try {
          const next = await fetchNextOrderNumber();
          setRefId(next.next_order_number);
        } catch { /* leave the field as-is for the merchant to edit */ }
        setSubmitError('');
      } else if (couponCode && /coupon/i.test(detail)) {
        // The backend re-validated the code at create/update time and
        // rejected it (expired, usage limit hit, locked to another
        // customer, below min order). Drop the applied chip and pin the
        // reason on the coupon card so the merchant re-applies or removes
        // it — the order was NOT created at full price behind their back.
        setAppliedCoupon(null);
        setCouponError(detail);
        setSubmitError('The coupon could not be applied — review the coupon on the Review step and try again.');
      } else {
        setSubmitError(detail
          ? `Could not create the order: ${detail}`
          : 'Unable to create the order right now. Please review the fields and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Enough was entered to be worth keeping — a customer name, a first-dropoff
  // recipient/address, or a pickup address. Guards against saving an empty
  // draft. (A draft skips the full submit validation, so this is its gate.)
  const canSaveDraft = !!(
    customerSearch.trim()
    || deliverTo[0]?.fullName.trim()
    || deliverTo[0]?.address.trim()
    || collectionFrom.address.trim()
  );

  // Save the current wizard state as a draft — no dispatch / charge / notify /
  // stock. A draft never has a driver, so strip driver_id before saving.
  const saveDraft = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const p = buildPayload();
      p.is_draft = true;
      p.driver_id = undefined;
      const result = (isEditMode && editOrderId !== undefined)
        ? await updateOrder(editOrderId, p)
        : await createOrder(p);
      navigate('/dashboard/orders', { state: { draftSavedOrderId: result.order.id } });
    } catch (error) {
      console.error('Failed to save draft', error);
      const detail = error instanceof Error ? error.message : '';
      setSubmitError(detail
        ? `Could not save the draft: ${detail}`
        : 'Unable to save the draft right now. Please review the fields and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Publish a draft that's open in edit mode: persist the latest edits first,
  // then flip it live (the backend re-runs the dispatch/charge/notify effects).
  const publishDraftAction = async () => {
    if (isSubmitting || editOrderId === undefined) return;
    setIsSubmitting(true);
    setSubmitError('');
    try {
      await updateOrder(editOrderId, buildPayload());
      const result = await apiPublishDraft(editOrderId);
      navigate('/dashboard/orders', { state: { publishedOrderId: result.order.id } });
    } catch (error) {
      console.error('Failed to publish draft', error);
      const detail = error instanceof Error ? error.message : '';
      setSubmitError(detail
        ? `Could not publish the order: ${detail}`
        : 'Unable to publish the order right now. Please review the fields and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return { isSubmitting, submitError, validationIssues, handleSubmit, saveDraft, publishDraftAction, canSaveDraft };
}
