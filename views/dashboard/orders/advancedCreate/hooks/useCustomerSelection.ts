import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { Location, NavigateFunction } from 'react-router-dom';
import type { Customer } from '../../../../../data/mockDashboardData';
import { fetchCustomers, fetchCustomerAddresses, updateCustomerAddress, createCustomerAddress } from '../../../../../services/customers';
import type { AddressInputValue } from '../../../../../components/common/AddressInput';
import type { AddressPoint, Coordinates, LocationSyncState, GuestIdentity } from '../types';
import { apiCustomerToUi } from '../helpers';
import { HANDLING_VALUES } from '../../../../../components/common/tagCatalog';
import type { LocationSource } from '../types';
import { isUsableCoordinate } from '../../../../../utils/coordinates';

/** Coordinates the wizard parked on a stop that has no address to justify them
 *  — a warehouse anchor from the walk-in flow or the no-saved-address fallback.
 *  These must be dropped when the stop is recycled for a different customer,
 *  otherwise a leftover pin reads as a deliberate location. */
const isUnjustifiedPin = (source: LocationSource, address: string): boolean =>
  (source === 'anchor' || source === 'map') && address === '';

/**
 * Customer search / selection state for the create-order wizard — the
 * debounced customer search + filter panel, the selected customer, the
 * pick / deselect / walk-in handlers (with their dropoff-prefill
 * heuristics), saved-address persistence, and the router-state prefill
 * handoff + edit re-highlight effects. Moved verbatim out of
 * AdvancedCreateOrderView; the route-points group (deliverTo & friends)
 * arrives as parameters from useOrderRoutePoints, and the view's
 * edit-prefill effect sets `editCustomerId` through the returned setter.
 */
