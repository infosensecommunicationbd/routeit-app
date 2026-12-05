import React from 'react';
import type { AddressData } from '../../../../../components/common/AddressFields';
import type { CustomerDeliveryRate, DeliveryPricingStrategy } from '../../../../../services/settings';
import type { SavedPaymentMethod } from '../../../../../services/wallet';
import type {
  CustomerDeliveryType,
  CustomerOrderPriority,
  CustomerPaymentMethod,
  CustomerServiceType,
} from '../../orderData';
import type { CustomerOrderItemDraft } from './publicTypes';
import DetailsStep from './DetailsStep';
import type { CatalogPick } from '../../../../dashboard/orders/components/CatalogPickerModal';
import OptionsStep from './OptionsStep';
import ReviewStep from './ReviewStep';
import RouteStep from './RouteStep';
import type {
  DropoffStop,
  MapSelectionTarget,
  SavedAddressOption,
  ServiceConfig,
  StepKey,
} from './types';

interface WizardBodyProps {
  currentStepKey: StepKey;
  // service step
  serviceType: CustomerServiceType | null;
  onSelectService: (id: CustomerServiceType) => void;
  // route step
  currentService: ServiceConfig | null;
  savedAddresses: SavedAddressOption[];
  addressesLoaded: boolean;
  pickupSavedId: number | null;
  pickupLat: number | null;
  pickupLng: number | null;
  setPickupLat: (lat: number | null) => void;
  setPickupLng: (lng: number | null) => void;
  pickupAddress: AddressData;
  setPickupAddress: (a: AddressData) => void;
  pickupNotes: string;
  setPickupNotes: (v: string) => void;
  selectPickupSaved: (id: number) => void;
  onUsePickupCustom: () => void;
  onSavePickupCustom: (label: string) => Promise<void>;
  onSaveDropoffCustom: (index: number, label: string) => Promise<void>;
  dropoffs: DropoffStop[];
  recentDestinations: string[];
  /** Hide one / all "Recent" destination chips (per-user dismissal only —
   *  order history is never modified). Omit to render chips without controls. */
  onDismissRecentDestination?: (address: string) => void;
  onClearRecentDestinations?: () => void;
  updateDropoff: (index: number, patch: Partial<DropoffStop>) => void;
  selectDropoffSaved: (index: number, id: number) => void;
  selectRecentDropoff: (index: number, raw: string) => void;
  moveDropoffStop: (index: number, direction: -1 | 1) => void;
  removeDropoffStop: (index: number) => void;
  addDropoffStop: () => void;
  toggleDropoffExpanded: (index: number) => void;
  /** Signed-in customer's own contact for the "Use my info" quick-fill. */
  selfContact: { name: string; phone: string };
  /** Store pickup — hides the drop-off cards + address entry (the customer
   *  collects at the store, no delivery / driver). */
  isStorePickup: boolean;
  /** Branch the order ships from (auto-selected: first branch). Locks the
   *  pickup section to a read-only card; null → legacy editable pickup. */
  selectedBranch: import('../../../../../services/orders').CoveringBranch | null;
  /** Every active branch the customer can order from — powers the read-only
   *  "Pickup location" dropdown on the Delivery step (multi-branch only). */
  branches: import('../../../../../services/orders').CoveringBranch[];
  selectedBranchId: number | null;
  /** Switch the pickup store from the Delivery-step dropdown. */
  onSelectBranch: (id: number) => void;
  /** Live in-map pin session — opens the side map to pin the pickup / a
   *  dropoff, mirroring the merchant flow. */
  startMapSelection: (target: MapSelectionTarget) => void;
  mapSelectionTarget: MapSelectionTarget | null;
  // details step
  items: CustomerOrderItemDraft[];
  description: string;
  setDescription: (v: string) => void;
  updateItem: (index: number, field: keyof CustomerOrderItemDraft, value: string | number) => void;
  onCatalogPick: (pick: CatalogPick) => void;
  removeItem: (index: number) => void;
  // package details (details step, list-mode services)
  measurementMode: 'weight' | 'dimensions' | 'both';
  setMeasurementMode: (m: 'weight' | 'dimensions' | 'both') => void;
  packageWeightInput: string;
  setPackageWeightInput: (v: string) => void;
  weightUnit: string;
  onWeightUnitChange: (u: string) => void;
  packageLengthCm: string;
  setPackageLengthCm: (v: string) => void;
  packageWidthCm: string;
  setPackageWidthCm: (v: string) => void;
  packageHeightCm: string;
  setPackageHeightCm: (v: string) => void;
  packageType: string;
  setPackageType: (v: string) => void;
  // package auto-fill from picked catalog items
  itemsWeightKg: number;
  itemsDimensionsCm: { length: number; width: number; height: number } | null;
  weightManuallyEdited: boolean;
  setWeightManuallyEdited: (v: boolean) => void;
  dimensionsManuallyEdited: boolean;
  setDimensionsManuallyEdited: (v: boolean) => void;
  // options step
  deliveryType: CustomerDeliveryType;
  setDeliveryType: (v: CustomerDeliveryType) => void;
  /** "Auto" delivery type — the wizard derives the speed instead of the
   *  customer pinning one (merchant parity). */
  autoDeliveryType: boolean;
  setAutoDeliveryType: (v: boolean) => void;
  /** Valid on-demand speed to restore when the customer switches
   *  "Scheduled" → "Dispatch now" — a merchant-configured key, snapped in
   *  the parent (never the raw 'standard' literal the merchant may not offer). */
  onDemandDefaultDeliveryType: CustomerDeliveryType;
  /** Merchant-configured delivery types + real rates (null = loading or
   *  unreachable — the steps fall back to the static legacy chips). */
  deliveryRates: CustomerDeliveryRate[] | null;
  /** Server-composed fee per delivery type (same context as the live quote).
   *  Null until the first quote lands — chips fall back to the base rate. */
  quotedTypeFees: Record<string, number> | null;
  /** NAME of the merchant's pricing model (no rules) — the Options step
   *  hides its delivery-type chips under distance/zones/package_size,
   *  where every type prices the same (mirrors the merchant wizard). */
  pricingStrategy: DeliveryPricingStrategy | null;
  /** True once the live server quote has landed — gates the Options fee
   *  card's "no charges apply" claim so a fallback $0 never reads as
   *  confirmed free delivery. */
  quoteLoaded: boolean;
  priority: CustomerOrderPriority;
  setPriority: (v: CustomerOrderPriority) => void;
  scheduledDate: string;
  setScheduledDate: (v: string) => void;
  scheduledTime: string;
  setScheduledTime: (v: string) => void;
  paymentMethod: CustomerPaymentMethod;
  setPaymentMethod: (v: CustomerPaymentMethod) => void;
  savedCards: SavedPaymentMethod[];
  selectedCardId: number | string | null;
  setSelectedCardId: (v: number | string | null) => void;
  notes: string;
  setNotes: (v: string) => void;
  cashAmount: string;
  setCashAmount: (v: string) => void;
  otherPaymentDetails: string;
  setOtherPaymentDetails: (v: string) => void;
  orderTotal: number;
  /** Merchant's ISO 4217 currency code — threaded to the Options + Review
   *  steps so every previewed amount is formatted the way order creation
   *  bills it (no hardcoded USD). */
  currency: string;
  /** Wallet balance in major units, or null when unknown (loading, failed,
   *  or in another currency than the store's). */
  walletBalance: number | null;
  /** Opens the wallet top-up from the Wallet payment option. */
  onTopUpWallet: () => void;
  /** The store has connected its own Stripe, so Card can be chosen. */
  cardAvailable: boolean;
  // review step
  validItems: CustomerOrderItemDraft[];
  /** Server-computed delivery fee + breakdown forwarded to the
   *  Review step so the customer sees the real per-line composition
   *  (base + distance + time-of-day surcharges) before submitting. */
  deliveryFee: number;
  deliveryFeeBreakdown: Array<{ label: string; amount: number }>;
  /** Straight-line km between pickup and first dropoff — forwarded to
   *  the Review step for the unusually-long-route warning. */
  distanceKm: number | null;
  // coupon (review step)
  /** Handling / description tags confirmed on the Review step. */
  tags: string[];
  setTags: (next: string[]) => void;
  couponInput: string;
  setCouponInput: (v: string) => void;
  appliedCoupon: { code: string; discount: number } | null;
  couponError: string;
  couponValidating: boolean;
  onApplyCoupon: () => void;
  onClearCoupon: () => void;
  goToStep: (idx: number) => void;
}

