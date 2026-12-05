import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  emptyAddress,
  formatAddressString,
  type AddressData,
} from '../../../../components/common/AddressFields';
import MapShell, { type MapMarker, type MapRoute } from '../../../../components/common/MapShell';
import RouteSummaryCard, { type RouteSummaryLeg } from '../../../../components/common/RouteSummaryCard';
import { useRoute } from '../../../../utils/useRoute';
import { ROUTE_COLORS } from '../../../../components/common/MapPins';
import { pointAlongPathWithClearance } from '../../../../utils/routeStep';
import { etaMinutesFor, haversineDistanceKm } from '../../../../services/routing';
import type { SavedPaymentMethod } from '../../../../services/wallet';
import { createAddress } from '../../../../services/addresses';
import { validateCoupon } from '../../../../services/loyalty';
import { getAuthSession } from '../../../../services/auth';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import { CUSTOMER_AVATAR_UPDATED_EVENT, getStoredCustomerAvatarUrl } from '../../../../services/customers';
import type {
  CustomerDeliveryType,
  CustomerOrderPriority,
  CustomerPaymentMethod,
  CustomerServiceType,
} from '../orderData';
import AssignmentStatusOverlay from './createOrder/AssignmentStatusOverlay';
import {
  DELIVERY_FEES,
  MAX_DROPOFFS,
  SERVICE_BY_ID,
  STEPS,
} from './createOrder/constants';
import {
  createDropoffHandlers,
  createItemHandlers,
  createPickupHandlers,
} from './createOrder/handlers';
import {
  apiToOption,
  buildOrderPayload,
  derivePackageMetrics,
  emptyDraftItem,
  emptyDropoffStop,
  EMPTY_CART_ERROR,
  isStockRefusal,
  validateStep as validateStepHelper,
} from './createOrder/helpers';
import { anchorStopsToSavedAddresses } from './createOrder/draftPrefill';
import { orderErrorCode } from '../../../../services/orders';
import { getMerchantTimezone, wallTimeToUtcIso, formatOrderStamp } from '../../../../utils/date';
import type {
  CustomerCreateOrderModalProps,
  CustomerOrderItemDraft,
} from './createOrder/publicTypes';
import type {
  AssignmentStatus,
  DropoffStop,
  MapSelectionTarget,
  SavedAddressOption,
} from './createOrder/types';
import { useBranchSelection } from './createOrder/useBranchSelection';
import { useDraftResume } from './createOrder/useDraftResume';
import { usePickedLineCatalogSync } from './createOrder/usePickedLineCatalogSync';
import DraftLoadScreen from './createOrder/DraftLoadScreen';
import PreWizardScreen from './createOrder/PreWizardScreen';
import { useItemsPackageMetrics } from './createOrder/useItemsPackageMetrics';
import { useCustomerDeliveryRates } from './createOrder/useCustomerDeliveryRates';
import { useDeliveryQuote } from './createOrder/useDeliveryQuote';
import { useOrderModalData } from './createOrder/useOrderModalData';
import { DEFAULT_PAYMENT_METHOD, offeredPaymentMethod } from './createOrder/paymentOptions';
import { walletCoversOrder } from './createOrder/walletPayment';
import { useWalletBalance } from './createOrder/useWalletBalance';
import WalletTopUpModal from './WalletTopUpModal';
import CardPaymentModal from './createOrder/CardPaymentModal';
import { useStoreCardConfig } from './createOrder/useStoreCardConfig';
import {
  cardNeedsPayment,
  keepsAuthorisation,
  placeFailureMessage,
} from './createOrder/cardPayment';
import { OrderApiError, createCardPaymentIntent } from '../../../../services/orders';
import { draftToCreatePayload } from '../orders/helpers';
import { useReviewGeocode } from './createOrder/useReviewGeocode';
import WizardBody from './createOrder/WizardBody';
import OrderWizardShell from '../../../../components/common/orderWizard/OrderWizardShell';
import OrderWizardHeaderBar from '../../../../components/common/orderWizard/OrderWizardHeaderBar';
import OrderWizardFooterBar from '../../../../components/common/orderWizard/OrderWizardFooterBar';
import { readScopedDarkMode } from '../../../../utils/dashboardDarkMode';
import { FulfillmentModeChooser } from '../../../dashboard/orders/components/FulfillmentModeChooser';
import type { FulfillmentMode } from '../../../dashboard/orders/fulfillment';
import { WEIGHT_UNIT_TO_KG, WEIGHT_UNIT_PRECISION } from '../../../dashboard/orders/advancedCreate/constants';
import { geocodeAddress, reverseGeocodeStructured } from '../../../../services/geocoding';

/* ------------------------------------------------------------------ */
/*  Public types (re-exported for legacy import paths)                 */
/* ------------------------------------------------------------------ */

