import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { searchAddresses, reverseGeocodeStructured, GeocoderUnavailableError, ADDRESS_SEARCH_UNAVAILABLE_MESSAGE, type GeocodedLocation } from '../../services/geocoding';
import { resolveLocationByNames } from '../../services/world';
import { haversineDistanceKm } from '../../services/routing';
import { isUsableCoordinate } from '../../utils/coordinates';
import { LocationSelect, type LocationValue } from './LocationSelect';
import { useMapModal } from './MapModalProvider';
import { type AddressData, emptyAddress, formatAddressString } from './AddressFields';
import RequiredMark from './RequiredMark';

/**
 * One-stop address input used by every address-capturing form across the
 * app — Add/Edit Customer, Add/Edit Driver, Settings locations, the
 * customer storefront's Addresses page, and the Add Order pickup/dropoff
 * pickers (which still own their wizard state but reuse the autocomplete
 * surface).
 *
 * The component owns two coordinated UI pieces:
 *   1. A "search" field at the top that runs Nominatim search-as-you-type
 *      and shows a dropdown of matches. Picking a match writes back the
 *      structured fields below + lat/lng.
 *   2. A "Pin on map" button that opens the singleton map picker via
 *      `useMapModal().openPinPicker(...)`. Confirm reverse-geocodes the
 *      picked coords and writes back ALL fields the same way the
 *      autocomplete does.
 *   3. Individual editable fields (Street, City, State, Postal, Country
 *      via LocationSelect).
 *
 * `value` carries everything the caller persists: name strings, FK ids,
 * lat/lng. Forms only need to render `<AddressInput value onChange />`
 * and read those fields straight off `value` when saving.
 *
 * The heavy map UI is hosted once at the root via `MapModalProvider` —
 * this component no longer embeds a `MapContainer` preview or mounts its
 * own `MapPickerModal`.
 */

export interface AddressInputValue extends AddressData {
  latitude: number | null;
  longitude: number | null;
}

export const emptyAddressInputValue = (): AddressInputValue => ({
  ...emptyAddress(),
  latitude: null,
  longitude: null,
});

interface AddressInputProps {
  value: AddressInputValue;
  onChange: (next: AddressInputValue) => void;
  /** Visible label for the top search field. Defaults to "Map address" —
   *  one consistent label across every form so the address surface looks
   *  the same everywhere. Override only if a surface needs distinct
   *  pickup/dropoff labels in the same view. */
  label?: string;
  /** Marks the search field with a red asterisk. Visual only — callers
   *  enforce required-ness in their own validation. */
  required?: boolean;
  /** Hide the country/state/city/postal block. Used by surfaces that
   *  only want a free-text street + pin (driver home address). */
  hideStructuredFields?: boolean;
  /** Collapse the country/state/city/postal block behind an "Enter address
   *  details manually" disclosure instead of showing it inline. Used by the
   *  Add Order pickup/dropoff custom-address path, where the pin /
   *  autocomplete normally resolves these fields automatically — the
   *  expander is a fallback for when it can't. Auto-opens when any of those
   *  fields already has a value or a reverse-geocode failed. Ignored when
   *  `hideStructuredFields` is set. */
  structuredFieldsCollapsible?: boolean;
  /**
   * @deprecated Accepted for backward compatibility but ignored. The
   * preview map was removed when the picker moved into the singleton
   * `MapModalProvider`; there is no longer an embedded map to hide.
   * Safe to remove from call-sites at any time.
   */
  hidePreview?: boolean;
  /**
   * @deprecated Accepted for backward compatibility but ignored. The
   * singleton map picker (`MapModalProvider`) renders the pin with its
   * own default styling regardless of pickup/dropoff intent. Safe to
   * remove from call-sites at any time.
   */
  pinType?: 'pickup' | 'dropoff';
  /** Optional placeholder for the search field. */
  placeholder?: string;
  /** Disabled state for the whole component. */
  disabled?: boolean;
  /** Read-only: every text field stays selectable/copyable but isn't
   *  editable, and all interactive triggers (autocomplete suggestions,
   *  pin / clear buttons, country/state/city dropdowns) are locked.
   *  Distinct from `disabled`, which greys out + blocks text selection. */
  readOnly?: boolean;
  /** Override for the "Clear pin" chip, which renders inline next to
   *  "Pinned ✓" whenever the address is pinned. By default clearing just nulls
   *  `latitude`/`longitude` on `value`; pass this when the caller tracks extra
   *  pin state (e.g. locationSource) and needs to own the whole reset —
   *  the default is then skipped entirely. */
  onClearPin?: () => void;
  /** The coordinates on `value` are a placeholder the caller parked here (e.g.
   *  a pin anchored at the pickup location so there is something to drag on an
   *  otherwise empty map) rather than a location anyone chose.
   *
   *  The pin control then keeps its "Pin on map" call to action instead of
   *  reporting "Pinned ✓", and the coordinate readout says the pin is only a
   *  starting point. Without this the field claimed a drop-off was pinned the
   *  instant a customer with no saved address was selected — while the form
   *  was simultaneously erroring that the drop-off address was missing. */
  pinIsPlaceholder?: boolean;
}

