import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useMapModal } from '../../../../../components/common/MapModalProvider';
import { getAuthSession } from '../../../../../services/auth';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import { formatRouteDistance } from '../../../../../utils/formatRouteSummary';
import { getMerchantTimezone, wallTimeToUtcIso } from '../../../../../utils/date';
import { readScopedDarkMode } from '../../../../../utils/dashboardDarkMode';
import { STEPS, vehicleOptions } from '../constants';
import type { StepKey, MapSelectionTarget } from '../types';
import type { FulfillmentMode } from '../../fulfillment';
import { useOrderReference } from './useOrderReference';
import { useOrderOptionsState } from './useOrderOptionsState';
import { useOrderItems } from './useOrderItems';
import { useOrderRoutePoints } from './useOrderRoutePoints';
import { useCustomerSelection } from './useCustomerSelection';
import { useDriverAssignment } from './useDriverAssignment';
import { useOrderMap } from './useOrderMap';
import { useDeliveryFeeQuote } from './useDeliveryFeeQuote';
import { useCouponCode } from './useCouponCode';
import { useEditOrderPrefill } from './useEditOrderPrefill';
import { useOrderSubmit } from './useOrderSubmit';
import { haversineDistanceKm } from '../../../../../services/routing';
import { guestContactIssue, pickupLocationIssue } from '../helpers';

/**
 * Orchestrator for the create-order wizard. Owns the cross-cutting state
 * that doesn't belong to a single group — the mode gates (customer / edit /
 * fulfillment), wizard step navigation + per-step validation, the exit
 * confirm, and the customer-mode identity prefill — and composes every
 * feature hook in dependency order, passing state between them as
 * parameters. All state, effects, and handlers moved verbatim out of
 * AdvancedCreateOrderView; the view calls only this hook and destructures
 * the grouped return objects under the identical identifier names its JSX
 * has always used.
 */
