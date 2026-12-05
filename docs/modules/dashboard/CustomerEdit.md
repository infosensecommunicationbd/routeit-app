# Customer edit

> Module: `dashboard` · Source: [views/dashboard/customers/CustomerEditPage.tsx](../../../views/dashboard/customers/CustomerEditPage.tsx) · Route `/dashboard/customers/:id/edit` · Documented from current code

## Route(s)
- `/dashboard/customers/:id/edit` — tenant subdomain dashboard ; guarded by `ActorGuard` (allowed actors `tenant_merchant`, `merchant_owner`) and nested under `DashboardLayout` / `ActiveBranchProvider` (see [App.tsx](../../../App.tsx) line 423). A logged-in customer or driver is bounced to their own portal.

## Purpose
Full-page editor for a single customer record, opened by a merchant from the customer list or the customer detail page. It mirrors the `CustomerDetailPage` layout (same hero card, same sectioned grid) but turns every read-only display into a form input.

The customer's email and phone are shown read-only, with the hint "Only the customer can change this, from their own account." — they are the customer's sign-in details. The other profile fields (name, type, status, delivery instructions, optional details, password, avatar) are batched into a single Save click that fires one `PATCH`. Addresses are managed independently — each row has its own Save / Delete / Set default buttons that hit their own endpoints. `:id` is read from the URL and coerced to a number; a non-numeric or missing id falls through to the not-found error state.

## Layout & on-screen sections
Top to bottom (rendered only after the customer loads):

1. **Breadcrumb header** (`BreadcrumbHeader`) — `Customers › {name} › Edit` breadcrumb (first two crumbs navigate back to the list / detail page) plus right-aligned `Cancel` and `Save changes` buttons. Save is disabled when nothing is dirty (`title="No changes to save"`) or while saving (spinner + `Saving…`).
2. **Save error banner** (`SaveErrorBanner`) — red banner shown only when `saveError` is set.
3. **Two-column grid** (`grid-cols-1 lg:grid-cols-3`):
   - **Profile card** (left, `lg:col-span-1`, `ProfileCard`) — header "Profile / Photo, name, contact, and status", containing:
     - **Identity section** (`IdentitySection`) — avatar upload, first/last name (required), email and phone (read-only, with their verification pills), type select (`New` / `Regular` / `VIP`), status select (`Active` / `Inactive` / `Blocked`), delivery instructions textarea.
     - **Reset password section** (`PasswordResetSection`) — "Send reset email" button plus new-password / confirm fields.
     - **Optional details section** (`OptionalDetailsSection`) — collapsed by default; date of birth, marketing opt-in toggle, comma-separated tags with live chip preview, internal notes.
   - **Addresses card** (right, `lg:col-span-2`, `AddressesCard`) — header "Addresses / Where this customer wants deliveries to land" with an "Add address" button, then one `AddressRow` per saved/draft address (or an empty-state panel).

## Components used
- [BreadcrumbHeader](../../../views/dashboard/customers/editPage/components/BreadcrumbHeader.tsx) — breadcrumb nav + Cancel/Save actions.
- [SaveErrorBanner](../../../views/dashboard/customers/editPage/components/SaveErrorBanner.tsx) — profile/address save error banner.
- [ProfileCard](../../../views/dashboard/customers/editPage/components/ProfileCard.tsx) — left column container composing the three profile sub-sections.
- [IdentitySection](../../../views/dashboard/customers/editPage/components/IdentitySection.tsx) — avatar + core identity fields.
- [PasswordResetSection](../../../views/dashboard/customers/editPage/components/PasswordResetSection.tsx) — direct password set or emailed reset link.
- [OptionalDetailsSection](../../../views/dashboard/customers/editPage/components/OptionalDetailsSection.tsx) — collapsible birthday / tags / notes / marketing.
- [AddressesCard](../../../views/dashboard/customers/editPage/components/AddressesCard.tsx) — addresses container + add button + empty state.
- [AddressRow](../../../views/dashboard/customers/editPage/components/AddressRow.tsx) — per-address editor (label select, address input, default toggle, Save/Delete/Set default).
- [PageLoader](../../../components/common/PageLoader.tsx) (shared) / [ErrorState](../../../views/dashboard/customers/editPage/components/ErrorState.tsx) — full-page loading and not-found views.
- Shared: [AvatarUpload](../../../components/common/AvatarUpload.tsx) (raster picks open the shared `ImageCropModal` crop dialog), [OwnedContactField](../../../components/common/OwnedContactField.tsx) (read-only email / phone), [PasswordField](../../../components/common/PasswordField.tsx), [ToggleSwitch](../../../components/common/ToggleSwitch.tsx), and [AddressInput](../../../components/common/AddressInput.tsx) (autocomplete + structured fields + pin-on-map modal, `pinType="dropoff"`).