export type {
  CustomerCreateOrderModalProps,
  CustomerDropoffDraft,
  CustomerOrderDraft,
  CustomerOrderItemDraft,
} from './createOrder/publicTypes';

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export const CustomerCreateOrderModal: React.FC<CustomerCreateOrderModalProps> = ({
  show,
  isSubmitting = false,
  recentDestinations = [],
  onDismissRecentDestination,
  onClearRecentDestinations,
  onClose,
  onSubmit,
  onSaveDraft,
  editDraft = null,
  reorderFrom = null,
}) => {
  // Opened on a saved draft rather than a blank order. The wizard is the same
  // one either way: it loads the draft, rebuilds its state from it (below),
  // and the parent points Save draft / the final action at that draft.
  const isEditingDraft = editDraft !== null;
  // "Reorder": a NEW order that starts filled in from a finished one. It is
  // read and applied through the same path as a draft, but nothing else about
  // it is a draft — it is titled, saved and placed as a new order.
  const isReorder = !isEditingDraft && reorderFrom != null;
  const opensOnSavedOrder = isEditingDraft || isReorder;
  const wizardTitle = isEditingDraft ? 'Edit draft' : 'Add new order';
  // The final action places the draft — the orders list's own word for it.
  const submitLabel = isEditingDraft ? 'Place order' : 'Add order';
  const [stepIndex, setStepIndex] = useState(0);
  // Service picker removed — the customer flow is a delivery order, so default
  // to "Send a package" (a driver-routed, list-items delivery service). The
  // picker + the other services (food / grocery / ride) can be reintroduced
  // later once those integrations are wired.
  const [serviceType, setServiceType] = useState<CustomerServiceType | null>('package');
  const [items, setItems] = useState<CustomerOrderItemDraft[]>([emptyDraftItem()]);
  const [description, setDescription] = useState('');
  const [deliveryType, setDeliveryType] = useState<CustomerDeliveryType>('standard');
  const [paymentMethod, setPaymentMethod] = useState<CustomerPaymentMethod>(DEFAULT_PAYMENT_METHOD);
  const [priority, setPriority] = useState<CustomerOrderPriority>('normal');
  const [scheduledDate, setScheduledDate] = useState('');
  // Time-slot half of the order-level schedule (HH:MM). Pairs with
  // scheduledDate to form the "YYYY-MM-DDTHH:MM" scheduled_at sent at
  // submit — only meaningful when deliveryType === 'scheduled'.
  const [scheduledTime, setScheduledTime] = useState('');
  const [notes, setNotes] = useState('');
  const [pickupAddress, setPickupAddress] = useState<AddressData>(emptyAddress());
  const [dropoffs, setDropoffs] = useState<DropoffStop[]>([emptyDropoffStop()]);
  const [stepError, setStepError] = useState('');
  // Scrollable step body — used to bring the validation banner back into
  // view when a long step (e.g. Route with several dropoffs) fails Continue
  // while scrolled down. The banner renders at the top of WizardBody.
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const scrollBodyToTop = () => scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  const [savedAddresses, setSavedAddresses] = useState<SavedAddressOption[]>([]);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  const [pickupSavedId, setPickupSavedId] = useState<number | null>(null);
  // Lat/lng of the pickup pin once the customer drops one on the map.
  // The shared AddressInput in PickupSection reads + writes these via
  // its `latitude` / `longitude` value. Cleared whenever the customer
  // picks a saved address or starts a fresh custom entry.
  const [pickupLat, setPickupLat] = useState<number | null>(null);
  const [pickupLng, setPickupLng] = useState<number | null>(null);
  // Pickup-specific notes for the driver — parity with the merchant
  // Add Order pickup section. Persisted on the order's `pickup_notes`
  // column.
  const [pickupNotes, setPickupNotes] = useState('');
  // On-demand map. The wizard form is single-column on EVERY step so the
  // layout never shifts between steps; the map opens as a full-screen overlay
  // on demand instead of an inline side pane. `showMap` is the explicit
  // "preview" intent (toggled from the header pill on the Route + Review
  // steps); a live pin session opens the same overlay independently. The
  // MapShell plots the pickup + dropoff pins so the customer can sanity-check
  // their route or drop a pin for an address.
  const [showMap, setShowMap] = useState(false);
  const [assignmentStatus, setAssignmentStatus] = useState<AssignmentStatus>('idle');
  // Auto-close timer for the terminal overlay states — cleared by reset()
  // and the unmount effect so a closed modal never fires a stale onClose.
  const pollTimerRef = useRef<number | null>(null);
  // The merchant-issued order number, captured from the create response.
  // Customers never edit this in the wizard — the backend allocates the
  // next sequential value per tenant when the order lands — so the
  // success overlay is the first place they see it.
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);
  // In-flight guard for the footer's "Save draft" secondary action so a
  // double-tap can't create two drafts. Independent of `isSubmitting` (the
  // place-order spinner) so the two buttons never fight over one flag.
  const [savingDraft, setSavingDraft] = useState(false);
  // Discard-confirm gate for the wizard's back / close controls — mirrors the
  // merchant "Discard this order?" dialog so a stray click can't silently bin
  // a part-built order. Offers "Save draft & leave" when there's enough to save.
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  // Handling / description tags picked on the Review step (mirrors the merchant
  // Review tags card). Sent as the order's `tags` array.
  const [tags, setTags] = useState<string[]>([]);
  // "Auto" delivery type — the merchant's `deliveryTypeOverride === null`
  // equivalent: the wizard derives the speed instead of the customer pinning
  // one. Picking a specific chip turns this off.
  const [autoDeliveryType, setAutoDeliveryType] = useState(true);
  // Saved payment methods loaded from the wallet endpoint on modal
  // mount. When the endpoint fails (no wallet provisioned yet for this
  // customer / 404 / offline) we silently fall through to the legacy
  // three-option select so the checkout never blocks on a missing
  // payment surface. `selectedCardId` is null when the customer hasn't
  // picked a saved card (or chose "Add new card") and is forwarded as
  // `payment_method_id` on the order draft when set.
  const [savedCards, setSavedCards] = useState<SavedPaymentMethod[]>([]);
  // True once the saved-cards read has settled — "no card on file" is only
  // known then (see the reconcile effect beside the draft prefill).
  const [cardsLoaded, setCardsLoaded] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<number | string | null>(null);
  // Editing a draft: flips on once the wizard's state has been rebuilt from
  // it. Until then the steps stay unmounted behind the draft load screen.
  const [draftApplied, setDraftApplied] = useState(false);
  // Coupon entered on the Review step. `appliedCoupon` holds the validated
  // code + a preview discount; the backend re-validates and applies the real
  // discount against the authoritative total at create time.
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponValidating, setCouponValidating] = useState(false);
  // Cash amount entered/auto-filled on the Options step. Defaults to the
  // delivery total when the customer switches to cash; overridable.
  const [cashAmount, setCashAmount] = useState('');
  // Free-form details for the "Other" payment arrangement — mirrors the
  // merchant's Other option. Persisted on the order's `payment_details`.
  const [otherPaymentDetails, setOtherPaymentDetails] = useState('');

  // Fulfillment mode — chosen on the pre-wizard chooser (Takeaway vs Store
  // pickup), mirroring the merchant flow. Null until picked; the wizard body
  // only mounts once a mode is chosen. Store pickup means the customer collects
  // at the store — no delivery address, no driver broadcast.
  const [fulfillment, setFulfillment] = useState<FulfillmentMode | null>(null);
  const isStorePickup = fulfillment === 'store_pickup';

  // Package details — parity with the merchant wizard's package-details card.
  // Converted to weight_kg / volume_l in buildOrderPayload, respecting the
  // measurement mode.
  const [measurementMode, setMeasurementMode] = useState<'weight' | 'dimensions' | 'both'>('weight');
  const [packageWeightInput, setPackageWeightInput] = useState('');
  const [weightUnit, setWeightUnit] = useState('kg');
  const [packageLengthCm, setPackageLengthCm] = useState('');
  const [packageWidthCm, setPackageWidthCm] = useState('');
  const [packageHeightCm, setPackageHeightCm] = useState('');
  const [packageType, setPackageType] = useState('');

  // Live in-map pin session — the customer can drag the side map to place a
  // pickup / dropoff pin (mirroring the merchant flow). `mapSelectionTarget`
  // names which point is being pinned; the draft holds the map's live center +
  // its reverse-geocoded address until the customer confirms. Cleared on
  // confirm / cancel.
  const [mapSelectionTarget, setMapSelectionTarget] = useState<MapSelectionTarget | null>(null);
  // The fixed center the map locks to when a pin session opens (existing coords
  // or a sensible default). Distinct from `pinDraftCenter` (the live center the
  // user pans to) so the map doesn't fight the pan on every move.
  const [pinSessionStart, setPinSessionStart] = useState<{ lat: number; lng: number } | null>(null);
  const [pinDraftCenter, setPinDraftCenter] = useState<{ lat: number; lng: number } | null>(null);
  // Fullscreen map toggle — expands the map to fill the viewport (the form
  // aside hides), matching the merchant Add-order wizard's fullscreen button.
  const [mapFullscreen, setMapFullscreen] = useState(false);
  // Short-lived camera override for the GPS "use my location" pick so the
  // map flies to the resolved point instead of snapping back to the route
  // fit. Auto-clears so the next state change resumes auto-fit.
  const [flyTo, setFlyTo] = useState<{ lat: number; lng: number } | null>(null);
  const flyToTimerRef = useRef<number | null>(null);
  const [pinDraftAddress, setPinDraftAddress] = useState('');
  const [pinDraftValue, setPinDraftValue] = useState<AddressData | null>(null);
  const [pinDraftLoading, setPinDraftLoading] = useState(false);
  // Bumped on each pin move so a stale reverse-geocode response (a slow one
  // that resolves after a newer move) can't overwrite the latest draft.
  const pinReqRef = useRef(0);
  // One id per pin session, the spot it opened on, and whether the customer has
  // dragged away from that spot — together they stop a late address lookup from
  // yanking the map back. "Moved" is judged by distance because the map reports
  // its own programmatic centring through the same callback as a drag.
  const pinSeedRef = useRef(0);
  const pinSeedPointRef = useRef<{ lat: number; lng: number } | null>(null);
  const pinMovedRef = useRef(false);

  const reset = () => {
    setStepIndex(0);
    setServiceType('package');
    setItems([emptyDraftItem()]);
    setDescription('');
    setDeliveryType('standard');
    setPaymentMethod(DEFAULT_PAYMENT_METHOD);
    setPriority('normal');
    setScheduledDate('');
    setScheduledTime('');
    setNotes('');
    setPickupAddress(emptyAddress());
    setDropoffs([emptyDropoffStop()]);
    setStepError('');
    setPickupSavedId(null);
    setPickupLat(null);
    setPickupLng(null);
    setPickupNotes('');
    setAssignmentStatus('idle');
    setShowMap(false);
    if (pollTimerRef.current !== null) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setSelectedCardId(null);
    setDraftApplied(false);
    setCouponInput('');
    setAppliedCoupon(null);
    setCouponError('');
    setCouponValidating(false);
    setCashAmount('');
    setOtherPaymentDetails('');
    setShowExitConfirm(false);
    setTags([]);
    setAutoDeliveryType(true);
    setFulfillment(null);
    setMeasurementMode('weight');
    setPackageWeightInput('');
    setWeightUnit('kg');
    setPackageLengthCm('');
    setPackageWidthCm('');
    setPackageHeightCm('');
    setPackageType('');
    setMapSelectionTarget(null);
    setPinSessionStart(null);
    setPinDraftCenter(null);
    setPinDraftAddress('');
    setPinDraftValue(null);
    setPinDraftLoading(false);
  };

  useEffect(() => {
    if (!show) reset();
  }, [show]);

  useEffect(() => {
    if (show) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [show]);

  // Pre-fill the first drop off with the customer's default saved address.
  // Most customer orders go to where they live, and the drop off <select> has
  // no "none" option — with savedId null the browser paints the first option
  // as chosen, so the dropdown read "Home (default)" while the stop was still
  // empty. Seeding makes the control tell the truth.
  //
  // Only a VIRGIN first stop is touched (no savedId, no street typed), so this
  // can never clobber an address the customer entered, pinned on the map, or
  // picked from Recent — including on a re-open where state survived.
  const seedDefaultDropoff = useCallback((option: SavedAddressOption) => {
    setDropoffs((prev) => {
      const first = prev[0];
      if (!first || first.savedId !== null || first.address.street) return prev;
      return prev.map((stop, i) => (
        i === 0
          ? { ...stop, savedId: option.id, address: option.address, lat: option.latitude, lng: option.longitude }
          : stop
      ));
    });
  }, []);

  useOrderModalData({
    show, setSavedAddresses, setAddressesLoaded,
    setSavedCards, setSelectedCardId, setPaymentMethod, setCardsLoaded,
    onDefaultAddress: seedDefaultDropoff,
    // A reopened draft (or a repeated order) keeps its own address and
    // payment choice.
    preselectDefaults: !opensOnSavedOrder,
  });

  // The merchant's configured delivery types + real effective rates —
  // prices the Options chips and the fee fallback with the same numbers
  // order creation bills. `rates === null` keeps the static legacy chips.
  const { rates: deliveryRates, rateByKey, pricingStrategy } = useCustomerDeliveryRates({ show });

  // Snap a preferred delivery type onto the merchant's configured keys —
  // the same "snap to merchant keys" idiom the merchant wizard uses for
  // its auto-derived type. 'scheduled' is never offered as a speed.
  const snapToMerchantKey = (service: CustomerServiceType | null, preferred: CustomerDeliveryType): CustomerDeliveryType => {
    if (!deliveryRates || deliveryRates.length === 0) return preferred;
    const keys = deliveryRates.map((r) => r.key).filter((k) => k !== 'scheduled');
    if (keys.length === 0) return preferred;
    const serviceHints: Record<CustomerServiceType, string | null> = {
      package: 'parcel', documents: 'documents', food: 'food', grocery: 'grocery',
      bike_courier: null, car_courier: null,
    };
    const candidates = [
      service ? serviceHints[service] : null,
      preferred,
      preferred === 'same_day' ? 'express' : null,
      'standard',
    ].filter((c): c is string => Boolean(c));
    for (const candidate of candidates) {
      if (keys.includes(candidate)) return candidate;
    }
    return keys[0];
  };

  // Once the merchant list lands, re-snap a stale static key (e.g. the
  // 'same_day' seed) onto a real configured type. Never touches a
  // scheduled order or a key that's already valid.
  useEffect(() => {
    if (!deliveryRates || deliveryRates.length === 0) return;
    setDeliveryType((current) => {
      // A scheduled order pins its own key — never re-derive over it.
      if (current === 'scheduled') return current;
      // On "Auto" the wizard owns the speed: always re-derive so the chip's
      // resolved label tracks the merchant's configured types.
      if (autoDeliveryType) return snapToMerchantKey(serviceType, 'standard');
      if (deliveryRates.some((r) => r.key === current)) return current;
      return snapToMerchantKey(serviceType, current);
    });
    // snapToMerchantKey only reads deliveryRates + the hint table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryRates, serviceType, autoDeliveryType]);

  // The key actually quoted + submitted. Legacy 'same_day' bills as
  // 'express' ONLY when the merchant has no real 'same_day' type; every
  // merchant-configured key passes through verbatim.
  const effectiveDeliveryType: CustomerDeliveryType =
    deliveryType === 'same_day' && !rateByKey?.same_day ? 'express' : deliveryType;

  // Item-driven package auto-fill — the picked catalog items' variants seed the
  // package weight + bounding-box dimensions (parity with the merchant wizard).
  const {
    itemsWeightKg, itemsDimensionsCm,
    weightManuallyEdited, setWeightManuallyEdited,
    dimensionsManuallyEdited, setDimensionsManuallyEdited,
  } = useItemsPackageMetrics({
    show, items, measurementMode, weightUnit,
    setPackageWeightInput, setPackageLengthCm, setPackageWidthCm, setPackageHeightCm,
  });
  // While the weight field still shows the auto-filled figure, quote and send
  // the items' exact weight rather than the rounded number on screen. A weight
  // the customer typed takes over the moment they type it.
  const autoWeightKg = !weightManuallyEdited && itemsWeightKg > 0 ? itemsWeightKg : undefined;

  // Package metrics for the live quote — same derivation the submit payload
  // uses, so a package-size tier the backend will bill is already priced
  // into the previewed fee.
  const packageMetrics = useMemo(() => derivePackageMetrics({
    measurementMode, packageWeightInput, weightUnit,
    packageLengthCm, packageWidthCm, packageHeightCm, autoWeightKg,
  }), [measurementMode, packageWeightInput, weightUnit, packageLengthCm, packageWidthCm, packageHeightCm, autoWeightKg]);

  // Every active branch the customer can order from + the one chosen up front on
  // the opening screen. That branch is the FIXED pickup origin (the pickup
  // section in the wizard is locked to it). Single-branch merchants auto-select;
  // multi-branch merchants pick before the wizard mounts.
  const { branches, branchesLoaded, selectedBranchId, setSelectedBranchId, selectedBranch } =
    useBranchSelection({ show });

  // Keep the pickup point synced to the chosen branch: the backend treats the
  // branch as the authoritative pickup origin (it bills the delivery leg from
  // the branch's own coords), so we mirror the branch's address + pin into the
  // wizard's pickup state for the map preview, the fee quote and the receipt.
  const lockPickupToBranch = (branch: NonNullable<typeof selectedBranch>) => {
    setPickupSavedId(null);
    setPickupAddress({ ...emptyAddress(), street: branch.address ?? '' });
    setPickupLat(branch.latitude);
    setPickupLng(branch.longitude);
  };
  useEffect(() => {
    if (!selectedBranch) return;
    lockPickupToBranch(selectedBranch);
    // lockPickupToBranch only calls stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBranch?.id, selectedBranch?.address, selectedBranch?.latitude, selectedBranch?.longitude]);

  // Stock limits follow the store being ordered from: the picked lines are
  // re-read whenever the branch changes, when a draft is reopened, and when
  // the API refuses an order for stock (`refreshPickedLines`).
  const { refreshPickedLines } = usePickedLineCatalogSync({
    show, branchId: selectedBranchId, items, setItems,
  });

  /* ---- Editing a saved draft ----
     The draft is read once the wizard opens on it and mapped to wizard state
     by `draftToPrefill`; this effect only hands that state to the setters.
     It waits for the branch list so the draft's own store can be checked
     against the ones still open to order from, and runs once per open. */
  const draftResume = useDraftResume({
    show,
    draftKey: editDraft?.draftKey ?? (isReorder ? reorderFrom : null),
    mode: isReorder ? 'reorder' : 'draft',
  });
  const draftResumeState = draftResume.state;
  useEffect(() => {
    if (draftResumeState.status !== 'ready' || !branchesLoaded || draftApplied) return;
    const draft = draftResumeState.prefill;

    // Answering the up-front chooser from the draft skips that screen.
    setFulfillment(draft.fulfillment);
    setServiceType(draft.serviceType);
    setItems(draft.items);
    setDescription(draft.description);

    // The draft's own store, when it is still one the customer can order
    // from; otherwise the wizard's pick stands. The pickup is locked to the
    // branch, so it moves with it here — in the same update, rather than a
    // render later through the effect above, so the wizard never holds one
    // store's id beside another store's address. Only a merchant with no
    // branch records keeps the pickup point the draft was saved with.
    const draftBranch = draft.branchId != null ? branches.find((b) => b.id === draft.branchId) : undefined;
    if (draftBranch) {
      setSelectedBranchId(draftBranch.id);
      lockPickupToBranch(draftBranch);
    }
    if (branches.length === 0) {
      setPickupSavedId(null);
      setPickupAddress(draft.pickupAddress);
      setPickupLat(draft.pickupLat);
      setPickupLng(draft.pickupLng);
    }
    setPickupNotes(draft.pickupNotes);
    setDropoffs(draft.dropoffs);

    if (draft.deliveryType) {
      setDeliveryType(draft.deliveryType);
      // A named speed is the customer's choice (or what "Auto" resolved to
      // when the draft was saved) — pin it, so reopening never re-prices the
      // order behind their back. A scheduled draft has no speed to pin.
      if (draft.deliveryType !== 'scheduled') setAutoDeliveryType(false);
    }
    setScheduledDate(draft.scheduledDate);
    setScheduledTime(draft.scheduledTime);
    setPriority(draft.priority);
    // A draft saved with a method the wizard no longer offers falls back to
    // the default instead of submitting a choice the customer cannot see.
    // A card draft keeps its method while the store's card setting loads; the
    // effect below drops it if the store no longer takes cards.
    if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod === 'card' ? 'card' : offeredPaymentMethod(draft.paymentMethod));
    setSelectedCardId(draft.selectedCardId);
    setOtherPaymentDetails(draft.otherPaymentDetails);
    setNotes(draft.notes);
    setTags(draft.tags);
    // The saved discount is shown until the live total re-validates the code
    // (the coupon effect below), which refreshes or clears it.
    setCouponInput(draft.couponCode);
    setAppliedCoupon(draft.couponCode ? { code: draft.couponCode, discount: draft.couponDiscount } : null);
    setCouponError('');

    setMeasurementMode(draft.measurementMode);
    setWeightUnit('kg');
    setPackageWeightInput(draft.packageWeightInput);
    setPackageLengthCm(draft.packageLengthCm);
    setPackageWidthCm(draft.packageWidthCm);
    setPackageHeightCm(draft.packageHeightCm);
    setPackageType(draft.packageType);
    // Saved package figures stand as entered, so the item auto-fill does not
    // overwrite them the moment the lines' weights are read from the catalog.
    setWeightManuallyEdited(draft.packageWeightInput !== '');
    setDimensionsManuallyEdited(
      draft.packageLengthCm !== '' || draft.packageWidthCm !== '' || draft.packageHeightCm !== '',
    );

    // Open where the caller asked (e.g. the Delivery step, with the reason
    // pinned above it, when the draft still needs an address).
    const startIndex = editDraft?.startStep ? STEPS.findIndex((s) => s.key === editDraft.startStep) : 0;
    setStepIndex(Math.max(0, startIndex));
    setStepError(editDraft?.stepError ?? '');

    // A draft's lines carry no stock, photo or weight: read them now.
    refreshPickedLines();
    setDraftApplied(true);
    // Runs once per open — keyed on the two things it waits for and its own
    // latch; everything else it touches is a stable setter or read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftResumeState, branchesLoaded, draftApplied]);

  // A reopened drop off whose address is one of the customer's saved ones is
  // shown as that saved address again. Once, when both the draft and the
  // address book are in — later edits to the stops are the customer's own.
  useEffect(() => {
    if (!draftApplied || !addressesLoaded) return;
    setDropoffs((prev) => anchorStopsToSavedAddresses(prev, savedAddresses));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftApplied, addressesLoaded]);

  // A selected card must be one that is on file. A draft can name a card
  // that has since been removed; sending it would fail the order with nothing
  // on screen to explain why, so it falls back to "no saved card".
  useEffect(() => {
    if (!cardsLoaded || selectedCardId === null) return;
    if (!savedCards.some((card) => String(card.id) === String(selectedCardId))) setSelectedCardId(null);
  }, [cardsLoaded, savedCards, selectedCardId]);

  // Server-computed delivery quote + haversine distance preview — see
  // useDeliveryQuote for the pricing/debounce details. With the pickup pinned to
  // the branch coords, the hook's pickup→dropoff haversine IS the branch→dropoff
  // distance the backend bills, so the previewed fee matches the persisted one.
  const { deliveryQuote, previewDistanceKm, quotedTypeFees } = useDeliveryQuote({
    show, deliveryType: effectiveDeliveryType, scheduledDate, scheduledTime,
    tenantTimezone: getMerchantTimezone(),
    pickupAddress, dropoffs, pickupLat, pickupLng,
    weightKg: packageMetrics.weightKg, volumeL: packageMetrics.volumeL,
  });

  // Fallback when the live quote hasn't landed yet (first paint before
  // the effect runs, or pricing endpoint unreachable): prefer the
  // merchant's real per-type rate, then the static legacy seed. Single
  // base rate — the quote AND the backend price one pickup → first-dropoff
  // leg, so multiplying by the stop count previewed a fee that was never
  // going to be charged.
  const fallbackFee = rateByKey?.[effectiveDeliveryType]?.rate
    ?? DELIVERY_FEES[effectiveDeliveryType]
    ?? 4.99;
  // Store pickup — the customer collects at the store, so there's no delivery
  // to charge for. Force the fee to zero regardless of the quote.
  const deliveryFee = isStorePickup ? 0 : (deliveryQuote ? deliveryQuote.fee : fallbackFee);
  const deliveryFeeBreakdown = isStorePickup ? [] : (deliveryQuote?.breakdown ?? []);
  // Catalog products the customer picked (list-mode services only; courier /
  // description services carry no priced items). This is a client-side preview
  // sum — the backend re-derives each line's authoritative price from its
  // product_variant_id and recomputes the total, so a tampered price can't
  // change what's charged. Store pickup still bills for the products (just no
  // delivery leg).
  const productsSubtotal = items.reduce(
    (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 0),
    0,
  );
  // The customer is billed for the picked products PLUS delivery.
  const total = productsSubtotal + deliveryFee;

  // Coupon apply — validates the entered code against the live total. The
  // preview discount is cosmetic; the backend re-validates + caps at create.
  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) return;
    setCouponValidating(true);
    setCouponError('');
    try {
      const res = await validateCoupon(code, total, deliveryFee);
      if (res.valid) {
        setAppliedCoupon({ code: res.code ?? code, discount: res.discount ?? 0 });
      } else {
        setAppliedCoupon(null);
        setCouponError(res.message ?? 'That coupon code is invalid.');
      }
    } catch (e) {
      setAppliedCoupon(null);
      setCouponError(e instanceof Error ? e.message : "Couldn't check that code. Try again.");
    } finally {
      setCouponValidating(false);
    }
  };
  const clearCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
  };

  // Keep an applied coupon's preview discount in sync with the live total.
  // A percent coupon's discount scales with the total, so a fee change AFTER
  // the coupon was applied (delivery type, address, package size, schedule)
  // would otherwise freeze a stale discount on the receipt that the backend —
  // which recomputes floor(total × rate) at create — won't match. Debounced
  // re-validation refreshes the amount, or clears the coupon when the new
  // total no longer qualifies (e.g. it fell under the coupon's minimum).
  const appliedCouponCode = appliedCoupon?.code;
  useEffect(() => {
    if (!appliedCouponCode) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      validateCoupon(appliedCouponCode, total, deliveryFee)
        .then((res) => {
          if (cancelled) return;
          if (res.valid) {
            setAppliedCoupon({ code: res.code ?? appliedCouponCode, discount: res.discount ?? 0 });
          } else {
            setAppliedCoupon(null);
            setCouponError(res.message ?? 'That coupon no longer applies to this order.');
          }
        })
        .catch(() => { /* keep the last discount on a transient error — no flicker */ });
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
    // Re-run only when the code or the billed total changes; the discount
    // update itself doesn't change `total`, so this can't loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedCouponCode, total]);

  const validItems = items.filter((i) => i.name.trim());
  // The empty-cart error describes a state that no longer holds once an item is
  // in the cart — clear it then instead of leaving it on screen.
  const cartHasItems = validItems.length > 0;
  useEffect(() => {
    if (cartHasItems) setStepError((current) => (current === EMPTY_CART_ERROR ? '' : current));
  }, [cartHasItems]);
  const allDropoffsHaveAddress = dropoffs.every((s) => !!s.address.street);
  const hasDropoff = dropoffs.length > 0 && allDropoffsHaveAddress;
  const hasPickup = !!pickupAddress.street;
  const currentService = serviceType ? SERVICE_BY_ID[serviceType] : null;
  const currentStep = STEPS[stepIndex];

  // The signed-in customer's own contact, used by the dropoff cards'
  // "Use my info" quick-fill (most deliveries are to oneself). Read once
  // from the auth session — read-only, never mutated here.
  const selfContact = useMemo(() => {
    const u = getAuthSession()?.user;
    return { name: u?.name?.trim() ?? '', phone: u?.phone?.trim() ?? '' };
  }, []);

  // The shared OrderWizardShell scopes its own `.dark-mode` root, so read the
  // customer module's stored dark-mode preference (same per-user scoped key the
  // CustomerDashboardLayout uses) to drive it — otherwise the shell's outer
  // background would stay light while the cards inside render dark.
  const isDark = useMemo(
    () => readScopedDarkMode('customer', getAuthSession()?.user?.id ?? null),
    [],
  );

  // Merchant brand + the customer's own photo drive the map-pin imagery —
  // pickup shows the company logo, the first dropoff shows the customer's
  // avatar — matching the merchant Add-order wizard and every tracking map.
  // (Hooks live above the early return so their order is unconditional.)
  const merchantBrand = useMerchantBrand();
  const [customerAvatar, setCustomerAvatar] = useState<string | null>(() => getStoredCustomerAvatarUrl());
  useEffect(() => {
    const refresh = () => setCustomerAvatar(getStoredCustomerAvatarUrl());
    refresh();
    window.addEventListener(CUSTOMER_AVATAR_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(CUSTOMER_AVATAR_UPDATED_EVENT, refresh);
  }, []);

  // Wallet payment. The balance is read each time the wizard opens and again
  // whenever the wallet changes. A wallet in another currency than the store's
  // cannot pay for its orders, so it counts as unknown here (the server refuses
  // it as well).
  const { wallet, walletLoaded, reloadWallet } = useWalletBalance(show);
  const [showWalletTopUp, setShowWalletTopUp] = useState(false);
  const walletBalance = wallet && wallet.currency.toUpperCase() === String(merchantBrand.currency).toUpperCase()
    ? wallet.balance
    : null;
  const payableTotal = Math.max(0, total - (appliedCoupon?.discount ?? 0));
  // The wallet pays the whole order or nothing. If the chosen wallet stops
  // covering it (the total grew, or a draft was saved with the wallet when it
  // was fuller), fall back to the default method and say so rather than let
  // the order be refused at the very last step.
  useEffect(() => {
    if (paymentMethod !== 'wallet' || !walletLoaded || assignmentStatus !== 'idle') return;
    if (walletCoversOrder(walletBalance, payableTotal)) return;
    setPaymentMethod(DEFAULT_PAYMENT_METHOD);
    setStepError('Your wallet balance no longer covers this order, so the payment method was changed to cash. Check the options step.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMethod, walletLoaded, walletBalance, payableTotal, assignmentStatus]);

  // Card payment, collected on the store's own Stripe account. The card is
  // authorised in `CardPaymentModal` and captured by the server when the order
  // is placed, so nothing is charged unless an order results. An authorised
  // payment is remembered here: if the connection drops between paying and
  // placing, the next attempt reuses it instead of authorising a second time.
  const storeCard = useStoreCardConfig(show);
  const [cardSession, setCardSession] = useState<{
    clientSecret: string;
    amountCents: number;
    currency: string;
    resolve: (authorised: boolean) => void;
  } | null>(null);
  const authorisedIntentRef = useRef<string | null>(null);
  const uncertainPlaceRef = useRef(false);
  const collectingCardRef = useRef(false);
  useEffect(() => {
    if (paymentMethod !== 'card' || !storeCard.loaded || storeCard.available || assignmentStatus !== 'idle') return;
    setPaymentMethod(DEFAULT_PAYMENT_METHOD);
    setStepError('This store no longer takes card payments, so the payment method was changed to cash. Check the options step.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMethod, storeCard.loaded, storeCard.available, assignmentStatus]);
  const placeLabel = paymentMethod === 'card' && cardNeedsPayment(payableTotal) ? 'Pay and place order' : submitLabel;

  if (!show) return null;

  /* ---- Item list helpers ---- */
  const { updateItem, addCatalogItem, removeItem } = createItemHandlers({ items, setItems });

  /* ---- Address helpers ---- */
  const { selectPickupSaved, onUsePickupCustom } = createPickupHandlers({
    savedAddresses,
    setPickupSavedId,
    setPickupAddress,
    setPickupLat,
    setPickupLng,
  });
  const {
    updateDropoff,
    selectDropoffSaved,
    selectRecentDropoff,
    addDropoffStop,
    removeDropoffStop,
    moveDropoffStop,
    toggleDropoffExpanded,
  } = createDropoffHandlers({ dropoffs, savedAddresses, setDropoffs });

  /* ---- Save a custom address to the address book, then anchor the
     section to it (immediate persistence per the saved-address-first
     flow). Shared shape: a street (falling back to the pin coords when
     only a pin was dropped) + the structured FK ids + lat/lng. On success
     the new option is appended to `savedAddresses` and selected, flipping
     the card into read-only saved mode. ---- */
  const pinFallbackStreet = (street: string, lat: number | null, lng: number | null): string => {
    const s = street.trim();
    if (s) return s;
    return lat != null && lng != null ? `Pinned location (${lat.toFixed(5)}, ${lng.toFixed(5)})` : '';
  };

  const onSavePickupCustom = async (label: string) => {
    const { address } = await createAddress({
      label,
      street: pinFallbackStreet(pickupAddress.street, pickupLat, pickupLng),
      postal_code: pickupAddress.postalCode.trim() || undefined,
      country_id: pickupAddress.country_id,
      state_id: pickupAddress.state_id,
      city_id: pickupAddress.city_id,
      latitude: pickupLat,
      longitude: pickupLng,
    });
    const opt = apiToOption(address);
    setSavedAddresses((prev) => [...prev, opt]);
    setPickupSavedId(opt.id);
    setPickupAddress(opt.address);
    setPickupLat(opt.latitude);
    setPickupLng(opt.longitude);
  };

  const onSaveDropoffCustom = async (index: number, label: string) => {
    const stop = dropoffs[index];
    if (!stop) return;
    const { address } = await createAddress({
      label,
      street: pinFallbackStreet(stop.address.street, stop.lat, stop.lng),
      postal_code: stop.address.postalCode.trim() || undefined,
      country_id: stop.address.country_id,
      state_id: stop.address.state_id,
      city_id: stop.address.city_id,
      latitude: stop.lat,
      longitude: stop.lng,
    });
    const opt = apiToOption(address);
    setSavedAddresses((prev) => [...prev, opt]);
    updateDropoff(index, {
      savedId: opt.id,
      address: opt.address,
      lat: opt.latitude,
      lng: opt.longitude,
    });
  };

  const onSelectService = (id: CustomerServiceType) => {
    setServiceType(id);
    // Snap the service's seed speed onto the merchant's configured keys
    // (falls back to the raw seed while rates are still loading).
    setDeliveryType(snapToMerchantKey(id, SERVICE_BY_ID[id].defaultDelivery));
    setStepError('');
  };

  // Per-stop "Pin on map" used to live as its own tab on the dropoff
  // card. Both pickup and dropoff now use the shared AddressInput
  // component which owns its own pin button via MapModalProvider, so
  // the wizard no longer needs a separate openMapPicker / openPickupPin
  // wrapper here.

  /* ---- Package details: weight-unit switch (converts the entered value) ---- */
  const handleWeightUnitChange = (next: string) => {
    if (next === weightUnit) return;
    const current = parseFloat(packageWeightInput);
    if (Number.isFinite(current) && current > 0) {
      const toKg = (u: string) => WEIGHT_UNIT_TO_KG[u as keyof typeof WEIGHT_UNIT_TO_KG] ?? 1;
      const converted = (current * toKg(weightUnit)) / toKg(next);
      const precision = WEIGHT_UNIT_PRECISION[next as keyof typeof WEIGHT_UNIT_PRECISION] ?? 2;
      const fixed = converted.toFixed(precision);
      // Trim "5.50" → "5.5" but leave "5" alone.
      setPackageWeightInput(fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed);
    }
    setWeightUnit(next);
  };

  /* ---- Live in-map pin session (drag the map + confirm) ----
     Mirrors the merchant Add Order flow: the customer opens the side map,
     pans it to their location, and confirms; the center is reverse-geocoded
     to a full address which — with the coords — is written back into the
     pickup or the active dropoff. */
  const reverseGeocodeIntoDraft = (point: { lat: number; lng: number }) => {
    setPinDraftLoading(true);
    const req = ++pinReqRef.current;
    reverseGeocodeStructured(point)
      .then((res) => {
        // Guard against a slow response overwriting a newer pan.
        if (req !== pinReqRef.current) return;
        if (res) {
          const a = res.address;
          const line = [a.street, a.city, a.state, a.postalCode, a.country].filter(Boolean).join(', ') || res.displayName;
          setPinDraftAddress(line);
          setPinDraftValue({
            street: a.street || res.displayName,
            city: a.city, state: a.state, postalCode: a.postalCode, country: a.country,
            country_id: null, state_id: null, city_id: null,
          });
        } else {
          setPinDraftAddress(`${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`);
          setPinDraftValue(null);
        }
      })
      .catch(() => {
        // The lookup for THIS spot failed. Whatever address is in the draft
        // belongs to an earlier spot, and confirming would file it against
        // these coordinates — so drop it and show the coordinates instead.
        if (req !== pinReqRef.current) return;
        setPinDraftAddress(`${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`);
        setPinDraftValue(null);
      })
      .finally(() => { if (req === pinReqRef.current) setPinDraftLoading(false); });
  };

  const startMapSelection = (target: MapSelectionTarget) => {
    const pinOf = (s?: DropoffStop | null) =>
      s && s.lat != null && s.lng != null ? { lat: s.lat, lng: s.lng } : null;
    const pickupPin = pickupLat != null && pickupLng != null ? { lat: pickupLat, lng: pickupLng } : null;
    const existing = target.kind === 'pickup' ? pickupPin : pinOf(dropoffs[target.index]);

    // No pin yet: open where the order already is — the pickup for a drop-off,
    // a pinned drop-off for the pickup — so the customer starts in the right
    // city. The fixed fallback is only for an order with nothing placed.
    const otherEnd = target.kind === 'pickup'
      ? dropoffs.map(pinOf).find(Boolean) ?? null
      : pickupPin ?? dropoffs.filter((_, i) => i !== target.index).map(pinOf).find(Boolean) ?? null;
    const seed = existing ?? otherEnd ?? { lat: 23.8103, lng: 90.4125 };

    const session = ++pinSeedRef.current;
    pinSeedPointRef.current = seed;
    pinMovedRef.current = false;
    setMapSelectionTarget(target);
    setPinSessionStart(seed);
    setPinDraftCenter(seed);
    setPinDraftAddress('');
    setPinDraftValue(null);
    // The map overlay opens itself while a pin session is live (mapSelectionTarget
    // !== null), so we no longer force the preview flag on — that way confirming
    // or cancelling the pin closes the overlay instead of leaving a preview open.
    reverseGeocodeIntoDraft(seed);

    // An address was typed but never pinned: take the map to it. Skipped once
    // the customer has moved the map themselves, or opened another session.
    if (!existing) {
      const typed = formatAddressString(
        target.kind === 'pickup' ? pickupAddress : dropoffs[target.index]?.address ?? emptyAddress(),
      ).trim();
      if (typed) {
        void geocodeAddress(typed)
          .then((hit) => {
            if (!hit || session !== pinSeedRef.current || pinMovedRef.current) return;
            const found = { lat: hit.lat, lng: hit.lng };
            pinSeedPointRef.current = found;
            setPinSessionStart(found);
            setPinDraftCenter(found);
            reverseGeocodeIntoDraft(found);
          })
          .catch(() => { /* stay on the seed */ });
      }
    }
  };

  const handlePinDraftMove = (point: { lat: number; lng: number }) => {
    // ~30 m: beyond the map settling on the spot it was sent to.
    const seedPoint = pinSeedPointRef.current;
    if (!seedPoint || Math.abs(point.lat - seedPoint.lat) > 0.0003 || Math.abs(point.lng - seedPoint.lng) > 0.0003) {
      pinMovedRef.current = true;
    }
    setPinDraftCenter(point);
    // The address in the draft describes the spot the map just left. Clear it
    // now, not when the new lookup lands, so it can never be confirmed here.
    setPinDraftValue(null);
    reverseGeocodeIntoDraft(point);
  };

  const clearPinSession = () => {
    pinSeedRef.current += 1;
    setMapSelectionTarget(null);
    setPinSessionStart(null);
    setPinDraftCenter(null);
    setPinDraftAddress('');
    setPinDraftValue(null);
    setPinDraftLoading(false);
  };

  const confirmPinSession = () => {
    if (!mapSelectionTarget || !pinDraftCenter) { clearPinSession(); return; }
    const coords = pinDraftCenter;
    const addr = pinDraftValue;
    if (mapSelectionTarget.kind === 'pickup') {
      if (addr) setPickupAddress(addr);
      setPickupLat(coords.lat);
      setPickupLng(coords.lng);
      setPickupSavedId(null);
    } else {
      const patch: Partial<DropoffStop> = { lat: coords.lat, lng: coords.lng, savedId: null };
      if (addr) patch.address = addr;
      updateDropoff(mapSelectionTarget.index, patch);
    }
    clearPinSession();
  };

  /* ---- Step navigation ---- */
  // Everything a step check reads apart from WHICH step is being checked.
  const stepValidationArgs = {
    serviceType, currentService, hasPickup, dropoffs,
    maxDropoffs: MAX_DROPOFFS, validItems,
    description, deliveryType, scheduledDate, scheduledTime,
    fulfillmentType: fulfillment ?? 'takeaway',
  };
  const validateStep = (): string | null =>
    validateStepHelper({ stepKey: currentStep.key, ...stepValidationArgs });
  const openStepWithError = (stepKey: (typeof STEPS)[number]['key'], message: string) => {
    setStepError(message);
    setStepIndex(Math.max(0, STEPS.findIndex((s) => s.key === stepKey)));
    scrollBodyToTop();
  };

  const goNext = () => {
    // Card is always valid — selecting a saved card is optional (it charges
    // that card); "Add new card" / no selection means pay by card on delivery,
    // matching the merchant grid. So no card-selection gate here.
    const err = validateStep();
    if (err) {
      setStepError(err);
      scrollBodyToTop();
      return;
    }
    // The store is chosen on the Delivery step, after the items: switching it
    // re-reads every line's stock for the new branch, and a line that was
    // fine at the first store can be over the limit at this one. Send the
    // customer back to the quantity now rather than letting the order be
    // refused two steps later.
    if (currentStep.key === 'route') {
      const itemsErr = validateStepHelper({ stepKey: 'details', ...stepValidationArgs });
      if (itemsErr) {
        openStepWithError('details', itemsErr);
        return;
      }
    }
    setStepError('');
    setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  };
  const goBack = () => {
    setStepError('');
    setStepIndex((i) => Math.max(i - 1, 0));
  };
  const goToStep = (idx: number) => {
    if (idx < stepIndex) {
      setStepError('');
      setStepIndex(idx);
    }
  };

  /* ---- Payload assembly (shared by Place order + Save draft) ----
     Assemble the wizard's collected state into the backend order-draft shape.
     Both submission paths call this so a draft persists the exact same order a
     live create would — only `is_draft` (set by the parent's save handler)
     differs. Callers guard `serviceType` + `currentService` non-null first. */
  const buildOrderDraftPayload = () =>
    buildOrderPayload({
      serviceType: serviceType!, currentService: currentService!,
      pickupAddress, pickupLat, pickupLng, pickupNotes,
      dropoffs,
      // The normalized wire key — merchant-configured keys verbatim,
      // legacy 'same_day' billed as 'express' when unconfigured.
      deliveryType: effectiveDeliveryType,
      paymentMethod, selectedCardId, priority, notes,
      otherPaymentDetails,
      validItems, description, scheduledDate, scheduledTime,
      tenantTimezone: getMerchantTimezone(),
      total, routedTo: currentService!.routesTo,
      // Customer flow is auto-dispatch — the customer never pins a driver.
      driverName: null,
      branchId: selectedBranchId,
      couponCode: appliedCoupon?.code,
      tags,
      fulfillmentType: fulfillment ?? 'takeaway',
      measurementMode, packageWeightInput, weightUnit,
      packageLengthCm, packageWidthCm, packageHeightCm, packageType,
      autoWeightKg,
    });

  // Enough entered to be worth saving as a draft — at least one real item, a
  // delivery address, or an errand description. Gates the "Save draft" button
  // so a blank wizard can't create an empty draft.
  const canSaveDraft =
    validItems.length > 0 ||
    description.trim() !== '' ||
    dropoffs.some((d) => !!d.address.street?.trim());

  /* ---- Save draft ----
     Persist the current wizard state as a draft order (status='draft'; no
     dispatch / charge / notify / stock / coupon consume until the customer
     publishes it from their orders list). Available on every step via the
     footer's secondary button. The parent posts with is_draft=true, shows the
     "Draft saved." toast, and refreshes the list; the wizard just closes.

     Nothing has to be finished first: a draft can be reopened from the orders
     list ("Continue editing") and completed there, so a half-built order is
     saved as it stands. Only a blank one is not (`canSaveDraft`). While a
     draft is being edited the parent's handler saves over that draft, so this
     never creates a second one. */
  const handleSaveDraft = async () => {
    if (!onSaveDraft || savingDraft || isSubmitting) return;
    if (!serviceType || !currentService) return;
    const payload = buildOrderDraftPayload();
    setSavingDraft(true);
    try {
      await onSaveDraft(payload);
      onClose();
    } catch {
      // Parent surfaces the error toast — keep the wizard open so the
      // customer can adjust and retry.
    } finally {
      setSavingDraft(false);
    }
  };

  /* ---- Submission with assignment flow ----
     * 1. Submit the order via onSubmit (parent posts to /customer/orders).
     * 2. Backend broadcasts to the top-N nearest online drivers.
     * 3. We poll /customer/orders/{n}/assignment-status every 4 s and
     *    update the overlay state off real backend status:
     *      broadcasting → "Notifying N drivers..." + countdown
     *      accepted     → "Driver assigned!" with the winner's name
     *      pending      → broadcast window expired → "Sent to merchant"
     * 4. Polling stops on any terminal state, then the modal closes
     *    after a short pause so the customer can read the outcome. */
  /** Start the card payment for this order and wait for the customer to
   *  authorise their card. Returns the authorised payment's id, or null when
   *  they cancelled or it could not be started (the reason is pinned above the
   *  step). The amount comes from the server's own price, not from this page. */
  const collectCardAuthorisation = async (): Promise<string | null> => {
    if (authorisedIntentRef.current) return authorisedIntentRef.current;
    // A second click while the card step is already open does nothing.
    if (collectingCardRef.current) return null;
    collectingCardRef.current = true;
    try {
      const intent = await createCardPaymentIntent(draftToCreatePayload(buildOrderDraftPayload()));
      const authorised = await new Promise<boolean>((resolve) => {
        setCardSession({
          clientSecret: intent.client_secret,
          amountCents: intent.amount_cents,
          currency: intent.currency,
          resolve,
        });
      });
      setCardSession(null);
      if (!authorised) return null;
      authorisedIntentRef.current = intent.payment_intent_id;
      return intent.payment_intent_id;
    } catch (err) {
      setCardSession(null);
      setStepError(err instanceof Error ? err.message : 'Card payment could not be started. You have not been charged.');
      scrollBodyToTop();
      return null;
    } finally {
      collectingCardRef.current = false;
    }
  };

  const handlePlaceOrder = async () => {
    const err = validateStep();
    if (err) {
      setStepError(err);
      scrollBodyToTop();
      return;
    }
    if (!serviceType || !currentService) return;
    // A slot picked near "now" can lapse between the picker and Place order.
    // The backend only HOLDS an order whose scheduled_at is still in the
    // future; a lapsed one would broadcast immediately while the overlay
    // still says "Order scheduled". Re-check freshness here so the two agree.
    if (deliveryType === 'scheduled' && scheduledDate && scheduledTime) {
      // Judge "past" against the MERCHANT-tz wall clock — the same anchoring the
      // payload's scheduled_at and the backend hold gate use. A browser-local
      // parse would let an offset customer pass a slot the backend treats as
      // past (broadcasting immediately while the overlay says "scheduled"), or
      // wrongly reject a valid future slot.
      const iso = wallTimeToUtcIso(scheduledDate, scheduledTime, getMerchantTimezone());
      const when = iso ? new Date(iso).getTime() : NaN;
      if (!Number.isFinite(when) || when <= Date.now()) {
        setStepError('That time has already passed — reopen the picker and choose a later slot.');
        scrollBodyToTop();
        return;
      }
    }
    setStepError('');

    // Card: authorise first (a no-op when an earlier attempt already did), so
    // the order is only placed with a payment the server can capture.
    let cardIntentId: string | null = null;
    if (paymentMethod === 'card' && cardNeedsPayment(payableTotal)) {
      cardIntentId = await collectCardAuthorisation();
      if (!cardIntentId) return;
    }

    setAssignmentStatus('finding');

    const payload = cardIntentId
      ? { ...buildOrderDraftPayload(), payment_intent_id: cardIntentId }
      : buildOrderDraftPayload();

    try {
      const result = await onSubmit(payload);
      authorisedIntentRef.current = null;
      uncertainPlaceRef.current = false;
      if (result && typeof result === 'object' && 'orderNumber' in result && typeof result.orderNumber === 'string') {
        setCreatedOrderNumber(result.orderNumber);
      }
    } catch (err) {
      if (cardIntentId) {
        // The card was authorised but the order was refused (or never answered).
        // Say plainly that nothing was charged, and keep the authorisation for
        // the next try unless the API says it can no longer be used.
        if (!keepsAuthorisation(orderErrorCode(err))) authorisedIntentRef.current = null;
        const cardMessage = placeFailureMessage(err, uncertainPlaceRef.current);
        uncertainPlaceRef.current = !(err instanceof OrderApiError);
        setAssignmentStatus('idle');
        const refusal = err instanceof Error ? err.message : '';
        if (isStockRefusal(refusal)) {
          openStepWithError('details', cardMessage);
          refreshPickedLines();
        } else if (orderErrorCode(err) === 'draft_incomplete') {
          openStepWithError('route', cardMessage);
        } else {
          setStepError(cardMessage);
          scrollBodyToTop();
        }
        return;
      }
      // Parent surfaces errors via its own toast — reset the overlay so
      // the customer can retry from the Review step instead of being
      // stuck on a stale "Placing your order..." card.
      setAssignmentStatus('idle');
      // Stock ran short after the item was picked. The toast is gone in a few
      // seconds and Review has no quantity to change, so reopen the Items
      // step with the server's message pinned above it.
      const message = err instanceof Error ? err.message : '';
      if (isStockRefusal(message)) {
        openStepWithError('details', message);
        // The stock figures on the picked lines are now known to be stale:
        // read them again (for the store being ordered from) so each row
        // shows the limit the message names.
        refreshPickedLines();
      } else if (orderErrorCode(err) === 'draft_incomplete') {
        // A delivery draft with no address cannot be placed. The address is
        // entered on the Delivery step, so open it with the server's reason.
        openStepWithError('route', message);
      }
      return;
    }

    // Store pickup — the customer collects at the store, so there is no
    // driver involved. Park on a ready-to-collect confirmation, then close.
    // Checked BEFORE the scheduled branch so a scheduled store pickup shows
    // the no-driver "ready to collect" copy instead of the driver-promising
    // "we'll line up a driver" scheduled card.
    if (isStorePickup) {
      setAssignmentStatus('store_pickup');
      pollTimerRef.current = window.setTimeout(() => onClose(), 3200);
      return;
    }

    // Scheduled-for-later orders are held server-side until their slot, so
    // park on a "scheduled" confirmation. The order is already created; the
    // merchant dispatches it near the scheduled time.
    if (deliveryType === 'scheduled' && scheduledDate && scheduledTime) {
      setAssignmentStatus('scheduled');
      pollTimerRef.current = window.setTimeout(() => onClose(), 3200);
      return;
    }

    // Live delivery order — it's committed server-side and dispatch continues
    // there (broadcast / auto-assign / manual). Park on a simple "placed"
    // confirmation and close; the customer gets a push + bell notification
    // the moment a driver takes it, so the wizard never polls assignment
    // status or surfaces dispatch progress.
    setAssignmentStatus('placed');
    pollTimerRef.current = window.setTimeout(() => onClose(), 3200);
  };

  // Cancel any pending auto-close timer when the modal unmounts so it
  // doesn't outlive the component.
  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) clearTimeout(pollTimerRef.current);
    };
  }, []);

  // Manual dismissal for the assignment overlay. By the time the overlay shows
  // the order is already placed server-side, so closing just cancels the
  // auto-close timer and returns the customer to their orders list (where
  // they keep tracking). Resets the status so a stale overlay can't reappear
  // on reopen.
  const handleDismissOverlay = () => {
    if (pollTimerRef.current !== null) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setAssignmentStatus('idle');
    onClose();
  };

  const isLastStep = currentStep.key === 'review';
  // The manual map-preview toggle lives ONLY on the Review step — a single,
  // opt-in "check my route before I place it" glance. It used to also render on
  // the Route step, which made the map feel like it kept flipping between
  // shown/hidden as the customer moved through the wizard. Pinning a drop-off on
  // the Route step still opens the map on demand (via `mapSelectionTarget`
  // below, independent of this flag), so nothing is lost — the pickup is a
  // fixed branch and drop-offs keep their inline "Set on map" pin flow.
  const mapEligibleStep = currentStep.key === 'review';
  // Keep the map open whenever a live pin session is running, even if the
  // customer toggled it off, so they can see what they're pinning.
  const mapPanelOpen = (showMap && mapEligibleStep) || mapSelectionTarget !== null;

  // Build pickup + dropoff markers from the current wizard state. Empty
  // marker list = nothing to plot yet (the customer hasn't pinned or
  // typed an address) and the map renders an empty backdrop.
  const mapMarkers = useMemo<MapMarker[]>(() => {
    const out: MapMarker[] = [];
    if (typeof pickupLat === 'number' && typeof pickupLng === 'number') {
      const brandName = merchantBrand.name?.trim();
      out.push({
        id: 'pickup',
        lat: pickupLat,
        lng: pickupLng,
        type: 'pickup',
        // Company logo pin — same imagery as the merchant wizard and every
        // tracking map. Brand-name label drives the initials fallback.
        label: brandName || 'P',
        // Canonical `Role · Identity` caption pill, matching every other
        // order-map surface.
        caption: brandName ? `Pickup · ${brandName}` : 'Pickup',
        avatar: merchantBrand.logoUrl ?? undefined,
      });
    }
    dropoffs.forEach((stop, idx) => {
      if (typeof stop.lat === 'number' && typeof stop.lng === 'number') {
        const recipient = stop.recipientName?.trim();
        const captionPrefix = dropoffs.length > 1 ? `Drop off ${idx + 1}` : 'Drop off';
        out.push({
          id: `dropoff-${idx}`,
          lat: stop.lat,
          lng: stop.lng,
          type: 'dropoff',
          label: String(idx + 1),
          caption: recipient ? `${captionPrefix} · ${recipient}` : captionPrefix,
          // First stop is the customer's own delivery — show their photo,
          // mirroring the dropoff pin on the tracking maps. Extra stops are
          // free-form recipients (no avatar exists) and keep numbered pins,
          // same as the merchant wizard.
          avatar: idx === 0 ? customerAvatar ?? undefined : undefined,
        });
      }
    });
    return out;
  }, [pickupLat, pickupLng, dropoffs, merchantBrand.name, merchantBrand.logoUrl, customerAvatar]);

  // Road-snapped route preview through pickup → every pinned dropoff — the
  // same OSRM hook + canonical line color the merchant wizard's map pane
  // draws, so the customer's route preview no longer shows floating pins
  // with no line. Withheld (no straight-line fallback) until real road
  // geometry arrives, matching every other surface's contract.
  const routeWaypoints = useMemo(() => {
    if (typeof pickupLat !== 'number' || typeof pickupLng !== 'number') return null;
    const dropPts = dropoffs
      .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
      .map((s) => ({ lat: s.lat as number, lng: s.lng as number }));
    if (dropPts.length === 0) return null;
    return [{ lat: pickupLat, lng: pickupLng }, ...dropPts];
  }, [pickupLat, pickupLng, dropoffs]);
  const previewRoute = useRoute(routeWaypoints);
  const mapRoutes = useMemo<MapRoute[]>(() => {
    if (!previewRoute.snapped || previewRoute.geometry.length <= 2) return [];
    const out: MapRoute[] = [];
    // Per-leg split so a multi-stop route reads like the merchant Add-order
    // map: the first pickup→drop-off hop is the active brand-blue leg, each
    // later hop is upcoming slate. Single-drop orders yield one blue leg.
    const legGeoms = previewRoute.legs.map((l) => l.geometry).filter((g) => g.length >= 2);
    if (legGeoms.length > 0) {
      legGeoms.forEach((geom, i) => {
        out.push({
          id: `preview-leg-${i}`,
          points: geom,
          color: i === 0 ? ROUTE_COLORS.driverToPickup : ROUTE_COLORS.planned,
          arrows: true,
        });
      });
    } else {
      out.push({ id: 'preview-route', points: previewRoute.geometry, color: ROUTE_COLORS.driverToPickup, arrows: true });
    }
    // Dashed off-road connectors from a pin to its snapped road anchor —
    // the same walking-tail treatment every other surface draws.
    previewRoute.walkingSegments.forEach((seg, i) => {
      out.push({ id: `preview-walk-${i}`, points: [seg.from, seg.to], color: ROUTE_COLORS.driverToPickup, dashed: true });
    });
    return out;
  }, [previewRoute.snapped, previewRoute.geometry, previewRoute.legs, previewRoute.walkingSegments]);

  // Use fitBounds when we have ≥1 marker so the map auto-frames the
  // pickup + dropoffs. When the customer hasn't pinned anything yet we
  // fall back to a single default center so the map doesn't crash.
  const mapFitBounds = useMemo(() => {
    if (mapMarkers.length === 0) return undefined;
    return mapMarkers.map((m) => ({ lat: m.lat, lng: m.lng }));
  }, [mapMarkers]);
  // Default center when no markers exist yet — slight bias to the
  // Dhaka region matches the merchant wizard's fallback.
  const mapCenter = mapMarkers.length === 0 ? { lat: 23.8103, lng: 90.4125 } : undefined;

  // Numbered mid-leg chips ("1", "2", …) placed along each leg, colored to
  // match the leg — the same affordance the merchant Add-order map draws so
  // the customer can read the route sequence at a glance.
  const routeStepMarkers = useMemo<MapMarker[]>(() => {
    if (!previewRoute.snapped || previewRoute.geometry.length <= 2) return [];
    const legGeoms = previewRoute.legs.map((l) => l.geometry).filter((g) => g.length >= 2);
    const geoms = legGeoms.length > 0 ? legGeoms : [previewRoute.geometry];
    const avoid = routeWaypoints ?? [];
    const out: MapMarker[] = [];
    geoms.forEach((geom, i) => {
      const point = pointAlongPathWithClearance(geom, avoid, 0.5);
      if (!point) return;
      out.push({
        id: `route-step-${i + 1}`,
        lat: point.lat,
        lng: point.lng,
        type: 'route-step',
        badge: String(i + 1),
        color: i === 0 ? ROUTE_COLORS.driverToPickup : ROUTE_COLORS.planned,
        label: `Leg ${i + 1}`,
      });
    });
    return out;
  }, [previewRoute.snapped, previewRoute.geometry, previewRoute.legs, routeWaypoints]);

  // Floating "Route summary" card — per-leg distance + ETA with numbered
  // chips matching the line colors, the same card the merchant Add-order map
  // paints top-left. Prefers the router's per-leg road values; falls back to
  // instant haversine shares while the route is still resolving so the card
  // never shows blank rows.
  const legSummary = useMemo<React.ReactNode>(() => {
    if (typeof pickupLat !== 'number' || typeof pickupLng !== 'number') return null;
    const stops = dropoffs.filter(
      (s) => typeof s.lat === 'number' && typeof s.lng === 'number',
    ) as Array<DropoffStop & { lat: number; lng: number }>;
    if (stops.length === 0) return null;
    const pickup = { lat: pickupLat, lng: pickupLng };
    const legHavKm: number[] = [];
    for (let i = 0; i < stops.length; i++) {
      const from = i === 0 ? pickup : { lat: stops[i - 1].lat, lng: stops[i - 1].lng };
      legHavKm.push(haversineDistanceKm(from, { lat: stops[i].lat, lng: stops[i].lng }));
    }
    const havTotal = legHavKm.reduce((a, b) => a + b, 0) || 1;
    const routedLegs = previewRoute.snapped && previewRoute.legs.length >= stops.length ? previewRoute.legs : [];
    const splitMin = (mins: number, share: number) => Math.max(1, Math.round(mins * share));
    const legs: RouteSummaryLeg[] = stops.map((stop, i) => {
      const share = legHavKm[i] / havTotal;
      const routed = routedLegs[i];
      const recipient = stop.recipientName?.trim();
      const fromLabel = i === 0 ? 'Pickup' : `Drop off ${i}`;
      const toLabel = stops.length > 1 ? `Drop off ${i + 1}` : 'Drop off';
      return {
        id: `leg-${i}`,
        label: recipient ? `${fromLabel} → ${toLabel}: ${recipient}` : `${fromLabel} → ${toLabel}`,
        sequence: i + 1,
        color: i === 0 ? ROUTE_COLORS.driverToPickup : ROUTE_COLORS.planned,
        distanceKm: routed?.distanceKm ?? legHavKm[i],
        durationMin: routed?.durationMin ?? splitMin(previewRoute.durationMin, share),
        trafficMin: routed ? etaMinutesFor(routed.durationMin, routed.trafficAware) : splitMin(previewRoute.etaWithTrafficMin, share),
      };
    });
    const waiting = !previewRoute.snapped || previewRoute.geometry.length < 2;
    const note = waiting
      ? {
          text: previewRoute.loading ? 'Finding road route…' : 'Road route unavailable. Line hidden.',
          tone: previewRoute.loading ? ('info' as const) : ('warn' as const),
        }
      : null;
    return <RouteSummaryCard legs={legs} note={note} />;
  }, [pickupLat, pickupLng, dropoffs, previewRoute.snapped, previewRoute.legs, previewRoute.durationMin, previewRoute.etaWithTrafficMin, previewRoute.geometry.length, previewRoute.loading]);

  // "Use my location" / search picks. During a pin session the pick moves the
  // active draft (search-to-drop); outside a session it flies the camera to
  // the point, mirroring the merchant wizard's handleMapFlyToPick.
  const handleMapPick = (point: { lat: number; lng: number }) => {
    if (mapSelectionTarget) {
      // A searched or GPS-picked place is the customer's own choice. Moving
      // the session start is what moves the camera — MapShell centres on
      // `pinSelection.locked` while pinning — so without it the draft jumped
      // to the result while the map (and the pin on it) stayed put. Counting
      // it as a move also stops a late address lookup from pulling the map
      // back to where the session opened.
      const target = { lat: point.lat, lng: point.lng };
      pinSeedPointRef.current = target;
      pinMovedRef.current = true;
      setPinSessionStart(target);
      handlePinDraftMove(target);
      return;
    }
    setFlyTo(point);
    if (flyToTimerRef.current) window.clearTimeout(flyToTimerRef.current);
    flyToTimerRef.current = window.setTimeout(() => setFlyTo(null), 12000);
  };
  useEffect(() => () => {
    if (flyToTimerRef.current) window.clearTimeout(flyToTimerRef.current);
  }, []);

  // Forward-geocode any pickup/dropoff that has address text but no pinned
  // coords so the Review map can plot a marker for it — see useReviewGeocode.
  useReviewGeocode({
    currentStepKey: currentStep.key,
    pickupAddress, pickupLat, pickupLng, dropoffs,
    setPickupLat, setPickupLng, updateDropoff,
  });

  /* ------------------------------------------------------------------ */
  /*  Render: Assignment status overlay                                  */
  /* ------------------------------------------------------------------ */
  if (assignmentStatus !== 'idle') {
    // Friendly "Wed, Jul 1 · 9:00 AM" label for the scheduled-confirmation
    // overlay. Only computed for scheduled orders; null otherwise.
    const scheduledAtLabel =
      deliveryType === 'scheduled' && scheduledDate && scheduledTime
        ? (() => {
            // The picker's date+time are the merchant's wall clock (the payload
            // converts them via wallTimeToUtcIso with the tenant tz). Resolve to
            // that instant and render in merchant tz so the overlay reads the
            // exact scheduled time regardless of the browser zone.
            const tz = getMerchantTimezone();
            const iso = wallTimeToUtcIso(scheduledDate, scheduledTime, tz);
            return iso
              ? formatOrderStamp(iso, tz)
              : `${scheduledDate} ${scheduledTime}`;
          })()
        : null;
    return (
      <AssignmentStatusOverlay
        assignmentStatus={assignmentStatus}
        isDark={isDark}
        currentService={currentService}
        orderNumber={createdOrderNumber}
        scheduledAtLabel={scheduledAtLabel}
        isStorePickup={isStorePickup}
        onDismiss={handleDismissOverlay}
      />
    );
  }

  /* ------------------------------------------------------------------ */
  /*  Render: Fulfillment chooser (pre-wizard gate)                      */
  /* ------------------------------------------------------------------ */
  // First step of the flow — how is this order fulfilled? Takeaway (deliver to
  // the customer) vs Store pickup (the customer collects at the store, no
  // delivery address / driver). Mirrors the merchant chooser; the wizard only
  // mounts once a mode is picked.
  // Editing a draft: nothing of the wizard mounts until the draft has been
  // read and its state rebuilt, so a blank order is never shown in its place.
  // (The draft answers the delivery / store pickup question itself, so the
  // chooser below is skipped once it has loaded.)
  if (opensOnSavedOrder && !draftApplied) {
    const loadError = draftResumeState.status === 'error' ? draftResumeState : null;
    return (
      <DraftLoadScreen
        title={wizardTitle}
        isDark={isDark}
        error={loadError ? loadError.message : null}
        onRetry={loadError?.retryable ? draftResume.retry : undefined}
        onClose={onClose}
        loadingMessage={isReorder ? 'Filling in your last order…' : undefined}
        errorTitle={isReorder ? "Couldn't load that order" : undefined}
      />
    );
  }

  if (fulfillment === null) {
    return (
      <PreWizardScreen title={wizardTitle} isDark={isDark} onClose={onClose}>
        <FulfillmentModeChooser
          audience="customer"
          onSelect={(next) => {
            setFulfillment(next);
            // Store pickup collects at the store — trim to a single (unused)
            // dropoff slot so no stray stops linger from a prior takeaway
            // edit, and drop any applied coupon: the payable total is $0,
            // so a coupon_code must never ride the order payload.
            if (next === 'store_pickup') {
              setDropoffs((prev) => prev.slice(0, 1));
              clearCoupon();
            }
          }}
        />
      </PreWizardScreen>
    );
  }

  /* ------------------------------------------------------------------ */
  /*  Render: Wizard                                                     */
  /* ------------------------------------------------------------------ */
  // The first active branch is auto-selected (useBranchSelection) so the wizard
  // opens straight on the items step — there's no separate branch-picker screen.
  // Multi-branch merchants let the customer switch stores from the read-only
  // "Pickup location" dropdown on the Delivery step.

  return (
    <>
    <OrderWizardShell
      dark={isDark}
      contentWidthClass="mx-auto w-full max-w-4xl"
      mapFullscreen={false}
      mapPaneVisible={false}
      errors={{ stepError }}
      header={
        <OrderWizardHeaderBar
          title={wizardTitle}
          steps={STEPS}
          stepIndex={stepIndex}
          onJumpToStep={goToStep}
          // The customer wizard only allows jumping to a completed step (or the
          // current one) — never forward, so validation on Continue is never
          // skipped. goToStep itself also enforces `idx < stepIndex`.
          canJumpTo={(idx) => idx < stepIndex || idx === stepIndex}
          // Back / close ask before binning a part-built order (merchant parity).
          onBack={() => setShowExitConfirm(true)}
          onClose={() => setShowExitConfirm(true)}
          showPrevious={stepIndex > 0}
          onPrevious={goBack}
          isLastStep={isLastStep}
          onContinue={goNext}
          submit={{
            label: placeLabel,
            onSubmit: handlePlaceOrder,
            isSubmitting,
            disabled: isSubmitting || couponValidating,
          }}
          // Previous / Continue / submit + the map toggle now render in the
          // pinned footer bar (OrderWizardFooterBar via the shell `footer`),
          // matching the merchant wizard; the header keeps only the back arrow,
          // title, stepper, and close.
          showActions={false}
          hideStepper={false}
        />
      }
      footer={
        <OrderWizardFooterBar
          showPrevious={stepIndex > 0}
          onPrevious={goBack}
          isLastStep={isLastStep}
          onContinue={goNext}
          mapToggle={{
            eligible: mapEligibleStep,
            active: mapPanelOpen,
            onToggle: () => setShowMap((v) => !v),
          }}
          submit={{
            label: placeLabel,
            onSubmit: handlePlaceOrder,
            isSubmitting,
            disabled: isSubmitting || couponValidating,
          }}
          // "Save draft" — shown on every step when the parent wired a save
          // handler and the customer has entered enough to resume later.
          // Persists status='draft' without dispatching / charging.
          secondaryAction={onSaveDraft ? {
            label: 'Save draft',
            onSubmit: handleSaveDraft,
            isSubmitting: savingDraft,
            disabled: savingDraft || isSubmitting || !canSaveDraft,
          } : undefined}
        />
      }
      exitConfirm={{
        // Same discard-confirm the merchant wizard shows, so leaving a
        // half-built order is always a deliberate choice. "Save draft" is the
        // third way out, offered once there's enough entered to persist.
        open: showExitConfirm,
        // Leaving an edited draft bins only the changes — the draft itself
        // is still in the orders list as it was last saved.
        title: isEditingDraft ? 'Discard your changes?' : 'Discard this order?',
        message: isEditingDraft
          ? 'Your draft stays as it was last saved.'
          : 'Your progress will be lost and nothing will be saved.',
        onConfirm: () => {
          setShowExitConfirm(false);
          onClose();
        },
        onCancel: () => setShowExitConfirm(false),
        saveDraft: onSaveDraft && canSaveDraft ? {
          label: 'Save draft',
          // handleSaveDraft closes the wizard itself on success and leaves it
          // open (parent toasts the error) on failure.
          onAction: () => {
            setShowExitConfirm(false);
            void handleSaveDraft();
          },
        } : undefined,
      }}
    >
      <WizardBody
        currentStepKey={currentStep.key}
        isStorePickup={isStorePickup}
        selectedBranch={selectedBranch}
        branches={branches}
        selectedBranchId={selectedBranchId}
        onSelectBranch={setSelectedBranchId}
        startMapSelection={startMapSelection}
        mapSelectionTarget={mapSelectionTarget}
        measurementMode={measurementMode} setMeasurementMode={setMeasurementMode}
        packageWeightInput={packageWeightInput} setPackageWeightInput={setPackageWeightInput}
        weightUnit={weightUnit} onWeightUnitChange={handleWeightUnitChange}
        packageLengthCm={packageLengthCm} setPackageLengthCm={setPackageLengthCm}
        packageWidthCm={packageWidthCm} setPackageWidthCm={setPackageWidthCm}
        packageHeightCm={packageHeightCm} setPackageHeightCm={setPackageHeightCm}
        packageType={packageType} setPackageType={setPackageType}
        itemsWeightKg={itemsWeightKg} itemsDimensionsCm={itemsDimensionsCm}
        weightManuallyEdited={weightManuallyEdited} setWeightManuallyEdited={setWeightManuallyEdited}
        dimensionsManuallyEdited={dimensionsManuallyEdited} setDimensionsManuallyEdited={setDimensionsManuallyEdited}
        serviceType={serviceType} onSelectService={onSelectService}
        currentService={currentService}
        savedAddresses={savedAddresses} addressesLoaded={addressesLoaded}
        pickupSavedId={pickupSavedId}
        pickupLat={pickupLat} pickupLng={pickupLng}
        setPickupLat={setPickupLat} setPickupLng={setPickupLng}
        pickupAddress={pickupAddress} setPickupAddress={setPickupAddress}
        pickupNotes={pickupNotes} setPickupNotes={setPickupNotes}
        selectPickupSaved={selectPickupSaved} onUsePickupCustom={onUsePickupCustom}
        onSavePickupCustom={onSavePickupCustom} onSaveDropoffCustom={onSaveDropoffCustom}
        dropoffs={dropoffs} recentDestinations={recentDestinations}
        onDismissRecentDestination={onDismissRecentDestination}
        onClearRecentDestinations={onClearRecentDestinations}
        updateDropoff={updateDropoff} selectDropoffSaved={selectDropoffSaved}
        selectRecentDropoff={selectRecentDropoff} moveDropoffStop={moveDropoffStop}
        removeDropoffStop={removeDropoffStop}
        addDropoffStop={addDropoffStop}
        toggleDropoffExpanded={toggleDropoffExpanded}
        selfContact={selfContact}
        items={items} description={description} setDescription={setDescription}
        updateItem={updateItem} onCatalogPick={addCatalogItem} removeItem={removeItem}
        deliveryType={deliveryType} setDeliveryType={setDeliveryType}
        autoDeliveryType={autoDeliveryType} setAutoDeliveryType={setAutoDeliveryType}
        deliveryRates={deliveryRates} quotedTypeFees={quotedTypeFees}
        pricingStrategy={pricingStrategy}
        quoteLoaded={!!deliveryQuote}
        priority={priority} setPriority={setPriority}
        scheduledDate={scheduledDate} setScheduledDate={setScheduledDate}
        scheduledTime={scheduledTime} setScheduledTime={setScheduledTime}
        paymentMethod={paymentMethod} setPaymentMethod={setPaymentMethod}
        // The saved-card picker is gone: a card is entered in Stripe's form when
        // the order is paid, so there is no stored card to choose.
        savedCards={[]}
        selectedCardId={selectedCardId} setSelectedCardId={setSelectedCardId}
        notes={notes} setNotes={setNotes}
        cashAmount={cashAmount} setCashAmount={setCashAmount}
        otherPaymentDetails={otherPaymentDetails} setOtherPaymentDetails={setOtherPaymentDetails}
        orderTotal={payableTotal}
        currency={merchantBrand.currency}
        walletBalance={walletBalance}
        onTopUpWallet={() => setShowWalletTopUp(true)}
        cardAvailable={storeCard.available}
        // Valid on-demand speed to fall back to when the customer flips
        // "Scheduled" → "Dispatch now" — a merchant-configured key (never the
        // raw 'standard' literal, which a merchant may not offer).
        onDemandDefaultDeliveryType={snapToMerchantKey(serviceType, 'standard')}
        validItems={validItems}
        deliveryFee={deliveryFee} deliveryFeeBreakdown={deliveryFeeBreakdown}
        distanceKm={previewDistanceKm}
        tags={tags} setTags={setTags}
        couponInput={couponInput} setCouponInput={setCouponInput}
        appliedCoupon={appliedCoupon} couponError={couponError} couponValidating={couponValidating}
        onApplyCoupon={applyCoupon} onClearCoupon={clearCoupon}
        goToStep={goToStep}
      />
    </OrderWizardShell>

    {/* Wallet top-up from the Wallet payment option — the same modal the wallet
        page uses; it sits above the wizard (its own z-index). */}
    <WalletTopUpModal
      show={showWalletTopUp}
      currency={merchantBrand.currency}
      onClose={() => setShowWalletTopUp(false)}
      onSuccess={() => {
        setShowWalletTopUp(false);
        reloadWallet();
      }}
    />

    {/* Card step of "Pay and place order" — Stripe's form on the STORE's account.
        Authorises only; the order is placed (and the card charged) right after. */}
    {cardSession && storeCard.available && (
      <CardPaymentModal
        clientSecret={cardSession.clientSecret}
        publishableKey={storeCard.publishableKey}
        amountCents={cardSession.amountCents}
        currency={cardSession.currency}
        onAuthorised={() => cardSession.resolve(true)}
        onCancel={() => cardSession.resolve(false)}
      />
    )}

    {/* #7: on-demand map overlay. Opened from the header pill (route/review
        preview) or automatically while a pin session is live. Kept a sibling of
        the shell — never an inline pane — so the single-column form column
        never reflows between wizard steps. */}
    {mapPanelOpen && (
      <div className="fixed inset-0 z-[60] flex flex-col bg-slate-100 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
          <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">
            {mapSelectionTarget
              ? (mapSelectionTarget.kind === 'pickup'
                  ? 'Set pickup location'
                  : `Set drop off ${mapSelectionTarget.index + 1} location`)
              : 'Route preview'}
          </h3>
          {/* While a pin session is live the MapShell owns confirm/cancel, so the
              overlay's own close button is only offered in preview mode. */}
          {!mapSelectionTarget && (
            <button
              type="button"
              onClick={() => setShowMap(false)}
              aria-label="Close map"
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        <div className="relative flex-1 overflow-hidden">
          <MapShell
            center={mapSelectionTarget ? (pinSessionStart ?? mapCenter) : (flyTo ?? mapCenter)}
            zoom={!mapSelectionTarget && flyTo ? 15 : undefined}
            fitBounds={mapSelectionTarget || flyTo ? undefined : mapFitBounds}
            markers={mapSelectionTarget ? mapMarkers : [...mapMarkers, ...routeStepMarkers]}
            routes={mapSelectionTarget ? [] : mapRoutes}
            topLeftAction={mapSelectionTarget ? null : legSummary}
            searchBar={{ onPick: handleMapPick }}
            onFullscreenToggle={() => setMapFullscreen((f) => !f)}
            isFullscreen={mapFullscreen}
            interactive
            myLocation
            pinSelection={mapSelectionTarget ? {
              type: mapSelectionTarget.kind === 'pickup' ? 'pickup' : 'dropoff',
              title: mapSelectionTarget.kind === 'pickup'
                ? 'Pinning pickup'
                : `Pinning drop off ${mapSelectionTarget.index + 1}`,
              address: pinDraftAddress,
              coordinatesLabel: pinDraftCenter ? `${pinDraftCenter.lat.toFixed(5)}, ${pinDraftCenter.lng.toFixed(5)}` : '',
              loading: pinDraftLoading,
              // Not confirmable mid-lookup: the address on screen would
              // still be the previous spot's.
              hasDraft: !!pinDraftCenter && !pinDraftLoading,
              locked: pinSessionStart,
              onMoveEnd: handlePinDraftMove,
              onConfirm: confirmPinSession,
              onCancel: clearPinSession,
            } : null}
          />
        </div>
      </div>
    )}
    </>
  );
};

export default CustomerCreateOrderModal;
