# Customer addresses

> Module: `customer` · Source: [views/tenant/customer/CustomerAddressesView.tsx](../../../views/tenant/customer/CustomerAddressesView.tsx) · Route `/customer/dashboard/addresses` · Documented from current code

## Route(s)
- `/customer/dashboard/addresses` — tenant customer dashboard (tenant subdomain), rendered inside `CustomerDashboardLayout`. Guarded by `ActorGuard allowedActors={['tenant_customer']}` with `loginPath="/customer/login"` (see [App.tsx](../../../App.tsx) line 460/471).

## Purpose
The address book for a signed-in tenant customer. It lists the customer's saved delivery addresses and lets them add, edit, delete, set a default, mark a billing address, and preview any address on a map. These addresses feed downstream order-creation flows (e.g. the merchant `AdvancedCreateOrderView` "Saved addresses" dropdown reads the same `/auth/addresses` records).

The page is intentionally CRUD-only: there are no order-number / order-reference inputs here (those invariants belong to the create-order wizard).

## Layout & on-screen sections
Top-to-bottom in the list state:

The list page sits in the same `dashboard-page` chrome as **My orders**, so the address table reads as the same surface.

1. **Header bar** (`AddressesHeader`) — a primary "Add address" button (accent-filled) and a "Manage your delivery addresses" caption.
2. **List body**, one of four mutually-exclusive renders:
   - **Loading** — bordered card containing `InlineLoader` ("Loading addresses…").
   - **Error** — bordered card containing `EmptyState` ("Couldn't load your addresses" + the API message) and a **Try again** button (`loadAddresses`), matching the My orders error/retry treatment.
   - **Empty** — bordered card containing `EmptyState` ("No addresses yet" / "Add an address to get started").
   - **Table** (`AddressDataTable`) — the default list view, using the same shared `DataTable` treatment as the My orders table (comfortable density, built-in search, pagination 10/25/50/100). Columns: Label (+ "Default" chip), Address (line1 + city/state/postal), Phone, and **Status** (the default row shows a "Default" chip, the rest read "Standard"). A **Filters** button — mirroring My orders — opens a collapsible panel of Label / Phone / Status multi-selects with a Clear-all chip; the action column is titled **Actions**. Row actions: View, View on map, Edit, Set as default, Move to trash. The **Edit** action (pencil) is the only way into the edit page — clicking the row body no longer opens edit. A view toggle switches to the **cards** view; both views support bulk selection and a Trash sub-view.

When an address is selected (or "Add address" is pressed), the entire content area is replaced by a **full-page detail/edit shell** (`AddressDetailModal`) rather than an overlay — the list returns on Discard/Cancel/Close. That shell is:

- **Header** (`AddressModalHeader`) — accent pin icon, an "Editing"/"New" amber pill (or the saved label + default chip when not editing), a status caption, and Discard/Cancel + Save (or an Edit button when not in edit mode). Save is enabled only when both the label and street are filled (`canSave = label.trim() && street.trim()`), matching the required-field indicators.
- **Left rail** (`AddressSummaryPanel`) — live "Address summary" preview, a "Preferences" block with two `ToggleSwitch`es ("Set as default address", "Use as billing address"), and a "Danger zone" Delete button (only for a saved, non-default record).
- **Right column** (`AddressEditForm`) — Label (required), Phone number (`CountryPhoneInput`), Email address (optional), and the shared `AddressInput` (street/city/state/postal/country + pin, `pinType="dropoff"`). Dropping a pin fills the street line with only the street — the city, state, postal code, and country populate their own fields — and the flattened address de-duplicates repeated parts, so a pinned address no longer shows a garbled or duplicated string.

The whole shell gets an amber ring + amber header treatment while `amberActive` (add-mode or edit-mode) is on.