const WizardBody: React.FC<WizardBodyProps> = (p) => {
  // Width + padding are owned by the shared shell (contentWidthClass); this
  // component is just the per-step body switch. The step-validation banner is
  // rendered by OrderWizardShell as a sticky error above the scroll area.
  return (
    <div className="space-y-5">
        {/* ---------- Step 1: Items (delivery contents + package details) ----------
            The service picker was removed — the customer flow is a delivery
            order (defaults to "Send a package"), so the Items step goes
            straight to the order items + package details. */}
        {p.currentStepKey === 'details' && p.currentService && (
          <DetailsStep
            currentService={p.currentService}
            items={p.items}
            description={p.description}
            setDescription={p.setDescription}
            updateItem={p.updateItem}
            onCatalogPick={p.onCatalogPick}
            removeItem={p.removeItem}
            branchId={p.selectedBranchId}
            measurementMode={p.measurementMode}
            setMeasurementMode={p.setMeasurementMode}
            packageWeightInput={p.packageWeightInput}
            setPackageWeightInput={p.setPackageWeightInput}
            weightUnit={p.weightUnit}
            onWeightUnitChange={p.onWeightUnitChange}
            packageLengthCm={p.packageLengthCm}
            setPackageLengthCm={p.setPackageLengthCm}
            packageWidthCm={p.packageWidthCm}
            setPackageWidthCm={p.setPackageWidthCm}
            packageHeightCm={p.packageHeightCm}
            setPackageHeightCm={p.setPackageHeightCm}
            packageType={p.packageType}
            setPackageType={p.setPackageType}
            itemsWeightKg={p.itemsWeightKg}
            itemsDimensionsCm={p.itemsDimensionsCm}
            weightManuallyEdited={p.weightManuallyEdited}
            setWeightManuallyEdited={p.setWeightManuallyEdited}
            dimensionsManuallyEdited={p.dimensionsManuallyEdited}
            setDimensionsManuallyEdited={p.setDimensionsManuallyEdited}
          />
        )}

        {/* ---------- Step 2: Delivery (pickup + drop-offs) ---------- */}
        {p.currentStepKey === 'route' && p.currentService && (
          <RouteStep
            currentService={p.currentService}
            savedAddresses={p.savedAddresses}
            addressesLoaded={p.addressesLoaded}
            pickupSavedId={p.pickupSavedId}
            pickupLat={p.pickupLat}
            pickupLng={p.pickupLng}
            setPickupLat={p.setPickupLat}
            setPickupLng={p.setPickupLng}
            pickupAddress={p.pickupAddress}
            setPickupAddress={p.setPickupAddress}
            pickupNotes={p.pickupNotes}
            setPickupNotes={p.setPickupNotes}
            selectPickupSaved={p.selectPickupSaved}
            onUsePickupCustom={p.onUsePickupCustom}
            onSavePickupCustom={p.onSavePickupCustom}
            onSaveDropoffCustom={p.onSaveDropoffCustom}
            dropoffs={p.dropoffs}
            recentDestinations={p.recentDestinations}
            onDismissRecentDestination={p.onDismissRecentDestination}
            onClearRecentDestinations={p.onClearRecentDestinations}
            updateDropoff={p.updateDropoff}
            selectDropoffSaved={p.selectDropoffSaved}
            selectRecentDropoff={p.selectRecentDropoff}
            moveDropoffStop={p.moveDropoffStop}
            removeDropoffStop={p.removeDropoffStop}
            addDropoffStop={p.addDropoffStop}
            toggleDropoffExpanded={p.toggleDropoffExpanded}
            selfContact={p.selfContact}
            isStorePickup={p.isStorePickup}
            selectedBranch={p.selectedBranch}
            branches={p.branches}
            selectedBranchId={p.selectedBranchId}
            onSelectBranch={p.onSelectBranch}
            startMapSelection={p.startMapSelection}
            mapSelectionTarget={p.mapSelectionTarget}
          />
        )}

        {/* ---------- Step 3: Options ---------- */}
        {p.currentStepKey === 'options' && (
          <OptionsStep
            deliveryType={p.deliveryType}
            setDeliveryType={p.setDeliveryType}
            autoDeliveryType={p.autoDeliveryType}
            setAutoDeliveryType={p.setAutoDeliveryType}
            onDemandDefaultDeliveryType={p.onDemandDefaultDeliveryType}
            deliveryRates={p.deliveryRates}
            quotedTypeFees={p.quotedTypeFees}
            pricingStrategy={p.pricingStrategy}
            deliveryFee={p.deliveryFee}
            deliveryFeeBreakdown={p.deliveryFeeBreakdown}
            quoteLoaded={p.quoteLoaded}
            priority={p.priority}
            setPriority={p.setPriority}
            scheduledDate={p.scheduledDate}
            setScheduledDate={p.setScheduledDate}
            scheduledTime={p.scheduledTime}
            setScheduledTime={p.setScheduledTime}
            paymentMethod={p.paymentMethod}
            setPaymentMethod={p.setPaymentMethod}
            savedCards={p.savedCards}
            selectedCardId={p.selectedCardId}
            setSelectedCardId={p.setSelectedCardId}
            notes={p.notes}
            setNotes={p.setNotes}
            cashAmount={p.cashAmount}
            setCashAmount={p.setCashAmount}
            otherPaymentDetails={p.otherPaymentDetails}
            setOtherPaymentDetails={p.setOtherPaymentDetails}
            orderTotal={p.orderTotal}
            isStorePickup={p.isStorePickup}
            currency={p.currency}
            walletBalance={p.walletBalance}
            onTopUpWallet={p.onTopUpWallet}
            cardAvailable={p.cardAvailable}
          />
        )}

        {/* ---------- Step 4: Review ---------- */}
        {p.currentStepKey === 'review' && p.currentService && (
          <ReviewStep
            currentService={p.currentService}
            pickupAddress={p.pickupAddress}
            dropoffs={p.dropoffs}
            validItems={p.validItems}
            description={p.description}
            deliveryType={p.deliveryType}
            deliveryRates={p.deliveryRates}
            priority={p.priority}
            scheduledDate={p.scheduledDate}
            scheduledTime={p.scheduledTime}
            paymentMethod={p.paymentMethod}
            selectedCardId={p.selectedCardId}
            savedCards={p.savedCards}
            notes={p.notes}
            isStorePickup={p.isStorePickup}
            deliveryFee={p.deliveryFee}
            deliveryFeeBreakdown={p.deliveryFeeBreakdown}
            currency={p.currency}
            walletBalance={p.walletBalance}
            distanceKm={p.distanceKm}
            tags={p.tags}
            setTags={p.setTags}
            couponInput={p.couponInput}
            setCouponInput={p.setCouponInput}
            appliedCoupon={p.appliedCoupon}
            couponError={p.couponError}
            couponValidating={p.couponValidating}
            onApplyCoupon={p.onApplyCoupon}
            onClearCoupon={p.onClearCoupon}
            goToStep={p.goToStep}
          />
        )}
    </div>
  );
};

export default WizardBody;