## Data & API
All calls go through [services/customers.ts](../../../services/customers.ts) (via the `authorizedRequest` wrapper, which appends `tenant_id` from the session). No polling — the page loads once on mount and reloads after address mutations.

Load:
- `GET /platform/merchant/customers/{customerId}` — `fetchCustomer`, called on mount and after every address save/delete/set-default (`reload`). Hydrates the form and the address drafts.

Profile save (single Save click, only fired when text/select fields are dirty):
- `PATCH /platform/merchant/customers/{customerId}` — `updateCustomer` with `first_name`, `last_name`, `name`, `type`, `status`, `delivery_instructions`, `date_of_birth`, `internal_notes`, `tags`, `marketing_opt_in`, and (when set) `password` / `password_confirmation`.

Avatar (staged locally, committed inside the same Save flow):
- `POST /platform/merchant/customers/{customerId}/avatar` — `uploadCustomerAvatar` (multipart `avatar` field, direct `fetchWithDiagnostics` rather than the JSON wrapper).
- `DELETE /platform/merchant/customers/{customerId}/avatar` — `deleteCustomerAvatar`.
- `resolveAvatarUrl` resolves a stored avatar path against `API_BASE_URL` for display.

Password reset email (separate button):
- `POST /platform/merchant/customers/{customerId}/send-password-reset` — `sendCustomerPasswordReset`; returns the email it was sent to.

Addresses (per-row, independent of the profile Save):
- `POST /platform/merchant/customers/{customerId}/addresses` — `createCustomerAddress` (new draft).
- `PATCH /platform/merchant/customers/{customerId}/addresses/{addressId}` — `updateCustomerAddress` (existing row).
- `DELETE /platform/merchant/customers/{customerId}/addresses/{addressId}` — `deleteCustomerAddress`.
- `POST /platform/merchant/customers/{customerId}/addresses/{addressId}/set-default` — `setDefaultCustomerAddress`.

## State & interactions
State is centralized in the [useCustomerEdit](../../../views/dashboard/customers/editPage/useCustomerEdit.ts) hook:
- **Profile form state** — `firstName`, `lastName`, `type`, `status`, `deliveryInstructions`, plus optional `dateOfBirth`, `internalNotes`, `tagsRaw`, `marketingOptIn`, and the `showOptionalDetails` collapse flag. `email` / `phone` are held for display only: they are not dirty-tracked and never sent, because the API's `OwnedContactGuard` refuses a merchant-side change (including filling a blank); only a platform admin can correct them.
- **Dirty tracking** — `isTextDirty` compares every editable field against the server copy; `isProfileDirty = isTextDirty || pendingAvatarFile || pendingAvatarRemoval` drives the Save button enabled state. Avatar staging is tracked separately so a photo-only change skips the no-op profile `PATCH`.
- **Avatar staging** — `handleAvatarChange` stages a preview + pending file (or a removal flag, only when a server-side avatar exists); the upload/delete runs inside `handleSaveProfile`, not on pick.
- **Save validation** — first/last name required; if either password field is non-empty, the new password must be ≥8 chars with a letter and a number, no whitespace, and must match the confirm field. Failures set `saveError` and abort before any request.
- **Password reset email** — `handleSendResetEmail` (disabled with no email on file) sets a green `resetEmailFeedback` message.
- **Address rows** — `updateAddress` marks a row dirty; `handleSaveAddressRow` create/updates and reloads; `handleDeleteAddress` (drops unsaved drafts locally, otherwise deletes + reloads); `handleSetDefault` (toggles locally for unsaved drafts, otherwise calls the API + reloads). Per-row spinners come from `savingAddressKey` / `deletingAddressId`.
- **Navigation** — Cancel and the detail breadcrumb both `navigate(/dashboard/customers/{id})`; the Customers crumb / error back button go to `/dashboard/customers`.