const SEARCH_DEBOUNCE_MS = 300;

/** "23.85353, 90.41250" — what MapPickerModal hands back when it can't name a
 *  point. It looks like a comma-separated address but isn't one. */
const COORDINATE_PAIR_RE = /^\s*[+-]?\d+(\.\d+)?\s*,\s*[+-]?\d+(\.\d+)?\s*$/;

const isCoordinatePair = (text: string): boolean => COORDINATE_PAIR_RE.test(text);

/**
 * How far the geocoder's answer may sit from the dropped pin before we say so.
 * A reverse lookup returns the nearest thing OSM knows about, so a pin in an
 * unmapped courtyard or on a new building comes back labelled with the road
 * outside — the text and the pin then disagree and the user reads it as "the
 * pin moved". 150 m is past normal building/entrance offsets but well short of
 * "wrong street".
 */
const LABEL_DRIFT_NOTICE_METERS = 150;

/** Short, readable distance for the drift notice. */
const formatDriftDistance = (meters: number): string =>
  meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;

const AddressInput: React.FC<AddressInputProps> = ({
  value,
  onChange,
  label = 'Map address',
  required = false,
  hideStructuredFields = false,
  structuredFieldsCollapsible = false,
  // `hidePreview` and `pinType` accepted but intentionally unused — see prop docs above.
  hidePreview: _hidePreview,
  pinType: _pinType,
  placeholder = 'Search or paste a full address',
  disabled = false,
  readOnly = false,
  onClearPin,
  pinIsPlaceholder = false,
}) => {
  const { openPinPicker } = useMapModal();
  // `locked` covers both disabled and read-only for the interactive
  // triggers (pin/clear buttons, dropdowns). Text inputs use the
  // read-only attr separately so their values stay copyable.
  const locked = disabled || readOnly;
  // Are there coordinates at all, and did anyone actually choose them? A
  // placeholder anchor has coords (there's a pin on the map to drag) but was
  // not chosen, so it must not present as a set pin or offer "Clear pin" —
  // there is nothing of the operator's to clear.
  // Usable, not merely non-null: a 0,0 pair is Null Island (open water in the
  // Gulf of Guinea), which a failed geocode or an uninitialised column leaves
  // behind. Reporting it as "Pinned ✓" told the merchant a location was set
  // while every map built from it showed the ocean.
  const hasCoords = isUsableCoordinate(value.latitude, value.longitude);
  const hasChosenPin = hasCoords && !pinIsPlaceholder;
  // Local mirror of the search box. The box IS the street line — it reads and
  // writes `value.street` — so we seed it straight from `value.street`, NOT
  // from `formatAddressString(value)` (street + city + state + postal +
  // country). Seeding from the flattened string was the root of two bugs:
  //   • it let the box display a full address while `value.street` stayed
  //     empty after a pin whose reverse-geocode had no road ("street is
  //     required" with no field to fix), and
  //   • editing the box wrote the whole flattened string back into
  //     `value.street`, so the next re-sync re-appended city/state/country and
  //     produced the "…Bangladesh, Gazipur, Dhaka Division, 1701…" garble.
  // The Country / State / City / Postal breakdown lives in the structured
  // fields below; the box only ever shows the street.
  const [searchQuery, setSearchQuery] = useState(() => value.street);
  // While the box isn't being edited it SHOWS the full address (street,
  // city, state, postal, country) so a saved location reads in full; on focus
  // it switches to the street line, which is all the box ever edits. Display
  // only — nothing flattened is ever written back into `value.street`, so the
  // garble described above can't return.
  const [isEditingBox, setIsEditingBox] = useState(false);
  const fullAddress = formatAddressString(value);
  // With no street yet the "full address" is only the locked country, and the
  // box showed "United States" as though an address had been entered.
  const boxValue = isEditingBox || !fullAddress || !value.street.trim() ? searchQuery : fullAddress;
  const [suggestions, setSuggestions] = useState<GeocodedLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  /** True while a pin confirm or autocomplete pick is in flight — covers
   *  both the Nominatim reverse-geocode call AND the world-table FK
   *  resolution that follows. Lets the UI show a "Resolving address…"
   *  hint and lets the LocationSelect treat its disabled dropdowns as
   *  "loading" instead of "broken." */
  const [isResolving, setIsResolving] = useState(false);
  /** Surface a clear message when reverse-geocoding failed so the
   *  merchant knows the pin landed but the structured fields didn't
   *  auto-fill. Cleared on the next pin/search interaction. */
  const [resolveError, setResolveError] = useState<string | null>(null);
  // Only the "service unreachable" failure is worth a retry button — if the
  // geocoder answered and simply has no address for the point, retrying just
  // asks the same question again.
  const [canRetryResolve, setCanRetryResolve] = useState(false);
  /** Distance, in metres, between a pin the user dropped and the address the
   *  geocoder came back with — set only once it's far enough to be worth
   *  mentioning. The pin is always the source of truth; this exists so a
   *  borrowed label is visible rather than a silent substitution the user
   *  reads as "my pin moved". */
  const [labelDriftMeters, setLabelDriftMeters] = useState<number | null>(null);
  // Disclosure state for the collapsible structured block (only used when
  // `structuredFieldsCollapsible`). Seed open when the address already
  // carries any structured part so an existing/edited address doesn't hide
  // its own details. The effect below re-opens it if a later geocode fails.
  const hasStructuredContent =
    !!(value.city || value.state || value.postalCode || value.country);
  const [showStructured, setShowStructured] = useState(hasStructuredContent);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  // True only while the user is actively typing in the address field. Lets
  // us suppress search-as-you-type / the suggestions dropdown when the value
  // arrives already pinned (lat/lng set) — a saved address that's anchored on
  // the map shouldn't pop suggestions or re-geocode itself. The flag flips on
  // the next keystroke (the user is now describing a new place), and resets on
  // any external value swap or when a pin / suggestion re-anchors the field.
  const userEditedRef = useRef(false);
  // The last street string the user typed, so the re-sync effect below can
  // tell a genuine external swap (saved-address pick, record load) apart from
  // the echo of the user's own edit and only reset `userEditedRef` for the
  // former.
  const typedStreetRef = useRef(value.street);

  // Re-sync the search box when the parent swaps `value` wholesale (e.g.
  // loading a different record). Picking a suggestion / dragging the pin
  // both flow through `applyGeocoded` below, which sets searchQuery
  // directly so this effect is a no-op for those.
  useEffect(() => {
    // Re-seed the box only when the parent swaps `value.street` out from under
    // us (loaded a record, picked a saved address, dropped a pin) — detected by
    // the street differing from the text the user last typed. When the change
    // is just the echo of the user's own keystroke, leave searchQuery alone.
    // The box mirrors `value.street` only, so we never fold city/state/country
    // back in here — that was the source of the manual-edit garble.
    if (value.street === typedStreetRef.current) return;
    setSearchQuery((prev) => (prev === value.street ? prev : value.street));
    userEditedRef.current = false;
    typedStreetRef.current = value.street;
  }, [value.street]);

  // Auto-open the collapsible structured block when a reverse-geocode fails
  // (so the manual fallback is right there) or when structured content
  // appears from a pick/seed. We never auto-close it — once the user has
  // seen the fields we leave them in view.
  useEffect(() => {
    if (!structuredFieldsCollapsible) return;
    if (resolveError || hasStructuredContent) setShowStructured(true);
  }, [structuredFieldsCollapsible, resolveError, hasStructuredContent]);

  // Close the suggestions dropdown on outside click.
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(e.target as Node)) setShowSuggestions(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Debounced Nominatim search-as-you-type. Aborts the previous request
  // when the query changes so we don't render stale results out of order.
  useEffect(() => {
    const trimmed = searchQuery.trim();
    // In read-only (view) mode we never search-as-you-type — the saved
    // address seeds searchQuery on mount, which would otherwise fire a
    // geocode and auto-open the suggestions dropdown even though the user
    // isn't editing. Skip the search entirely and keep the list closed.
    if (readOnly) {
      setSuggestions([]);
      setShowSuggestions(false);
      setIsSearching(false);
      setSearchError(null);
      abortRef.current?.abort();
      return;
    }
    // Already pinned and untouched → don't suggest anything. A saved address
    // that carries a lat/lng is authoritative, so we carry it forward as-is
    // instead of popping autocomplete matches the moment the field mounts.
    // The moment the user edits the text (`userEditedRef`) we treat it as a
    // new place and resume search-as-you-type below.
    if (isUsableCoordinate(value.latitude, value.longitude) && !userEditedRef.current) {
      setSuggestions([]);
      setShowSuggestions(false);
      setIsSearching(false);
      setSearchError(null);
      abortRef.current?.abort();
      return;
    }
    if (trimmed.length < 3) {
      setSuggestions([]);
      setIsSearching(false);
      setSearchError(null);
      abortRef.current?.abort();
      return;
    }
    setIsSearching(true);
    setSearchError(null);
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    const timer = window.setTimeout(async () => {
      try {
        const matches = await searchAddresses(trimmed, { limit: 6, signal: controller.signal });
        if (controller.signal.aborted) return;
        setSuggestions(matches);
        setShowSuggestions(matches.length > 0);
      } catch (err) {
        if (controller.signal.aborted) return;
        // The address service failed (not "no match"): say so instead of
        // showing an empty suggestion box.
        setSearchError(ADDRESS_SEARCH_UNAVAILABLE_MESSAGE);
        setSuggestions([]);
        setShowSuggestions(false);
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, readOnly]);

  // Single funnel for "we got a geocoded result, now fold it into value".
  // Used by autocomplete pick, map-pin confirm, and the implicit pin drag
  // event from the preview map. Preserves any FK ids the user already
  // picked from the LocationSelect dropdowns — those win over what
  // Nominatim returns since the user's explicit choice is more
  // authoritative than a fuzzy match.
  const applyGeocoded = useCallback(
    (geo: GeocodedLocation) => {
      // Optimistic write — populates the name strings + lat/lng + the
      // typed search box right away. The world-table FK lookup below
      // runs asynchronously and re-emits onChange once it has the
      // country/state/city ids so the dropdowns can pre-select them.
      //
      // Every non-street field overwrites whatever was there before.
      // Without this, pinning a totally different location (e.g. a
      // Nebraska coordinate after the form was previously filled with
      // a Cambodian address) leaked the old city/state/postal into
      // the new pin when Nominatim's reverse-geocode returned a
      // sparser response. Street is the one exception — Nominatim
      // doesn't know apartment numbers / unit suffixes the user
      // typed, so we keep their text when the geo doesn't have a
      // street name.
      // Street fallback order: the geocoded road, else the street the user
      // already typed, else the locality name, else the first segment of the
      // display name. This guarantees a non-empty street after any pin — a
      // rough pin whose reverse-geocode carries no road (e.g. Gazipur) used to
      // land back on an empty `value.street` and trip "street is required".
      const resolvedStreet =
        geo.address.street ||
        value.street ||
        geo.address.city ||
        (geo.displayName ? geo.displayName.split(',')[0].trim() : '');
      const next: AddressInputValue = {
        ...value,
        street: resolvedStreet,
        city: geo.address.city,
        state: geo.address.state,
        postalCode: geo.address.postalCode,
        country: geo.address.country,
        // Reset the FK ids when fields are repopulated from a new pin
        // — the optimistic write below kicks off the world-table
        // lookup that will refill the right ones. Keeping the old
        // ids would leave the LocationSelect dropdowns pointing at
        // a previously-selected country/state/city that no longer
        // matches the textual fields.
        country_id: null,
        state_id: null,
        city_id: null,
        latitude: geo.lat,
        longitude: geo.lng,
      };
      onChange(next);
      // The box mirrors the street line, so show the resolved street (not the
      // flattened display name) to keep the field and `value.street` in lockstep.
      setSearchQuery(next.street);
      setShowSuggestions(false);
      setSuggestions([]);
      setResolveError(null);
      setLabelDriftMeters(null);
      // The field is now anchored to a picked match / dropped pin — clear the
      // "user is editing" flag so we don't immediately re-suggest off the
      // freshly written address.
      userEditedRef.current = false;
      typedStreetRef.current = next.street;

      // Resolve country/state/city names → world-table FK ids so the
      // LocationSelect dropdowns (which key off ids) come pre-populated
      // and stay editable. Without this the dropdowns showed the right
      // text but disabled themselves because country_id was null.
      // `setIsResolving` gates the visual hint while we wait so the
      // merchant doesn't think the dropdowns are broken during the
      // ~1 s nominatim round-trip.
      setIsResolving(true);
      void (async () => {
        try {
          const resolved = await resolveLocationByNames({
            countryCode: geo.address.countryCode,
            countryName: geo.address.country,
            stateName: geo.address.state,
            cityName: geo.address.city,
          });
          onChange({
            ...next,
            country: resolved.country_name || next.country,
            state: resolved.state_name || next.state,
            city: resolved.city_name || next.city,
            country_id: resolved.country_id,
            state_id: resolved.state_id,
            city_id: resolved.city_id,
          });
        } catch {
          /* leave the name-only optimistic write — user can pick from the
           *  dropdowns manually */
        } finally {
          setIsResolving(false);
        }
      })();
    },
    [value, onChange],
  );

  // Manual edits to one of the structured fields. We DON'T overwrite the
  // search field — the user is fine-tuning, not searching — but we DO
  // clear lat/lng since the pin no longer matches the typed address.
  // Caller can hit "Pin on map" to re-anchor.
  const handleFieldChange = useCallback(
    (patch: Partial<AddressInputValue>) => {
      onChange({ ...value, ...patch });
    },
    [value, onChange],
  );

  const handleLocationChange = useCallback(
    (loc: LocationValue) => {
      onChange({
        ...value,
        country_id: loc.country_id,
        state_id: loc.state_id,
        city_id: loc.city_id,
        country: loc.country_name,
        state: loc.state_name,
        city: loc.city_name,
      });
    },
    [value, onChange],
  );

  const locationValue: LocationValue = useMemo(
    () => ({
      country_id: value.country_id,
      state_id: value.state_id,
      city_id: value.city_id,
      country_name: value.country,
      state_name: value.state,
      city_name: value.city,
    }),
    [value.country_id, value.state_id, value.city_id, value.country, value.state, value.city],
  );

  // Ask the geocoder what's at a pinned point and fold the answer into the
  // structured fields. Split out of the pin handler so the "Try again" link can
  // re-run exactly the same lookup — `force` skips the session cache, which
  // stores nulls and would otherwise make every retry a silent no-op.
  const resolvePinnedLocation = useCallback(
    async (lat: number, lng: number, force = false) => {
      setResolveError(null);
      setCanRetryResolve(false);
      setLabelDriftMeters(null);
      setIsResolving(true);
      try {
        const structured = await reverseGeocodeStructured({ lat, lng }, undefined, { force });
        if (structured) {
          // The PIN's coordinates go through, never the matched address's —
          // the user chose this point, the label is only our best name for it.
          applyGeocoded({ lat, lng, displayName: structured.displayName, address: structured.address });
          // applyGeocoded re-enters its own setIsResolving cycle;
          // no need to clear it here.
          // …but say so when the name we borrowed comes from meaningfully
          // further away. Runs after applyGeocoded, which resets this.
          if (structured.matchedPoint) {
            const driftMeters = haversineDistanceKm({ lat, lng }, structured.matchedPoint) * 1000;
            setLabelDriftMeters(driftMeters > LABEL_DRIFT_NOTICE_METERS ? driftMeters : null);
          }
        } else {
          setIsResolving(false);
          setResolveError("Couldn't auto-fill country / state / city for this location - please fill them manually below.");
        }
      } catch (err) {
        setIsResolving(false);
        setCanRetryResolve(true);
        setResolveError(
          err instanceof GeocoderUnavailableError
            ? "The address service didn't respond. Your pin is saved - try again, or fill country / state / city manually below."
            : "Couldn't reach the address service. Pin saved - please fill country / state / city manually below.",
        );
      }
    },
    [applyGeocoded],
  );

  // Open the singleton pin picker. The provider handles modal lifecycle;
  // we just pass an `onConfirm` that mirrors the previous local-modal
  // behavior — base patch first, then reverse-geocode for the structured
  // fields, falling back to `resolveError` on network/empty responses.
  const handleOpenPinPicker = useCallback(() => {
    openPinPicker({
      initialLat: value.latitude ?? undefined,
      initialLng: value.longitude ?? undefined,
      initialAddress: searchQuery || value.street || undefined,
      title: `Pin ${label.toLowerCase()}`,
      onConfirm: async ({ lat, lng, address }) => {
        // The picker's documented fallback when it can't name a point is the
        // coordinate pair itself ("23.85353, 90.41250"). Splitting that on the
        // comma below yielded a street of "23.85353" — a bare latitude, saved
        // as the address. A coordinate is not a label, so drop it and let the
        // field stay empty; the pin itself is shown under the input.
        const pickerLabel = isCoordinatePair(address) ? '' : address;
        const basePatch: AddressInputValue = {
          ...value,
          latitude: lat,
          longitude: lng,
          // Seed the street with only the FIRST segment of the geocode label,
          // never the full "street, city, state, postal, country" display_name.
          // The structured reverse-geocode below refines it; but if that fails,
          // keeping the whole label here made formatAddressString re-append
          // city/state/postal/country that were already embedded in it —
          // producing the "Islon, 1998, Bangladesh, …, 1998, Bangladesh, …"
          // duplication reported in the bug list.
          street: value.street.trim() || pickerLabel.split(',')[0].trim() || pickerLabel,
        };
        onChange(basePatch);
        setSearchQuery(basePatch.street);
        // Dropping a pin anchors the field — don't let the just-written
        // address re-trigger suggestions.
        userEditedRef.current = false;
        typedStreetRef.current = basePatch.street;
        await resolvePinnedLocation(lat, lng);
      },
    });
  }, [openPinPicker, value, searchQuery, label, onChange, resolvePinnedLocation]);

  // Drop the pin without touching the typed address. Callers that track extra
  // pin state (order wizard, customer create-order) pass `onClearPin` and own
  // the whole reset; everyone else gets this default, which is why the driver's
  // home-address card had a "Pinned ✓" chip with no way back.
  const handleClearPin = useCallback(() => {
    setResolveError(null);
    setCanRetryResolve(false);
    setLabelDriftMeters(null);
    if (onClearPin) {
      onClearPin();
      return;
    }
    onChange({ ...value, latitude: null, longitude: null });
  }, [onClearPin, onChange, value]);

  const inputClass = 'w-full min-w-0 box-border px-3 py-2 bg-white border border-gray-200 rounded-xl text-[12px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40 transition-all';
  const labelClass = 'block text-[11px] font-medium text-gray-700 mb-1 uppercase tracking-wide';

  return (
    <div className="space-y-3" ref={wrapperRef}>
      {/* Top: full-text search with autocomplete + Pin button */}
      <div>
        <label className={labelClass}>
          {label}{required && <RequiredMark />}
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={boxValue}
              title={isEditingBox ? undefined : fullAddress || undefined}
              onChange={(e) => {
                // A keystroke means the user is now describing a new place —
                // flag it so the pinned-address suggestion suppression lifts
                // and search-as-you-type resumes.
                userEditedRef.current = true;
                typedStreetRef.current = e.target.value;
                // The user is correcting the label by hand — that's exactly
                // what the drift notice invites, so retire it.
                setLabelDriftMeters(null);
                setSearchQuery(e.target.value);
                handleFieldChange({ street: e.target.value });
              }}
              onFocus={() => {
                if (!readOnly) setIsEditingBox(true);
                if (!readOnly && suggestions.length) setShowSuggestions(true);
              }}
              onBlur={() => setIsEditingBox(false)}
              placeholder={placeholder}
              className={inputClass}
              disabled={disabled}
              readOnly={readOnly}
              autoComplete="off"
            />
            {isSearching && (
              <span className="absolute inset-y-0 right-2.5 flex items-center text-[10px] text-gray-400">
                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
              </span>
            )}
            {showSuggestions && !readOnly && suggestions.length > 0 && (
              <ul className="absolute z-30 left-0 right-0 mt-1 max-h-72 overflow-auto rounded-xl border border-gray-200 bg-white shadow-lg text-[12px]">
                {suggestions.map((s, idx) => (
                  <li key={`${s.lat}-${s.lng}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => applyGeocoded(s)}
                      className="block w-full text-left px-3 py-2 hover:bg-[#2548AB]/5 focus:bg-[#2548AB]/5 focus:outline-none border-b border-gray-100 last:border-b-0"
                    >
                      <span className="font-medium text-gray-800 truncate block">{s.displayName}</span>
                      <span className="text-[10px] text-gray-400">
                        {s.lat.toFixed(4)}, {s.lng.toFixed(4)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button
            type="button"
            onClick={handleOpenPinPicker}
            disabled={locked}
            className={`shrink-0 px-3 py-2 text-[11px] font-semibold rounded-xl border whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${
              hasChosenPin
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border-[#2548AB]/30 bg-white text-[#2548AB] hover:bg-[#2548AB]/5'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {hasChosenPin ? 'Pinned ✓' : 'Pin on map'}
          </button>
          {hasChosenPin && (
            <button
              type="button"
              onClick={handleClearPin}
              disabled={locked}
              className="shrink-0 px-3 py-2 text-[11px] font-semibold rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-800 whitespace-nowrap transition-colors"
            >
              Clear pin
            </button>
          )}
        </div>
        {searchError && <p className="mt-1 text-[10px] text-amber-600">{searchError}</p>}
        {isResolving && (
          <p className="mt-1 text-[10px] text-[#2548AB] inline-flex items-center gap-1.5">
            <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
            </svg>
            Refining country / state / city from your pin — you can save now.
          </p>
        )}
        {!isResolving && resolveError && (
          <p className="mt-1 text-[10px] text-amber-600">
            {resolveError}
            {canRetryResolve && hasCoords && (
              <button
                type="button"
                onClick={() => void resolvePinnedLocation(value.latitude as number, value.longitude as number, true)}
                disabled={locked}
                className="ml-1.5 font-semibold underline hover:text-amber-800 disabled:opacity-50"
              >
                Try again
              </button>
            )}
          </p>
        )}
        {/* Shown even alongside the warning above — when the address couldn't be
            named, these coordinates are the only record of where the pin is.
            A placeholder anchor says so rather than reporting a chosen pin. */}
        {hasCoords && !isResolving && (
          <p className="mt-1 text-[10px] text-gray-500">
            {pinIsPlaceholder ? 'Starting point at' : 'Pinned at'}{' '}
            {value.latitude!.toFixed(5)}, {value.longitude!.toFixed(5)}
            {pinIsPlaceholder ? ' — drag it or pin on the map to set the real location.' : '.'}
          </p>
        )}
        {/* Calm, non-blocking: the pin is already saved and correct — this only
            explains why the text beside it names somewhere slightly else. */}
        {labelDriftMeters !== null && !isResolving && (
          <p className="mt-1 text-[10px] text-gray-500">
            We used the nearest known address, about {formatDriftDistance(labelDriftMeters)} from your pin.
            Your pin is what gets saved — edit the address above if it isn't right.
          </p>
        )}
      </div>

      {/* Structured fields. The street line is no longer a separate input —
          it's merged into the single searchable / pinnable address field
          above (`value.street` is what that field reads + writes). What
          remains here is the location hierarchy the pin / autocomplete
          auto-fills: Country / State / City, then Postal code. */}
      {!hideStructuredFields && structuredFieldsCollapsible && !showStructured && !readOnly && (
        <button
          type="button"
          onClick={() => setShowStructured(true)}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2548AB] hover:text-[#1e3d8f]"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Enter address details manually
        </button>
      )}
      {!hideStructuredFields && (!structuredFieldsCollapsible || showStructured || readOnly) && (
        <div className="space-y-3">
          {/* Read-only locks the country/state/city dropdowns from opening.
              Their selected values stay visible here and remain copyable
              from the address summary panel alongside this form. */}
          <div className={readOnly ? 'pointer-events-none' : undefined}>
            <LocationSelect
              value={locationValue}
              onChange={handleLocationChange}
              required={required}
              // `disabled` makes the trigger buttons unfocusable so the
              // dropdowns can't be opened by keyboard either (the menu is
              // portalled outside the pointer-events-none wrapper above).
              disabled={readOnly}
              inputClass={inputClass}
              labelClass={labelClass}
              // Flow through the async-resolve hint so the state / city
              // dropdowns render a "Loading…" affordance during the
              // brief window between pin-on-map confirm and the
              // world-table FK lookup completing.
              resolving={isResolving}
              // Once the address is anchored to map coordinates, the pin's
              // country is authoritative — let it override the store-country
              // lock instead of being forced back (which blanked State/City
              // for any pin outside the store's country).
              allowPinnedCountry={hasCoords}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 min-w-0">
              <label className={labelClass}>Postal code</label>
              <input
                type="text"
                value={value.postalCode}
                onChange={(e) => handleFieldChange({ postalCode: e.target.value })}
                placeholder="e.g. 10001"
                className={inputClass}
                disabled={disabled}
                readOnly={readOnly}
              />
            </div>
          </div>
        </div>
      )}

      {/* Preview map + local MapPickerModal removed in the map-consolidation
          pass. The pin picker is now the singleton modal hosted by
          `MapModalProvider` and opened via `handleOpenPinPicker` above. */}
    </div>
  );
};

export default AddressInput;