export function useCustomerSelection({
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
  setOrderTags,
  setOrderHandling,
}: {
  isEditMode: boolean;
  isCustomerMode: boolean;
  location: Location;
  navigate: NavigateFunction;
  deliverTo: AddressPoint[];
  setDeliverTo: Dispatch<SetStateAction<AddressPoint[]>>;
  updateDeliverTo: <K extends keyof AddressPoint>(index: number, field: K, value: AddressPoint[K]) => void;
  updateDropoffById: (pointId: string, updater: (point: AddressPoint) => AddressPoint) => void;
  setDropoffLocationSyncState: (pointId: string, nextState: LocationSyncState) => void;
  syncDropoffAddressToMap: (pointId: string, addressOverride?: string) => Promise<void>;
  collectionCoords: Coordinates | null;
  /** Seed the order's Tags (reporting/custom) + handling (parcel codes) from the
   *  selected customer's default tags. */
  setOrderTags: Dispatch<SetStateAction<string[]>>;
  setOrderHandling: Dispatch<SetStateAction<string[]>>;
}) {
  // One-time guard for the customer-prefill handoff. The "New order" button on
  // a customer's detail page navigates here with { customerId, customerName,
  // customerEmail, customerPhone } in router state; we seed the search box and
  // first dropoff once, then (after the customers list resolves) re-use the
  // existing pickCustomer match so the full Customer record is selected.
  const customerPrefillRef = useRef(false);
  // Linked customer id from the order being edited. Held separately from
  // `selectedCustomer` because the full Customer object (with addresses,
  // type, etc.) only arrives once the customers list resolves — an effect
  // matches this id against that list to re-highlight the chosen card.
  const [editCustomerId, setEditCustomerId] = useState<number | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [apiCustomers, setApiCustomers] = useState<Customer[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customersError, setCustomersError] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  // Explicit walk-in / one-time marker — replaces the old
  // `customerSearch === 'Walk-in customer'` magic-string detection, which broke
  // the moment the card label was relabeled or translated. No placeholder name
  // is stamped anymore: the guest form captures the real first/last name and
  // mirrors it onto the dropoff (see updateGuestField below).
  const [isWalkIn, setIsWalkIn] = useState(false);
  // Identity captured for a one-time / walk-in order. Every guest is now listed
  // in the customer book (flagged `guest` on the backend) so a first name is
  // required; last name / phone / email are optional. These mirror into the
  // first dropoff so the guest becomes the recipient + the denormalized
  // customer on the order. `guestRef` shadows the state so updateGuestField can
  // read the latest values synchronously without a stale closure.
  const [guest, setGuest] = useState<GuestIdentity>({ firstName: '', lastName: '', phone: '', email: '' });
  const guestRef = useRef<GuestIdentity>({ firstName: '', lastName: '', phone: '', email: '' });
  const guestFullNameOf = (g: GuestIdentity) =>
    [g.firstName, g.lastName].map((s) => s.trim()).filter(Boolean).join(' ');
  const resetGuest = () => {
    const empty: GuestIdentity = { firstName: '', lastName: '', phone: '', email: '' };
    guestRef.current = empty;
    setGuest(empty);
  };
  // Update one guest field and mirror the whole identity into the first
  // dropoff (recipient name from first+last, plus phone/email). Stop 0 only —
  // the merchant can still edit that stop's recipient afterwards.
  const updateGuestField = (field: keyof GuestIdentity, value: string) => {
    const next: GuestIdentity = { ...guestRef.current, [field]: value };
    guestRef.current = next;
    setGuest(next);
    const fullName = guestFullNameOf(next);
    setDeliverTo((prev) => prev.map((p, i) => (i === 0
      ? { ...p, fullName, phone: next.phone, email: next.email }
      : p)));
  };
  // Restore a guest identity WITHOUT mirroring into the dropoff — used by the
  // edit-mode prefill, where the stops already carry the saved recipient
  // fields and updateGuestField's mirror would overwrite them with blanks.
  const seedGuestIdentity = (identity: GuestIdentity) => {
    guestRef.current = identity;
    setGuest(identity);
  };
  // Holds the customer id passed in router state by the "New order" button on a
  // customer's detail page. Kept after we clear the router state so the
  // pickCustomer match can run once the customers list resolves.
  const [prefillCustomerId, setPrefillCustomerId] = useState<number | null>(null);
  const [customerShowFilters, setCustomerShowFilters] = useState(false);
  const [customerTypeFilter, setCustomerTypeFilter] = useState<Customer['type'][]>([]);
  const [customerStatusFilter, setCustomerStatusFilter] = useState<Customer['status'][]>([]);
  const [customerRatingFilter, setCustomerRatingFilter] = useState<Array<'4.5' | '4.0' | '3.5'>>([]);
  const customerFilterPanelRef = useRef<HTMLDivElement>(null);

  // When a dropoff that maps to one of the selected customer's *saved*
  // addresses gets pinned (the saved row had no coords yet), write the
  // lat/lng — and any structured parts the pin resolved — back to that
  // address so the next order pre-pins it automatically and we never
  // re-suggest / re-geocode it. Best-effort: a failed save just means the
  // merchant re-pins next time; it never blocks order creation. We also fold
  // the coords into the in-memory customer so re-selecting the address this
  // session carries them forward and we don't fire a duplicate save.
  const persistPinToSavedAddress = async (address: string, v: AddressInputValue) => {
    if (!selectedCustomer) return;
    if (!isUsableCoordinate(v.latitude, v.longitude)) return;
    const matched = selectedCustomer.addresses.find((a) => a.address.trim() === address.trim());
    if (!matched || matched.id == null) return;
    // A saved 0,0 is not "already pinned" — overwrite it with the real pin.
    if (isUsableCoordinate(matched.latitude, matched.longitude)) return;
    const customerId = Number(selectedCustomer.id);
    if (!Number.isFinite(customerId)) return;
    try {
      await updateCustomerAddress(customerId, matched.id, {
        latitude: v.latitude,
        longitude: v.longitude,
        city: v.city || undefined,
        state: v.state || undefined,
        postal_code: v.postalCode || undefined,
        country: v.country || undefined,
        country_id: v.country_id ?? undefined,
        state_id: v.state_id ?? undefined,
        city_id: v.city_id ?? undefined,
      });
    } catch (err) {
      console.error('Failed to persist pinned saved address', err);
      return;
    }
    setSelectedCustomer((prev) =>
      prev
        ? {
            ...prev,
            addresses: prev.addresses.map((a) =>
              a.id === matched.id
                ? {
                    ...a,
                    latitude: v.latitude,
                    longitude: v.longitude,
                    city: v.city || a.city,
                    state: v.state || a.state,
                    postalCode: v.postalCode || a.postalCode,
                    country: v.country || a.country,
                    countryId: v.country_id ?? a.countryId,
                    stateId: v.state_id ?? a.stateId,
                    cityId: v.city_id ?? a.cityId,
                  }
                : a,
            ),
          }
        : prev,
    );
  };

  // Save a merchant-typed custom dropoff into the selected customer's
  // address book (so it's reusable on the next order), then anchor this
  // stop to it — for the first stop that flips the card into read-only
  // saved mode via the address-string match. Persists immediately through
  // the merchant customer-address endpoint; a thrown error is surfaced
  // inline by SaveAddressRow and never blocks order creation.
  const saveDropoffToCustomerBook = async (index: number, label: string, v: AddressInputValue) => {
    if (!selectedCustomer) return;
    const customerId = Number(selectedCustomer.id);
    if (!Number.isFinite(customerId)) return;
    const street = v.street.trim() || (isUsableCoordinate(v.latitude, v.longitude)
      ? `Pinned location (${v.latitude!.toFixed(5)}, ${v.longitude!.toFixed(5)})`
      : '');
    const { address: saved } = await createCustomerAddress(customerId, {
      label,
      street,
      city: v.city || undefined,
      state: v.state || undefined,
      postal_code: v.postalCode || undefined,
      country: v.country || undefined,
      country_id: v.country_id ?? undefined,
      state_id: v.state_id ?? undefined,
      city_id: v.city_id ?? undefined,
      latitude: v.latitude,
      longitude: v.longitude,
    });
    const formatted = [saved.street, saved.city, saved.state, saved.postal_code].filter(Boolean).join(', ');
    // Mirror the apiCustomerToUi address shape so the new row matches the
    // rest of `selectedCustomer.addresses` (drives the dropdown + the
    // saved-vs-custom match).
    const uiEntry = {
      id: saved.id,
      label: saved.label,
      street: saved.street,
      city: saved.city,
      state: saved.state,
      postalCode: saved.postal_code,
      country: saved.country,
      countryId: saved.country_id ?? null,
      stateId: saved.state_id ?? null,
      cityId: saved.city_id ?? null,
      latitude: saved.latitude ?? null,
      longitude: saved.longitude ?? null,
      phone: saved.phone,
      address: formatted,
      isDefault: saved.is_default,
    };
    setSelectedCustomer((prev) => (prev ? { ...prev, addresses: [...prev.addresses, uiEntry] } : prev));
    updateDeliverTo(index, 'address', formatted);
    if (isUsableCoordinate(saved.latitude, saved.longitude)) {
      updateDeliverTo(index, 'coords', { lat: saved.latitude, lng: saved.longitude });
      updateDeliverTo(index, 'locationSource', 'map');
    }
  };

  /* ── Customer cards rendered in the Customer step ── */
  // Server-side search/filter already applied via the debounced effect above;
  // we only trim to a short list when no search/filters are active so the
  // step stays compact.
  const customerCards = useMemo(() => {
    // The rating filter is client-only because the API doesn't yet expose an
    // aggregated feedback score; transformed customers have an empty feedback
    // array so the filter effectively hides everyone when toggled on. We'll
    // revisit once the backend surfaces ratings.
    // Multi-select rating thresholds — a customer matches if their average
    // rating clears the lowest selected threshold (e.g. selecting "4.5+" and
    // "4.0+" means anyone at 4.0 or above qualifies).
    const minRatingThreshold = customerRatingFilter.length === 0
      ? null
      : Math.min(...customerRatingFilter.map((r) => Number(r)));
    // Hide legacy placeholder records literally named "Walk-in customer" —
    // junk rows created before guest orders stopped persisting a record. They
    // read as duplicate synthetic entries next to the real One-time / guest
    // card (and can never show its check mark, since walk-in is a mode, not a
    // record). They stay visible in Customers management for cleanup.
    const withoutPlaceholders = apiCustomers.filter(
      (c) => c.name.trim().toLowerCase() !== 'walk-in customer',
    );
    const filtered = minRatingThreshold === null
      ? withoutPlaceholders
      : withoutPlaceholders.filter((c) => {
          if (c.feedback.length === 0) return false;
          const avg = c.feedback.reduce((sum, f) => sum + f.rating, 0) / c.feedback.length;
          return avg >= minRatingThreshold;
        });
    // Render every customer the server returned (bounded by `per_page`
    // below). We used to slice to the first 8 whenever no search/filter was
    // active "to keep the step compact", but merchants read that as "it
    // doesn't show all my customers". The grid scrolls; searching narrows it.
    return filtered;
  }, [apiCustomers, customerRatingFilter]);

  const customerActiveFilterCount = [customerTypeFilter.length > 0, customerStatusFilter.length > 0, customerRatingFilter.length > 0].filter(Boolean).length;

  useEffect(() => {
    if (!customerShowFilters) return;
    const handler = (e: MouseEvent) => {
      if (customerFilterPanelRef.current && !customerFilterPanelRef.current.contains(e.target as Node)) {
        setCustomerShowFilters(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [customerShowFilters]);

  // Debounced customer search against the real merchant customers endpoint.
  // The previous implementation filtered a 200-entry hard-coded array in
  // memory, which was both fake data and unbounded — every customer the
  // merchant has is now reachable through the API search.
  useEffect(() => {
    let cancelled = false;
    const query = customerSearch.trim();
    // The backend list endpoint only accepts a single `type` / `status` value.
    // When the merchant picks exactly one we narrow the server query; with
    // zero or multiple selections we omit the param and let the client-side
    // filter below handle the multi-select fan-out.
    const typeParam = customerTypeFilter.length === 1 ? customerTypeFilter[0] : undefined;
    const statusParam = customerStatusFilter.length === 1 ? customerStatusFilter[0] : undefined;

    const timer = setTimeout(async () => {
      setCustomersLoading(true);
      setCustomersError(null);
      try {
        const { customers } = await fetchCustomers({
          search: query || undefined,
          type: typeParam,
          status: statusParam,
          per_page: 100,
          // A blocked customer must never be selectable for a new order.
          exclude_blocked: true,
        });
        if (cancelled) return;
        // Defense-in-depth: the server already excludes blocked, but drop any
        // that slip through so the picker can never surface one.
        const uiCustomers = customers.map(apiCustomerToUi).filter((c) => c.status !== 'blocked');
        // When more than one type/status is selected, the server returned the
        // full list (param omitted); narrow it down here to honor the
        // multi-select intent.
        const typeNarrowed = customerTypeFilter.length > 1
          ? uiCustomers.filter((c) => customerTypeFilter.includes(c.type))
          : uiCustomers;
        const statusNarrowed = customerStatusFilter.length > 1
          ? typeNarrowed.filter((c) => customerStatusFilter.includes(c.status))
          : typeNarrowed;
        setApiCustomers(statusNarrowed);
      } catch (err) {
        if (cancelled) return;
        setCustomersError(err instanceof Error ? err.message : 'Failed to load customers.');
        setApiCustomers([]);
      } finally {
        if (!cancelled) setCustomersLoading(false);
      }
    }, 250);

    return () => { cancelled = true; clearTimeout(timer); };
  }, [customerSearch, customerTypeFilter, customerStatusFilter]);

  // Edit mode — re-highlight the order's linked customer once the list
  // resolves. We set `selectedCustomer` directly (not pickCustomer) so the
  // card lights up without re-running the dropoff-prefill heuristic, which
  // would clobber the stops we just restored from the saved order. Clearing
  // editCustomerId after the first match means a later manual switch sticks.
  useEffect(() => {
    if (editCustomerId == null) return;
    // UI Customer ids are strings (mock-data shape) while the order's
    // customer_id is numeric — coerce both sides before matching.
    const match = apiCustomers.find((c) => String(c.id) === String(editCustomerId));
    if (!match) return;
    setSelectedCustomer(match);
    setEditCustomerId(null);
  }, [editCustomerId, apiCustomers]);

  // Toggle-off for an already-selected customer card: clear the selection and
  // undo the dropoff fields pickCustomer auto-prefilled (recipient, phone,
  // email, default address + pin, driver notes) — but only where they still
  // match the selected customer's values, so a field the dispatcher hand-edited
  // keeps its typed value. Mirrors the Walk-in card's "switch away" cleanup,
  // minus the walk-in placeholders.
  const deselectCustomer = () => {
    const prior = selectedCustomer;
    if (!prior) return;
    const priorDefaultAddress = prior.addresses.find((a) => a.isDefault) ?? prior.addresses[0];
    const priorAddress = priorDefaultAddress?.address ?? '';
    const priorNotes = prior.preferences?.deliveryInstructions ?? '';
    setCustomerSearch('');
    setSelectedCustomer(null);
    setIsWalkIn(false);
    resetGuest();
    setDeliverTo((prev) => prev.map((p, i) => {
      if (i !== 0) return p;
      const addressMatchesPrior = !!priorAddress && p.address === priorAddress;
      return {
        ...p,
        fullName: p.fullName === prior.name ? '' : p.fullName,
        phone: p.phone === prior.phone ? '' : p.phone,
        email: p.email === prior.email ? '' : p.email,
        address: addressMatchesPrior ? '' : p.address,
        coords: addressMatchesPrior ? null : p.coords,
        locationSource: addressMatchesPrior ? null : p.locationSource,
        notesForDriver: p.notesForDriver === priorNotes ? '' : p.notesForDriver,
      };
    }));
  };

  const pickCustomer = (c: Customer) => {
    // We deliberately do NOT write the picked customer's name into
    // `customerSearch`. Doing so used to (a) flip `hasActiveQuery` so the
    // card grid flashed the full list for a render, then (b) re-run the
    // debounced search with that name and collapse the grid to the single
    // match — which read as "the customer page flashes everyone then
    // closes". The selected card is highlighted from `selectedCustomer`
    // (CustomerStep: `selectedCustomer?.id === c.id`), so the search box can
    // stay exactly as the merchant left it.
    // Capture the prior customer's defaults BEFORE switching so we can
    // tell which dropoff fields were auto-prefilled by the previous
    // pickCustomer call (recipient, phone, email, default address +
    // pin, driver notes). Anything that still matches those values is
    // stale and gets cleared so it doesn't bleed into the new
    // customer's slot — same heuristic the "Walk-in" button uses.
    // Without this, switching from Customer A to Customer B left A's
    // saved address frozen on the dropoff because the previous
    // setState used `||` (truthy) — A's address WAS truthy, so B's
    // never overwrote it.
    const prior = selectedCustomer;
    const priorDefaultAddress = prior
      ? (prior.addresses.find(a => a.isDefault) ?? prior.addresses[0])
      : undefined;
    const priorAddress = priorDefaultAddress?.address ?? '';
    const priorNotes = prior?.preferences?.deliveryInstructions ?? '';

    setSelectedCustomer(c);
    const defaultAddress = c.addresses.find(a => a.isDefault) ?? c.addresses[0];
    // Capture the slot we're about to fill BEFORE setState so we can geocode
    // its address right after — relying on the setState updater to expose the
    // id is unsafe under React 18 batching.
    const firstDropoff = deliverTo[0];
    // Walk-in → customer transition leaves the walk-in placeholders
    // (fullName: "Walk-in customer", coords pinned at the warehouse)
    // sitting in the dropoff slot. Detect that case so the new
    // customer's data fully replaces the walk-in defaults instead of
    // colliding with them.
    const wasWalkIn = !prior && isWalkIn;
    // Capture the guest identity we're about to clear so the wasWalkIn branch
    // below can wipe the fields it mirrored into the dropoff (recipient name,
    // phone, email). Read before resetGuest empties the ref.
    const priorGuest = guestRef.current;
    const priorGuestFullName = guestFullNameOf(priorGuest);
    // Picking a real customer clears any walk-in / guest markers.
    setIsWalkIn(false);
    resetGuest();

    setDeliverTo((prev) => prev.map((p, i) => {
      if (i !== 0) return p;
      // Clear out anything that still matches the *prior* customer's
      // auto-prefilled value before we apply the new customer's
      // defaults. Fields the dispatcher edited manually keep their
      // typed value because they no longer match the prior heuristic.
      const cleaned = prior
        ? {
            ...p,
            fullName: p.fullName === prior.name ? '' : p.fullName,
            phone: p.phone === prior.phone ? '' : p.phone,
            email: p.email === prior.email ? '' : p.email,
            address: !!priorAddress && p.address === priorAddress ? '' : p.address,
            coords: !!priorAddress && p.address === priorAddress ? null : p.coords,
            locationSource: !!priorAddress && p.address === priorAddress ? null : p.locationSource,
            notesForDriver: p.notesForDriver === priorNotes ? '' : p.notesForDriver,
          }
        : wasWalkIn
          ? {
              ...p,
              // Wipe the guest identity the walk-in form mirrored in, but only
              // where the dropoff still holds those exact values (a field the
              // merchant hand-edited keeps its typed value).
              fullName: p.fullName === priorGuestFullName ? '' : p.fullName,
              phone: p.phone === priorGuest.phone ? '' : p.phone,
              email: p.email === priorGuest.email ? '' : p.email,
              // Drop the warehouse-anchor pin the walk-in flow set so
              // syncDropoffAddressToMap (or the address-less fallback
              // below) can re-anchor cleanly. Covers 'anchor' as well as the
              // 'map' the walk-in path still writes — both mean "coords with
              // no address to justify them" once the line is blank.
              coords: isUnjustifiedPin(p.locationSource, p.address) ? null : p.coords,
              locationSource: isUnjustifiedPin(p.locationSource, p.address) ? null : p.locationSource,
            }
          : p;
      // Now fill any blank fields from the new customer's defaults.
      // The customer who has no saved address falls through to the
      // warehouse-pin fallback below.
      return {
        ...cleaned,
        fullName: cleaned.fullName || c.name,
        phone: cleaned.phone || c.phone,
        email: cleaned.email || c.email,
        address: cleaned.address || (defaultAddress?.address ?? ''),
        notesForDriver: cleaned.notesForDriver || (c.preferences?.deliveryInstructions ?? ''),
        // Per-customer order defaults seed the first dropoff (still editable).
        // Dropoff workflow + proof mirror the customer's saved defaults; a
        // customer without saved defaults keeps the wizard defaults via `cleaned`.
        dropoffType: (c.preferences?.defaultDropoffWorkflow as typeof cleaned.dropoffType) || cleaned.dropoffType,
        proofRequired: c.preferences?.defaultProofRequired ?? cleaned.proofRequired,
      };
    }));

    // Auto-select the customer's default tags on the order. The customer keeps
    // a single flat tag list (same chip vocabulary as the wizard); split it
    // back into the order's separate slices — parcel-handling codes vs
    // reporting/custom tags — and MERGE (don't clobber anything the merchant
    // already picked this session).
    const customerTags = c.tags ?? [];
    if (customerTags.length) {
      const handlingDefaults = customerTags.filter((t) => HANDLING_VALUES.includes(t));
      const tagDefaults = customerTags.filter((t) => !HANDLING_VALUES.includes(t));
      if (handlingDefaults.length) {
        setOrderHandling((prev) => Array.from(new Set([...prev, ...handlingDefaults])));
      }
      if (tagDefaults.length) {
        setOrderTags((prev) => Array.from(new Set([...prev, ...tagDefaults])));
      }
    }

    // As soon as we prefill the dropoff with the customer's saved address,
    // geocode it so the dropoff pin appears on the map immediately on
    // step 2 — no need to wait for the recipient to reach step 3 or click
    // "Pin on map". When the customer has NO saved address yet (new
    // customer, or a customer the merchant just added without one), drop
    // the pin at the warehouse so the merchant has a starting point to
    // drag rather than an empty map.
    if (firstDropoff) {
      if (defaultAddress?.address) {
        void syncDropoffAddressToMap(firstDropoff.id, defaultAddress.address);
      } else if (collectionCoords) {
        // Park a drag handle at the warehouse so the merchant can fine-tune
        // by dragging the pin or clicking "Pin on map". Coords only — the
        // address stays blank, and the route step refuses a drop-off that
        // is still on the pickup.
        const warehouseAnchor: Coordinates = collectionCoords;
        updateDropoffById(firstDropoff.id, (prev) => ({
          ...prev,
          coords: warehouseAnchor,
          // 'anchor', not 'map' — the merchant hasn't pinned anything, this is
          // just a handle to drag. Claiming 'map' made the field render
          // "Pinned ✓" for a location nobody chose.
          locationSource: 'anchor',
        }));
        setDropoffLocationSyncState(firstDropoff.id, {
          // 'approximate', not 'success' — this renders amber rather than
          // green. Nothing succeeded here: the customer has no address on
          // file, so the pin is a guess the merchant still has to correct.
          // Green read as "done" next to a required-address error.
          status: 'approximate',
          message: 'Pin anchored at the pickup location - drag or pin on map to set the delivery address.',
        });
      }
    }

    // The list endpoint doesn't include the customer's saved addresses —
    // fetch them now so the "Saved addresses" dropdown populates and the
    // dropoff street auto-fills with the default. Silent on failure; the
    // wizard stays usable if the endpoint's unreachable.
    const numericId = Number(c.id);
    if (!Number.isFinite(numericId)) return;
    void fetchCustomerAddresses(numericId)
      .then(({ addresses }) => {
        // If the address-book API returned nothing, keep whatever synthetic
        // entry the list transformer already produced from the customer's
        // single `address` string. Only overwrite when there are real rows.
        if (addresses.length === 0) return;
        const uiAddresses = addresses.map((a) => ({
          id: a.id,
          label: a.label,
          street: a.street,
          city: a.city,
          state: a.state,
          postalCode: a.postal_code,
          country: a.country,
          phone: a.phone,
          address: [a.street, a.city, a.state, a.postal_code].filter(Boolean).join(', '),
          isDefault: a.is_default,
        }));
        setSelectedCustomer((prev) => prev ? { ...prev, addresses: uiAddresses } : prev);

        // Replace the dropoff address with the default saved one only when
        // the user hasn't already typed/picked something specific for the
        // first dropoff. If `pickCustomer` already filled in a synthetic
        // address from the list endpoint, this overwrites it with the
        // authoritative API row. Either way, geocode so the pin renders.
        const def = uiAddresses.find((a) => a.isDefault) ?? uiAddresses[0];
        if (!def.address.trim()) return;
        const targetId = firstDropoff?.id ?? null;
        if (!targetId) return;
        setDeliverTo((prev) => prev.map((p, i) =>
          i === 0 && (!p.address.trim() || p.address === defaultAddress?.address)
            ? { ...p, address: def.address, phone: p.phone || def.phone || c.phone }
            : p,
        ));
        void syncDropoffAddressToMap(targetId, def.address);
      })
      .catch((err) => {
        console.warn('Failed to load saved addresses for customer', err);
      });
  };

  /** Walk-in card click handler — the Customer step's One-time / guest card
   *  onClick body, extracted verbatim from the inline JSX. */
  const selectWalkIn = () => {
    // Clicking the already-selected walk-in card toggles
    // it back off so it's no longer stuck selected: clear
    // the selection marker and drop the placeholder name it
    // stamped on the first dropoff.
    if (isWalkIn) {
      const g = guestRef.current;
      const gFullName = guestFullNameOf(g);
      setCustomerSearch('');
      setIsWalkIn(false);
      resetGuest();
      // Clear the guest identity we mirrored onto stop 0, but leave any field
      // the merchant hand-edited to something else.
      setDeliverTo((prev) => prev.map((p, i) => (
        i !== 0 ? p : {
          ...p,
          fullName: p.fullName === gFullName ? '' : p.fullName,
          phone: p.phone === g.phone ? '' : p.phone,
          email: p.email === g.email ? '' : p.email,
        }
      )));
      return;
    }
    // If we're switching from a previously selected customer,
    // undo the fields pickCustomer auto-prefilled (recipient,
    // phone, email, default address + map pin, driver notes)
    // so the walk-in dropoff isn't haunted by stale data.
    // Fields that no longer match the customer's value were
    // edited by the user — leave those alone.
    const prior = selectedCustomer;
    const priorDefaultAddress = prior
      ? (prior.addresses.find(a => a.isDefault) ?? prior.addresses[0])
      : undefined;
    const priorAddress = priorDefaultAddress?.address ?? '';
    const priorNotes = prior?.preferences?.deliveryInstructions ?? '';
    // No placeholder name anymore — the guest form captures the real name and
    // mirrors it onto the dropoff. Leaving customerSearch empty keeps the
    // saved-customer search box clear.
    setCustomerSearch('');
    setSelectedCustomer(null);
    setIsWalkIn(true);
    resetGuest();
    setDeliverTo((prev) => prev.map((p, i) => {
      if (i !== 0) return p;
      // The drop-off is NOT defaulted to the store. A walk-in on a takeaway
      // order is still being delivered, and pre-filling the store's address
      // and pin handed the merchant a plausible-looking drop-off that was
      // simply wrong — an order could go out addressed to the store itself.
      // The merchant enters where the walk-in wants it delivered; a customer
      // collecting at the counter is a Store pickup order, which mirrors the
      // store into the drop-off on its own (useOrderRoutePoints).
      // Recipient name is left to the guest form, which mirrors it in.
      if (!prior) return p;
      const addressMatchesPrior = !!priorAddress && p.address === priorAddress;
      return {
        ...p,
        fullName: p.fullName === prior.name ? '' : p.fullName,
        phone: p.phone === prior.phone ? '' : p.phone,
        email: p.email === prior.email ? '' : p.email,
        // Clear the prior customer's address + pin, unless the merchant has
        // since typed a custom address — that edit wins.
        address: addressMatchesPrior ? '' : p.address,
        coords: addressMatchesPrior ? null : p.coords,
        locationSource: addressMatchesPrior ? null : p.locationSource,
        notesForDriver: p.notesForDriver === priorNotes ? '' : p.notesForDriver,
      };
    }));
  };

  // Customer prefill handoff — the "New order" button on a customer's detail
  // page (CustomerDetailPage / CustomersView) navigates here with
  // { customerId, customerName, customerEmail, customerPhone } in router state.
  // Seed the search box + first dropoff recipient once, remember the id for the
  // pickCustomer match below, then clear the router state so it doesn't re-fire
  // on back/forward. Merchant-create only — editing prefills from the saved
  // order, and the customer surface never receives this handoff.
  useEffect(() => {
    if (isEditMode || isCustomerMode) return;
    if (customerPrefillRef.current) return;
    const state = location.state as
      | { customerId?: number; customerName?: string; customerEmail?: string; customerPhone?: string }
      | null;
    if (!state) return;
    const { customerId, customerName, customerEmail, customerPhone } = state;
    if (!customerId && !customerName && !customerEmail && !customerPhone) return;
    customerPrefillRef.current = true;
    if (customerName) setCustomerSearch(customerName);
    setDeliverTo((prev) => prev.map((p, i) => (i === 0
      ? {
          ...p,
          fullName: p.fullName || customerName || '',
          email: p.email || customerEmail || '',
          phone: p.phone || customerPhone || '',
        }
      : p)));
    if (typeof customerId === 'number' && Number.isFinite(customerId)) {
      setPrefillCustomerId(customerId);
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [isEditMode, isCustomerMode, location.state, location.pathname, navigate]);

  // Once the customers list resolves, match the handoff customer id and run the
  // existing pickCustomer flow so the card lights up and recipient email/phone
  // + saved address prefill exactly as a manual pick would.
  useEffect(() => {
    if (prefillCustomerId == null) return;
    const match = apiCustomers.find((c) => String(c.id) === String(prefillCustomerId));
    if (!match) return;
    pickCustomer(match);
    setPrefillCustomerId(null);
  }, [prefillCustomerId, apiCustomers]);

  return {
    customerSearch, setCustomerSearch,
    apiCustomers,
    customersLoading, customersError,
    selectedCustomer, setSelectedCustomer,
    editCustomerId, setEditCustomerId,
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
  };
}