## Dialogs & modals
- **Pin-on-map modal** — launched from the pin button inside the shared [AddressInput](../../../components/common/AddressInput.tsx) used by each `AddressRow`; lets the merchant drop a pin to set the address's latitude/longitude. Dropping a pin fills the street line with just the street (not the whole reverse-geocoded address), and the flattened address summary de-duplicates repeated parts, so a pinned address no longer shows a garbled or duplicated string — the city, state, postal code, and country land in their own structured fields. The page comment confirms the modal lives inside `AddressInput`, not in the page itself. There are no other page-owned dialogs.

## Empty, loading & error states
- **Loading** — while `isLoading`, renders `LoadingState` (centered spinner + "Loading customer…").
- **Error / not found** — if `loadError` is set or `customer` is null, renders `ErrorState` ("Customer not found" red card with the error message and a "Back to customers" button).
- **No addresses** — `AddressesCard` shows a dashed empty panel ("No addresses saved / Click 'Add address' to create one.") when the address list is empty.
- **Save errors** — profile and address mutation failures surface in the top `SaveErrorBanner`.

## File map
```
views/dashboard/customers/
  CustomerEditPage.tsx          # page shell: routes params → useCustomerEdit → layout
  editPage/
    useCustomerEdit.ts          # all state, dirty tracking, save/address handlers
    helpers.ts                  # apiAddressToDraft, newAddressDraft, resolveLabelText, fullName
    types.ts                    # AddressDraft, AddressLabel
    constants.ts                # KNOWN_LABELS, shared inputClass / labelClass
    components/
      BreadcrumbHeader.tsx      # breadcrumb + Cancel/Save
      SaveErrorBanner.tsx       # top error banner
      ProfileCard.tsx           # left column container
      IdentitySection.tsx       # avatar + name/read-only email & phone/type/status/instructions
      PasswordResetSection.tsx  # set password / send reset email
      OptionalDetailsSection.tsx# collapsible birthday/tags/notes/marketing
      AddressesCard.tsx         # addresses container + add + empty state
      AddressRow.tsx            # single address editor row
      LoadingState.tsx          # full-page spinner
      ErrorState.tsx            # not-found card
```

## Notes
- Profile fields are committed in one `PATCH`; addresses are deliberately out of that batch — each address row saves/deletes/sets-default on its own and triggers a full `fetchCustomer` reload, so the address list is always re-synced from the server after a mutation.
- The profile `PATCH` is skipped entirely when only the avatar changed, avoiding a no-op round trip that previously surfaced as confusing failures.
- `name` is sent alongside `first_name` / `last_name` (`${first} ${last}`) for backends that still key off the combined display name.
- Tags are authored as comma-separated free text; the UI chips/dedupe preview is cosmetic, the server caps at 20 tags × 40 chars.
- `internal_notes` is staff-only and distinct from `delivery_instructions` (which prints on labels) and from the timestamped activity-log notes shown on the detail page.
- No mock data — every read and write hits the live `/platform/merchant/customers` API.