## Components used
- [AddressesHeader](../../../views/tenant/customer/addresses/components/AddressesHeader.tsx) — "Add address" button + caption.
- [AddressDataTable](../../../views/tenant/customer/addresses/components/AddressDataTable.tsx) — wraps shared [DataTable](../../../components/common/DataTable.tsx) (My-orders-style table: density, search, pagination).
- [AddressDetailModal](../../../views/tenant/customer/addresses/dialogs/AddressDetailModal.tsx) — full-page add/edit shell, composes:
  - [AddressModalHeader](../../../views/tenant/customer/addresses/dialogs/AddressModalHeader.tsx)
  - [AddressSummaryPanel](../../../views/tenant/customer/addresses/dialogs/AddressSummaryPanel.tsx)
  - [AddressEditForm](../../../views/tenant/customer/addresses/dialogs/AddressEditForm.tsx)
- Shared commons: [InlineLoader](../../../components/common/InlineLoader.tsx), [EmptyState](../../../components/common/EmptyState.tsx), [AddressInput](../../../components/common/AddressInput.tsx), [CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx), [ToggleSwitch](../../../components/common/ToggleSwitch.tsx), and [MapModalProvider](../../../components/common/MapModalProvider.tsx) via `useMapModal()`.

## Data & API
All data is **live** from the tenant API via [services/addresses.ts](../../../services/addresses.ts). Each call is a bearer-authenticated `tenantRequest` that adds the `X-Tenant-Domain` header from the auth session and unwraps a `{ success, data }` envelope.

| Function | Method + path | When |
| --- | --- | --- |
| `fetchAddresses()` | `GET /auth/addresses` | initial load + after every save (`loadAddresses`) |
| `createAddress(payload)` | `POST /auth/addresses` | save in add-mode |
| `updateAddress(id, payload)` | `PATCH /auth/addresses/{id}` | save in edit-mode |
| `deleteAddress(id)` | `DELETE /auth/addresses/{id}` | delete (table row, card, or rail) |
| `setDefaultAddress(id)` | `POST /auth/addresses/{id}/set-default` | "Set default" from the card grid |

API base URL: `VITE_ROUTEIT_API_BASE_URL` (fallback `http://routeit-api.test/api`).

**Geocoding (third-party, not the routeit API):** [helpers.ts](../../../views/tenant/customer/addresses/helpers.ts) calls Nominatim/OpenStreetMap directly — `forwardGeocode()` (`GET nominatim.openstreetmap.org/search`) is used by `openMapView` for legacy records with no stored lat/lng, and `reverseGeocodeToAddressPatch()` (`GET .../reverse`) backs pin-drop geocoding inside `AddressInput`.

There is **no polling** — the list is fetched on mount and re-fetched after each save; deletes and set-default update local state optimistically (delete/set-default also patch `apiAddresses` in place).

## State & interactions
Key state in `CustomerAddressesView`:
- `addresses` (`SavedAddress[]`, the flat list shape) and `apiAddresses` (`ApiAddress[]`, kept so the detail modal and map viewer can read lat/lng + structured fields without re-parsing).
- `selectedId: number | 'new' | null` — `null` = list view, `'new'` = add-mode, a number = editing that record. `editMode` toggles the amber treatment; `amberActive = isAddMode || editMode`.
- Form fields: `formLabel`, `formPhone`, `formEmail`, `formSetDefault`, `formUseBilling`, and `formAddress` (an `AddressInputValue` owned end-to-end by `AddressInput`). Plus `isSubmitting` and `error`.