export function useAdvancedCreateOrder(mode: 'merchant' | 'customer') {
  // Shared overlay map host — review step uses `openLocationViewer` to
  // open a focused fullscreen view of the dropoff pin instead of mounting
  // a second heavy Leaflet/Google instance inside the wizard.
  const { openLocationViewer } = useMapModal();
  const navigate = useNavigate();
  const location = useLocation();
  const routeParams = useParams<{ id?: string }>();
  const authSession = useMemo(() => getAuthSession(), []);
  const isCustomerMode = mode === 'customer';
  // Edit mode — the same wizard, mounted at /dashboard/orders/:id/edit,
  // prefilled from the existing order and saving via PUT instead of POST.
  const editOrderId = !isCustomerMode && routeParams.id && Number.isFinite(Number(routeParams.id))
    ? Number(routeParams.id)
    : undefined;
  const isEditMode = editOrderId !== undefined;
  // True once the edit prefill discovers the order it opened is still a draft
  // (status === 'draft'). Drives the footer's primary action (Publish order
  // vs Save changes) and the exit-warning's "Save draft" option. Set by
  // useEditOrderPrefill; a fresh create leaves it false.
  const [isDraft, setIsDraft] = useState(false);
  // Order reference / number state — plus the next-number fetch and the
  // recent-orders duplicate-set effects — lives in useOrderReference.
  const {
    refId, setRefId,
    refIdServerError, setRefIdServerError,
    showCustomRef, setShowCustomRef,
    prefixStem, setPrefixStem,
    liveOrderNumbers,
    originalRefId, setOriginalRefId,
  } = useOrderReference(mode, isEditMode);

  // Fulfillment mode — chosen on the first step of the merchant create flow.
  // `null` shows the Takeaway / Store pickup chooser; once picked, store pickup
  // locks the dropoff to the store (pickup) location and drops driver
  // assignment. Customers always deliver, and edit keeps the existing order's
  // shape, so both skip the chooser entirely.
  const [fulfillment, setFulfillment] = useState<FulfillmentMode | null>(() => {
    if (mode === 'customer') return 'takeaway';
    if (editOrderId !== undefined) return 'takeaway';
    const q = new URLSearchParams(window.location.search).get('fulfillment');
    return q === 'store_pickup' ? 'store_pickup' : q === 'takeaway' ? 'takeaway' : null;
  });
  const isStorePickup = fulfillment === 'store_pickup';
  const showFulfillmentChooser = mode === 'merchant' && !isEditMode && fulfillment === null;

  // Order type + schedule, payment, priority, tags, and dispatch-notes
  // state lives in useOrderOptionsState.
  const {
    orderType, setOrderType,
    scheduledDate, setScheduledDate,
    scheduledTime, setScheduledTime,
    scheduleViewMonth, setScheduleViewMonth,
    showScheduleModal, setShowScheduleModal,
    paymentMethod, setPaymentMethod,
    otherPaymentDetails, setOtherPaymentDetails,
    cashOnDelivery, setCashOnDelivery,
    codAmount, setCodAmount,
    codAmountDirty, setCodAmountDirty,
    priority, setPriority,
    tags, setTags,
    customTagInput, setCustomTagInput,
    dispatchNotes, setDispatchNotes,
  } = useOrderOptionsState();
  // Driver roster / assignment state lives in useDriverAssignment (called
  // below, once the route group provides collectionCoords).
  // Merchant brand drives the pickup pin's avatar — the merchant logo if one
  // is uploaded, otherwise the pin renders a fallback "P".
  const merchantBrand = useMerchantBrand();

  // Map pane / pin-session / fly-to camera state lives in useOrderMap
  // (called below, once the route + driver groups are available).
  // mapSelectionTarget itself stays here: useOrderRoutePoints consumes
  // `setMapSelectionTarget`, so it must exist before that hook is called.
  const [mapSelectionTarget, setMapSelectionTarget] = useState<MapSelectionTarget | null>(null);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  // Line items + package metrics (measurement mode, weight / dimensions,
  // handling, and the derived submit-time figures) live in useOrderItems.
  const {
    orderItems, setOrderItems,
    addOrderItem, handleCatalogPick, removeOrderItem, updateOrderItem,
    handleOrderItemImageFile,
    measurementMode, setMeasurementMode, changeMeasurementMode,
    packageWeightInput, setPackageWeightInput,
    weightUnit, setWeightUnit, handleWeightUnitChange,
    weightManuallyEdited, setWeightManuallyEdited,
    packageLengthCm, setPackageLengthCm,
    packageWidthCm, setPackageWidthCm,
    packageHeightCm, setPackageHeightCm,
    dimensionsManuallyEdited, setDimensionsManuallyEdited,
    packageType, setPackageType,
    handling, setHandling,
    itemsWeightKg,
    itemsDimensionsCm,
    submittedWeightKg, submittedLengthCm, submittedWidthCm, submittedHeightCm, submittedVolumeL,
    itemsSubtotal,
  } = useOrderItems(isEditMode);
  // Delivery-fee rates / quote / override state lives in
  // useDeliveryFeeQuote (called below, once the map hook provides
  // routeDistanceKm).
  const [stepIndex, setStepIndex] = useState(0);
  // Controls the confirm-before-discard dialog shown when the merchant tries
  // to leave a partially-built wizard via the header back/close affordances.
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // The map's content is gated by the wizard step — earlier steps don't
  // render driver pins or approach lines, and the customer step only shows
  // the first dropoff. Everything is computed top-down from `stepKey` so
  // navigating back reverts the map to that step's state automatically.
  // Indexed straight off `stepIndex` (rather than `currentStep.key`)
  // because `currentStep` is declared further down — this memo runs early.
  const stepKey: StepKey = STEPS[stepIndex]?.key ?? 'items';

  // Route state — pickup/collection point, dropoffs, the tenant warehouse
  // hydration, the pickup/dropoff geocode-sync state machines (with their
  // request-counter refs), the pin drag write paths, and the multi-stop
  // optimizer all live in useOrderRoutePoints.
  const {
    collectionFrom, setCollectionFrom,
    tenantLocations,
    pickupLocationId, setPickupLocationId,
    deliverTo, setDeliverTo,
    pickupExpanded, setPickupExpanded,
    pickupLocationSync, setPickupLocationSync,
    dropoffLocationSync, setDropoffLocationSyncState,
    bumpPickupSyncRequest, bumpDropoffSyncRequest,
    updateCollectionFrom, updateDeliverTo, updateDropoffById,
    addDropoff, removeDropoff, moveDropoff,
    handlePickupAddressChange, handleDropoffAddressChange,
    clearPickupExactPin, clearDropoffExactPin,
    syncPickupAddressToMap, syncDropoffAddressToMap,
    collectionCoords, dropoffPreview,
    handlePickupDragEnd, handleDropoffDragEnd,
    optimizerSummary, handleOptimizeStops,
  } = useOrderRoutePoints({ stepKey, isStorePickup, setMapSelectionTarget });

  // Customer search / selection — the debounced customer search + filter
  // panel, pick / deselect / walk-in handlers, saved-address persistence,
  // and the router-state prefill handoff live in useCustomerSelection.
  const {
    customerSearch, setCustomerSearch,
    customersLoading, customersError,
    selectedCustomer,
    setEditCustomerId,
    customerShowFilters, setCustomerShowFilters,
    customerTypeFilter, setCustomerTypeFilter,
    customerStatusFilter, setCustomerStatusFilter,
    customerRatingFilter, setCustomerRatingFilter,
    customerFilterPanelRef,
    customerCards, customerActiveFilterCount,
    pickCustomer, deselectCustomer, selectWalkIn,
    isWalkIn, setIsWalkIn,
    guest, updateGuestField, seedGuestIdentity,
    persistPinToSavedAddress, saveDropoffToCustomerBook,
  } = useCustomerSelection({
    isEditMode,
    isCustomerMode,
    location,
    navigate,
    deliverTo,
    setDeliverTo,
    updateDeliverTo,
    updateDropoffById,
    setDropoffLocationSyncState,
    syncDropoffAddressToMap,
    collectionCoords,
    // Seed the order's Tags + handling from the selected customer's defaults.
    setOrderTags: setTags,
    setOrderHandling: setHandling,
  });

  // Driver roster + assignment — the deferred four-attempt roster fetch,
  // auto/manual mode, the recommended/manual driver scoring, and the
  // active-driver resolution live in useDriverAssignment.
  const {
    assignmentDrivers,
    driversLoading, driversError,
    loadWizardDrivers, driversFetchedRef,
    driverAssignment, setDriverAssignment,
    selectedDriverId, setSelectedDriverId,
    driverSearch, setDriverSearch,
    manualDriverStatusFilter, setManualDriverStatusFilter,
    vehicleType, setVehicleType,
    dispatchStrategy, setDispatchStrategy,
    formatDriverDistance,
    recommendedDrivers, manualDrivers, activeDriver,
    driverCoords, driverCoordsSource,
    vehicleIconFamily,
  } = useDriverAssignment({ stepKey, collectionCoords, isStorePickup, priority, orderType });

  // collectionCoords + dropoffPreview are computed inside useOrderRoutePoints.

  // Map pane visibility, the pin-on-map session, the fly-to camera
  // override, the marker/route/camera memo chain, the service-area zone
  // checks, and the floating per-leg summary all live in useOrderMap.
  const {
    showMap, setShowMap,
    mapFullscreen, setMapFullscreen,
    pinSessionStart, pinDraftCenter, pinDraftAddress, pinDraftLoading, pinDraftBorrowed,
    handlePinDraftMove, confirmPinSession, cancelPinSession,
    startMapSelection, handleMapFlyToPick,
    mapMarkersWithRouteSteps, mapRoutes, mapPolygons, legSummary, mapFitBounds,
    pickupOutOfZone, dropoffOutOfZone, totalOutOfZone,
    mapCenter, mapZoom,
    routeDistanceKm, routeApproximate, routeEtaMinutes,
    heatmapPoints,
  } = useOrderMap({
    stepKey, stepIndex, setStepIndex,
    mapSelectionTarget, setMapSelectionTarget,
    collectionFrom, setCollectionFrom,
    deliverTo, tenantLocations, pickupLocationId,
    collectionCoords, dropoffPreview,
    handlePickupDragEnd, handleDropoffDragEnd,
    bumpPickupSyncRequest, bumpDropoffSyncRequest,
    updateDropoffById, setPickupLocationSync, setDropoffLocationSyncState,
    assignmentDrivers, activeDriver, driverCoords, vehicleIconFamily,
    selectedCustomer, merchantBrand,
  });

  // Delivery-fee quote chain — merchant rates + pricing rules, the
  // customer-mode server quote poll, the derived delivery type, and the
  // fee/total figures live in useDeliveryFeeQuote.
  const {
    deliveryFeesData, customerQuote,
    deliveryFeeOverride, setDeliveryFeeOverride,
    deliveryTypeOverride, setDeliveryTypeOverride,
    derivedDeliveryType,
    previewDistanceKm, previewPostcode,
    deliveryFeeQuote, previewDeliveryFee, effectiveDeliveryFee, orderTotal,
    deliveryFeeForPayload,
    perTypeFees, quoteRefreshing, pricingConfig, zoneCoverage,
  } = useDeliveryFeeQuote({
    isCustomerMode,
    // Store pickup quotes $0 by default (an explicit Review override can
    // still add a pickup charge) — resolving it inside the fee hook keeps
    // every step's fee/total AND the submitted payload in agreement
    // (previously only the payload was zeroed, so Options/Review showed a
    // fee the persisted order didn't have).
    isStorePickup,
    orderType, scheduledDate, scheduledTime, priority,
    deliverTo, collectionFrom,
    routeDistanceKm,
    // Gate the package metrics by measurement mode so a value the merchant
    // typed under a since-hidden tab can't skew the live fee preview. This
    // mirrors the payload gating in useOrderSubmit and lets changeMeasurementMode
    // preserve every typed value instead of wiping it on each tab switch.
    submittedWeightKg: measurementMode !== 'dimensions' ? submittedWeightKg : undefined,
    submittedVolumeL: measurementMode !== 'weight' ? submittedVolumeL : undefined,
    itemsSubtotal,
  });

  // Coupon entry — merchant twin of the customer wizard's coupon card.
  // Validated against the live pre-discount total; the discounted
  // `orderTotalDue` is what Review/Options/Items display and what the COD
  // default follows. Depends on the fee hook (orderTotal) and the customer
  // selection (customer-locked loyalty coupons).
  const coupon = useCouponCode({
    orderTotal,
    deliveryFee: effectiveDeliveryFee,
    selectedCustomerId: selectedCustomer && /^\d+$/.test(selectedCustomer.id)
      ? Number(selectedCustomer.id)
      : undefined,
  });

  // Keep the COD collect-amount tracking the live discounted total until the
  // merchant types their own figure (codAmountDirty). Replaces the old
  // seed-once-on-click behavior, which went stale as soon as items, the
  // delivery type, an override, or a coupon changed the total afterwards.
  useEffect(() => {
    if (paymentMethod !== 'cash' || codAmountDirty) return;
    setCodAmount(coupon.orderTotalDue > 0 ? coupon.orderTotalDue.toFixed(2) : '');
  }, [paymentMethod, codAmountDirty, coupon.orderTotalDue, setCodAmount]);

  // Pre-submit validation, the full payload build (store-pickup override
  // included), the 3-way create / update / customer branch, and the 409
  // duplicate recovery live in useOrderSubmit.
  const {
    isSubmitting, submitError,
    validationIssues, handleSubmit,
    saveDraft, publishDraftAction, canSaveDraft,
  } = useOrderSubmit({
    isCustomerMode, isEditMode, editOrderId, isStorePickup, isDraftOrder: isDraft, navigate,
    customerSearch, selectedCustomer, isWalkIn, guest,
    deliverTo, collectionFrom, pickupLocationId, tenantLocations,
    orderItems,
    refId, setRefId, setRefIdServerError,
    orderType, scheduledDate, scheduledTime,
    tenantTimezone: getMerchantTimezone(),
    paymentMethod, otherPaymentDetails, cashOnDelivery, codAmount,
    priority, tags, dispatchNotes,
    vehicleType, dispatchStrategy, driverAssignment, selectedDriverId, activeDriver,
    measurementMode, submittedWeightKg, submittedVolumeL, submittedLengthCm, submittedWidthCm, submittedHeightCm,
    packageType, handling,
    derivedDeliveryType, deliveryFeesData, customerQuote,
    deliveryFeeOverride, effectiveDeliveryFee, deliveryFeeForPayload, previewPostcode,
    couponCode: coupon.appliedCoupon?.code,
    setAppliedCoupon: coupon.setAppliedCoupon,
    setCouponError: coupon.setCouponError,
  });

  // The store-pickup dropoff-mirror effect lives in useOrderRoutePoints.

  // The pin-session handlers (handlePinDraftMove / confirmPinSession /
  // cancelPinSession), the search/GPS fly-to pick, and the fly-to timer
  // cleanup live in useOrderMap.

  const openNewCustomerModal = () => {
    setShowNewCustomer(true);
  };

  // ALL_TAGS / HANDLING_OPTIONS / TAG_CHIPS are imported from ./advancedCreate/constants.

  // Item add/remove/update handlers live in useOrderItems.
  // Currency formatting lives in the step components (formatMoney + the
  // merchant currency threaded through modeGates.currency).

  // itemsWeightKg + the submitted package metrics (weight / dimensions /
  // volume) are computed inside useOrderItems.
  // The delivery-type derivation, the customer quote poll, the fee
  // preview/quote, and the order total live in useDeliveryFeeQuote.

  const summaryChips = [
    refId,
    orderType === 'scheduled' ? 'Scheduled' : isStorePickup ? 'Ready now' : 'Dispatch now',
    isStorePickup ? '' : `${deliverTo.length + 1} stop${deliverTo.length > 0 ? 's' : ''}`,
    priority.charAt(0).toUpperCase() + priority.slice(1),
    cashOnDelivery ? 'COD' : paymentMethod.charAt(0).toUpperCase() + paymentMethod.slice(1),
    isStorePickup ? 'Store pickup' : driverAssignment === 'manual' ? `Driver: ${activeDriver?.name ?? 'None'}` : driverAssignment === 'none' ? 'Assign later' : orderType === 'scheduled' ? 'Auto at scheduled time' : 'Auto-assign',
    vehicleOptions.find(v => v.value === vehicleType)?.label ?? '',
    deliverTo.some(p => p.proofRequired) ? 'Proof req.' : '',
    !isStorePickup && routeDistanceKm > 0 ? formatRouteDistance(routeDistanceKm, routeApproximate) : '',
  ].filter(Boolean);

  const currentStep = STEPS[stepIndex];
  const isLastStep = stepIndex === STEPS.length - 1;

  const [stepError, setStepError] = useState<string>('');

  // An actually-picked customer counts as selected — `customerSearch` is only
  // the search-box text, so relying on it alone meant a selected customer with
  // an empty search box read as "nobody chosen". Combined with a cleared
  // recipient name that collapsed the whole Pickup / Drop-off section while the
  // customer card still showed its checkmark.
  const customerSelected = !!selectedCustomer || customerSearch.trim().length > 0;
  const hasPickup = collectionFrom.address.trim().length > 0;
  const hasAllDropoffs = deliverTo.every((p) => p.address.trim().length > 0);
  const hasItems = orderItems.some((i) => i.name.trim().length > 0);
  // A customer is "chosen" once a saved customer is picked, a recipient name is
  // typed, or the operator switched to one-time / guest mode — that's when the
  // Pickup / Drop-off route section reveals. Guest orders need the address
  // fields up front (there's no saved address to inherit), so walk-in mode
  // reveals them immediately; the guest first-name requirement is still
  // enforced separately at Continue.
  const customerChosen = customerSelected || isWalkIn || !!deliverTo[0]?.fullName.trim();

  // Resolve the route to return to when leaving the wizard, once.
  const exitPath = isCustomerMode ? '/customer/dashboard/orders' : '/dashboard/orders';
  // "In progress" heuristic: anything past the pristine step-0 wizard counts —
  // the merchant has advanced a step, added an item, or picked a customer.
  // A pristine wizard (step 0, no items, no customer) closes with no prompt.
  // Editing an existing order always confirms, since unsaved edits are at risk.
  const wizardInProgress = isEditMode || stepIndex > 0 || hasItems || !!selectedCustomer || customerChosen;
  // Header back/close affordances route through here: prompt only when there's
  // unsaved work to lose, otherwise leave immediately.
  const requestExit = () => {
    if (wizardInProgress) {
      setShowExitConfirm(true);
    } else {
      navigate(exitPath);
    }
  };
  const confirmExit = () => {
    setShowExitConfirm(false);
    navigate(exitPath);
  };

  const validateCurrentStep = (): string | null => {
    // Customer step now also carries the route (pickup + dropoffs), so it
    // validates both the customer choice and the addresses before advancing.
    if (currentStep.key === 'customer') {
      if (isWalkIn) {
        const guestIssue = guestContactIssue(guest);
        if (guestIssue) return guestIssue;
      }
      if (!customerSelected && !deliverTo[0]?.fullName.trim()) {
        return 'Select or enter a customer to continue.';
      }
      if (!hasPickup) return 'Pickup address is required.';
      // A delivery is routed and priced from the pickup, so it has to be a
      // point on the map, not just typed text. (A store pickup has no route.)
      if (!isStorePickup) {
        const pickupIssue = pickupLocationIssue(collectionFrom, pickupLocationSync, pickupLocationId != null);
        if (pickupIssue) {
          // Typed and never looked up (Continue pressed with the field still
          // focused, or an older order reopened): look it up now so the next
          // press can pass.
          if (!collectionFrom.coords && pickupLocationSync.status === 'idle') void syncPickupAddressToMap();
          return pickupIssue;
        }
      }
      if (!hasAllDropoffs) return deliverTo.length === 1 ? 'Dropoff address is required.' : 'Every dropoff needs an address.';
      if (mapSelectionTarget) return 'Confirm or cancel the map pin before continuing.';
      // A delivery whose drop-off IS the pickup is never a real delivery —
      // that is what Store pickup is for. Catch it whether it arrived by
      // typing the store's address or by pinning on top of it.
      if (!isStorePickup) {
        const pickupAddress = collectionFrom.address.trim().toLowerCase();
        const atPickup = deliverTo.some((p) => {
          const sameText = pickupAddress.length > 0 && p.address.trim().toLowerCase() === pickupAddress;
          const samePin = !!p.coords && !!collectionFrom.coords && haversineDistanceKm(p.coords, collectionFrom.coords) < 0.03;
          return sameText || samePin;
        });
        if (atPickup) {
          return deliverTo.length === 1
            ? 'The drop-off is the pickup location. Enter the customer\'s address, or start over and choose Store pickup if they collect from the store.'
            : 'One of the drop-offs is the pickup location. Enter the customer\'s address instead.';
        }
      }
    }
    if (currentStep.key === 'items') {
      // "Use a custom ID" with nothing typed after the locked prefix saved an
      // order numbered just "#shop-" — a number nobody can search for or read
      // out over the phone.
      if (showCustomRef && !refId.trim().replace(prefixStem, '').replace(/^#/, '').replace(/-+$/, '').trim()) {
        return 'Enter an order ID, or close the custom ID to use the next automatic number.';
      }
      if (liveOrderNumbers.has(refId.trim().toLowerCase()) && refId.trim().toLowerCase() !== originalRefId.trim().toLowerCase()) return 'Order ID is already in use. Pick a unique reference.';
      const activeItems = orderItems.filter((i) => i.name.trim());
      if (activeItems.length === 0) return 'Add at least one item to the order.';
      // No overselling — the API refuses it too (OrderService::applyStockDecrements).
      const overStock = activeItems.find((i) => typeof i.on_hand_quantity === 'number' && i.quantity > i.on_hand_quantity);
      if (overStock) {
        const stock = overStock.on_hand_quantity ?? 0;
        return stock > 0
          ? `Only ${stock} of "${overStock.name}" in stock — reduce the quantity to continue.`
          : `"${overStock.name}" is out of stock — remove it to continue.`;
      }
    }
    if (currentStep.key === 'options') {
      if (paymentMethod === 'cash' && !codAmount.trim()) return 'Cash amount is required when the payment method is cash.';
      // Collecting LESS than the order total leaves the difference unpaid with
      // nothing anywhere recording it — there is no partial-payment or deposit
      // concept on an order, so the shortfall is simply lost revenue. Block it.
      // Collecting MORE stays a warning: the driver hands back change, which is
      // ordinary at the door.
      if (paymentMethod === 'cash' && codAmount.trim()) {
        const entered = Number(codAmount);
        const dueCents = Math.round(coupon.orderTotalDue * 100);
        if (Number.isFinite(entered) && Math.round(entered * 100) < dueCents) {
          return `Cash amount is less than the order total (${coupon.orderTotalDue.toFixed(2)}). Collect the full amount — the difference would go unrecorded.`;
        }
      }
      if (paymentMethod === 'other' && !otherPaymentDetails.trim()) return 'Add the payment details for the "Other" payment method.';
      if (orderType === 'scheduled' && (!scheduledDate || !scheduledTime)) {
        return 'Pick a date and time for the scheduled order.';
      }
      if (orderType === 'scheduled' && scheduledDate && scheduledTime) {
        // Gate the "in the past" check against the merchant timezone — the
        // SAME conversion submit uses (wallTimeToUtcIso + getMerchantTimezone).
        // Comparing the raw wall string via new Date(...) anchors it to the
        // browser zone, so a merchant in a different tz could be blocked from
        // (or wrongly allowed) a valid slot near "now".
        const iso = wallTimeToUtcIso(scheduledDate, scheduledTime, getMerchantTimezone());
        if (iso && new Date(iso).getTime() < Date.now()) {
          return 'Scheduled time is in the past - pick a future date and time.';
        }
      }
      if (driverAssignment === 'manual' && !selectedDriverId) return 'Select a driver to continue.';
    }
    return null;
  };

  const goNext = () => {
    const err = validateCurrentStep();
    if (err) {
      setStepError(err);
      return;
    }
    setStepError('');
    setStepIndex((idx) => Math.min(idx + 1, STEPS.length - 1));
  };

  const goPrev = () => {
    setStepError('');
    setStepIndex((idx) => Math.max(idx - 1, 0));
  };

  const jumpToStep = (idx: number) => {
    if (idx > stepIndex) {
      // Don't allow skipping ahead without validating.
      const err = validateCurrentStep();
      if (err) {
        setStepError(err);
        return;
      }
    }
    setStepError('');
    setStepIndex(idx);
  };

  // Jump to a step by key so Review "Edit" links stay correct regardless
  // of step ordering / count.
  const goToStepKey = (key: StepKey) => {
    const idx = STEPS.findIndex((s) => s.key === key);
    if (idx >= 0) jumpToStep(idx);
  };

  // startMapSelection (the pin-on-map session bootstrap) lives in useOrderMap.

  // Clear per-step error as soon as the user fixes the underlying issue.
  useEffect(() => {
    if (!stepError) return;
    const remaining = validateCurrentStep();
    if (!remaining) setStepError('');
  }, [
    stepError,
    currentStep.key,
    customerSearch,
    deliverTo,
    collectionFrom.address,
    mapSelectionTarget,
    refId,
    orderItems,
    paymentMethod,
    otherPaymentDetails,
    codAmount,
    orderType,
    scheduledDate,
    scheduledTime,
    driverAssignment,
    selectedDriverId,
  ]);

  // The customer cards list, filter count, and the filter-panel
  // click-outside effect live in useCustomerSelection.

  // Prefill the customer step & lock manual driver assignment for tenant
  // customers — they submit orders *as themselves*, not on behalf of others.
  useEffect(() => {
    if (!isCustomerMode) return;
    const u = authSession?.user;
    if (u?.name) {
      setCustomerSearch(u.name);
      setDeliverTo((prev) => prev.map((p, i) => i === 0 ? {
        ...p,
        fullName: p.fullName || u.name,
        phone: p.phone || (u.phone ?? ''),
        email: p.email || (u.email ?? ''),
      } : p));
    }
    setDriverAssignment('auto');
  }, [isCustomerMode, authSession]);

  // The deferred wizard driver fetch (four-attempt backoff, keyed to the
  // Options step) lives in useDriverAssignment; the delivery fees + pricing
  // mount fetch lives in useDeliveryFeeQuote.

  // The next-number auto-suggest effect lives in useOrderReference.

  // Edit mode — the fetch + full-form prefill (plus the editLoading /
  // editError gate state and the one-shot editPrefilledRef guard) lives in
  // useEditOrderPrefill; every wizard field it writes back into arrives
  // there through the explicitly-typed setter bag.
  const { editLoading, editError, repricedItems } = useEditOrderPrefill({
    isEditMode,
    editOrderId,
    setters: {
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
      setAppliedCoupon: coupon.setAppliedCoupon,
      setCodAmountDirty,
      setIsDraft,
    },
  });

  // The recent-orders duplicate-set effect lives in useOrderReference.

  // The tenant pickup-location hydration effect lives in useOrderRoutePoints.

  // The debounced customer-search effect and the edit-mode re-highlight
  // effect live in useCustomerSelection.

  // pickCustomer / deselectCustomer / selectWalkIn (with their dropoff
  // prefill-and-cleanup heuristics) live in useCustomerSelection.

  // The customer router-state prefill handoff + its pickCustomer match
  // effect live in useCustomerSelection.

  // Add Order renders OUTSIDE DashboardLayout (sibling route in App.tsx)
  // so it never inherits the layout's `dark-mode` class. Read the
  // stored preference and apply the same class here so any `dark:`
  // utilities used inside the page actually fire. (Full dark coverage
  // for every card here is a separate pass — there are hundreds of
  // bg-white / text-gray-* classes that still need dark variants.)
  // Dark-mode state must come from the SAME per-user scoped key the rest of
  // the merchant dashboard uses (routeit_dark_mode__merchant__<userId>). The
  // old code read the legacy global key `routeit_dashboard_dark_mode`, which is
  // never written anymore — so this surface could disagree with the dashboard
  // and `.dark-mode` would never land on the root, silently no-op'ing every
  // `dark:` utility. readScopedDarkMode also migrates the legacy value through.
  const isDashboardDark = useMemo(() => {
    let darkModeUserId: number | null = null;
    try {
      darkModeUserId = (JSON.parse(localStorage.getItem('routeit_auth_user') || '{}') as { id?: number }).id ?? null;
    } catch { /* ignore */ }
    return readScopedDarkMode('merchant', darkModeUserId);
  }, []);

  // Grouped return — one flat object per feature hook (pass-through of the
  // exact identifiers the view's JSX destructures), plus the cross-cutting
  // modeGates / wizard groups owned by this orchestrator.
  return {
    modeGates: {
      isCustomerMode, isEditMode, editOrderId, isDraft,
      fulfillment, setFulfillment, isStorePickup, showFulfillmentChooser,
      authSession, isDashboardDark,
      // Merchant's configured currency — threaded into the step components so
      // every wizard figure renders in it instead of a hard-pinned USD.
      currency: merchantBrand.currency,
      navigate, openLocationViewer,
    },
    wizard: {
      stepIndex, setStepIndex, stepKey, currentStep, isLastStep,
      stepError, setStepError,
      showExitConfirm, setShowExitConfirm,
      showNewCustomer, setShowNewCustomer, openNewCustomerModal,
      mapSelectionTarget, setMapSelectionTarget,
      customerChosen, wizardInProgress,
      requestExit, confirmExit,
      validateCurrentStep, goNext, goPrev, jumpToStep, goToStepKey,
      summaryChips,
    },
    reference: {
      refId, setRefId,
      refIdServerError, setRefIdServerError,
      showCustomRef, setShowCustomRef,
      prefixStem, setPrefixStem,
      liveOrderNumbers,
      originalRefId, setOriginalRefId,
    },
    options: {
      orderType, setOrderType,
      scheduledDate, setScheduledDate,
      scheduledTime, setScheduledTime,
      scheduleViewMonth, setScheduleViewMonth,
      showScheduleModal, setShowScheduleModal,
      paymentMethod, setPaymentMethod,
      otherPaymentDetails, setOtherPaymentDetails,
      cashOnDelivery, setCashOnDelivery,
      codAmount, setCodAmount,
      codAmountDirty, setCodAmountDirty,
      priority, setPriority,
      tags, setTags,
      customTagInput, setCustomTagInput,
      dispatchNotes, setDispatchNotes,
    },
    route: {
      collectionFrom, setCollectionFrom,
      tenantLocations,
      pickupLocationId, setPickupLocationId,
      deliverTo, setDeliverTo,
      pickupExpanded, setPickupExpanded,
      pickupLocationSync, setPickupLocationSync,
      dropoffLocationSync, setDropoffLocationSyncState,
      bumpPickupSyncRequest, bumpDropoffSyncRequest,
      updateCollectionFrom, updateDeliverTo, updateDropoffById,
      addDropoff, removeDropoff, moveDropoff,
      handlePickupAddressChange, handleDropoffAddressChange,
      clearPickupExactPin, clearDropoffExactPin,
      syncPickupAddressToMap, syncDropoffAddressToMap,
      collectionCoords, dropoffPreview,
      handlePickupDragEnd, handleDropoffDragEnd,
      optimizerSummary, handleOptimizeStops,
    },
    customer: {
      customerSearch, setCustomerSearch,
      customersLoading, customersError,
      selectedCustomer,
      setEditCustomerId,
      customerShowFilters, setCustomerShowFilters,
      customerTypeFilter, setCustomerTypeFilter,
      customerStatusFilter, setCustomerStatusFilter,
      customerRatingFilter, setCustomerRatingFilter,
      customerFilterPanelRef,
      customerCards, customerActiveFilterCount,
      pickCustomer, deselectCustomer, selectWalkIn,
      isWalkIn,
      guest, updateGuestField,
      persistPinToSavedAddress, saveDropoffToCustomerBook,
    },
    items: {
      orderItems, setOrderItems,
      addOrderItem, handleCatalogPick, removeOrderItem, updateOrderItem,
      handleOrderItemImageFile,
      measurementMode, setMeasurementMode, changeMeasurementMode,
      packageWeightInput, setPackageWeightInput,
      weightUnit, setWeightUnit, handleWeightUnitChange,
      weightManuallyEdited, setWeightManuallyEdited,
      packageLengthCm, setPackageLengthCm,
      packageWidthCm, setPackageWidthCm,
      packageHeightCm, setPackageHeightCm,
      dimensionsManuallyEdited, setDimensionsManuallyEdited,
      packageType, setPackageType,
        handling, setHandling,
      itemsWeightKg,
      itemsDimensionsCm,
      submittedWeightKg, submittedLengthCm, submittedWidthCm, submittedHeightCm, submittedVolumeL,
      itemsSubtotal,
    },
    drivers: {
      assignmentDrivers,
      driversLoading, driversError,
      loadWizardDrivers, driversFetchedRef,
      driverAssignment, setDriverAssignment,
      selectedDriverId, setSelectedDriverId,
      driverSearch, setDriverSearch,
      manualDriverStatusFilter, setManualDriverStatusFilter,
      vehicleType, setVehicleType,
      dispatchStrategy, setDispatchStrategy,
      formatDriverDistance,
      recommendedDrivers, manualDrivers, activeDriver,
      driverCoords, driverCoordsSource,
      vehicleIconFamily,
    },
    map: {
      showMap, setShowMap,
      mapFullscreen, setMapFullscreen,
      pinSessionStart, pinDraftCenter, pinDraftAddress, pinDraftLoading, pinDraftBorrowed,
      handlePinDraftMove, confirmPinSession, cancelPinSession,
      startMapSelection, handleMapFlyToPick,
      mapMarkersWithRouteSteps, mapRoutes, mapPolygons, legSummary, mapFitBounds,
      pickupOutOfZone, dropoffOutOfZone, totalOutOfZone,
      mapCenter, mapZoom,
      routeDistanceKm, routeApproximate, routeEtaMinutes,
      heatmapPoints,
    },
    fee: {
      deliveryFeesData, customerQuote,
      deliveryFeeOverride, setDeliveryFeeOverride,
      deliveryTypeOverride, setDeliveryTypeOverride,
      derivedDeliveryType,
      previewDistanceKm, previewPostcode,
      deliveryFeeQuote, previewDeliveryFee, effectiveDeliveryFee, orderTotal,
      perTypeFees, quoteRefreshing, pricingConfig, zoneCoverage,
    },
    coupon,
    edit: { editLoading, editError, repricedItems },
    submit: { isSubmitting, submitError, validationIssues, handleSubmit, saveDraft, publishDraftAction, canSaveDraft },
  };
}