Interactions:
- **Add** (`openAdd`) — resets the form, sets edit-mode on, `selectedId='new'`.
- **Edit** — the Edit row action (table pencil) and the card's Edit button call `openDetail`, which lands directly in edit-mode (amber) and hydrates the form via `hydrateFormFrom`. Clicking the row body or the card body no longer opens edit — only the explicit Edit affordance does (and it carries the pointer cursor). `openView` (table "View" action) opens read-only; `enterEditMode` flips an open record into edit.
- **Save** (`handleSave`) — validates label + street inline, builds the payload with `buildAddressPayload` (street written line-1-only; `is_default`/`is_billing`/email persisted on the same write), calls create or update, then `loadAddresses()` and closes the shell.
- **Delete** (`handleDelete`) — calls the API and filters both local arrays; closes the shell if the deleted record was open. Hidden for the default record.
- **Set default** (`handleSetDefault`) — invoked from the detail/edit shell; calls `setDefaultAddress` and flips the `isDefault`/`is_default` flags locally so siblings reflect the single-default invariant. (The edit form's "Set as default" toggle also persists default on save.)
- **View on map** (`openMapView`) — uses the stored lat/lng when present, else forward-geocodes via Nominatim, then opens the shared location viewer.

The legacy "line2"/apartment field was removed from the UI; `hydrateFormAddress` still splits an existing `street` on `" | "` and keeps only the primary line.

## Dialogs & modals
- **Address detail / edit shell** (`AddressDetailModal`) — not a centered modal; it replaces the dashboard content area as a full-page form when `selectedId !== null`. Covers add, view, and edit. Contains the header, left summary/preferences/danger rail, and the right edit form.
- **Location viewer** — provided by the shared `MapModalProvider`; `openMapView()` calls `openLocationViewer({ lat, lng, address, title })`. There is no inline map modal in this view (the old `mapCoords`/`mapLoading`/`mapError` state was removed).

## Empty, loading & error states
- **Loading** — `isLoadingAddresses` true: bordered card with `InlineLoader` "Loading addresses…".
- **Empty** — list loaded but length 0: bordered card with `EmptyState` "No addresses yet" / "Add an address to get started".
- **Fetch error** — `loadAddresses` sets `loadError`; the page shows an `EmptyState` "Couldn't load your addresses" (+ the message) with a **Try again** button, so a failed load no longer masquerades as an empty account.
- **Phone validation** — the country-code phone field shows a red "Select a country code for this phone number" hint (and a red outline on the code picker) when a number is typed without a country code selected, so the number can't be silently dropped when the address is saved.
- **Save error** — surfaced inline in the edit form as a red banner (validation messages or the API error message). Delete/set-default failures are swallowed silently.

## File map
```
views/tenant/customer/
  CustomerAddressesView.tsx          # page: list/detail orchestration, fetch + CRUD wiring
  addresses/
    types.ts                         # SavedAddress UI shape; re-exports ApiAddress
    helpers.ts                       # apiToLocal, buildAddressPayload, hydrateFormAddress,
                                     #   forward/reverse geocode (Nominatim), googleMapsHref
    components/
      AddressesHeader.tsx            # "Add address" button + caption
      AddressDataTable.tsx           # shared DataTable columns + row actions (the list view)
    dialogs/
      AddressDetailModal.tsx         # full-page add/edit shell (composes the 3 below)
      AddressModalHeader.tsx         # title/amber pill + Discard/Save/Edit
      AddressSummaryPanel.tsx        # summary preview + default/billing toggles + delete
      AddressEditForm.tsx            # label/phone/email + shared AddressInput
```
External: [services/addresses.ts](../../../services/addresses.ts) (API), shared commons under `components/common/`.

## Notes
- **Full-page edit, not an overlay** — the current design swaps the whole content area for `AddressDetailModal` (the prior modal-over-list popup was removed as cramped). Despite the `Modal` filename, it renders inline as a page shell.
- **Edit opens immediately** — card click and Edit both go straight into edit-mode (amber); the old two-click "open then click Edit" flow is gone. `enterEditMode` is retained mostly as a safe path for the read-only `openView`.
- **Default + billing toggles persist on save** — both live on the left rail and write to form state; the payload carries `is_default`/`is_billing` so no follow-up `set-default` round-trip is needed from the editor. The dedicated `POST .../set-default` endpoint is still used by the `handleSetDefault` path.
- **Single table view** — the earlier table/cards view toggle (and `AddressCardGrid`) were removed; the page now shows one shared-`DataTable` list that mirrors the My orders table, and the always-empty "Last used" column was dropped.
- **Known gaps**: delete/set-default failures still surface only as a toast. Map preview depends on Nominatim/OpenStreetMap for records lacking stored coordinates.
