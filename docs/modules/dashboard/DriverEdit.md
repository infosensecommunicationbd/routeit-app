# Driver edit

> Module: `dashboard` · Source: [views/dashboard/drivers/DriverEditPage.tsx](../../../views/dashboard/drivers/DriverEditPage.tsx) · Route `/dashboard/drivers/:id/edit` · Documented from current code

## Route(s)
- `/dashboard/drivers/:id/edit` — tenant merchant dashboard (rendered inside the dashboard layout in [App.tsx](../../../App.tsx) as the nested route `drivers/:id/edit`); guarded by the dashboard's auth wrapper. `:id` is parsed with `Number(id)`; a non-finite id short-circuits the load and the page falls through to the "Driver not found" panel.

## Purpose
Full-form edit surface for a single driver, used by merchant/admin staff to maintain a driver's name, dispatch status, vehicle, home location, branch, documents, password, and delivery zones. It is the editable counterpart to the read-only driver detail page (`/dashboard/drivers/:id`) — the breadcrumb links back to both the list and the detail view.

The driver's email and phone are shown read-only: they are the driver's sign-in details, so only the driver can change them, from their own account. Beyond plain field edits staff can upload or replace documents and vehicle photos on the driver's behalf, block or unblock the driver, and reset the driver-portal password. Reviewing — verifying the account, approving the vehicle, approving / rejecting / undoing individual documents and photos — is deliberately **not** on this page: it lives on the detail page's **Verification** tab, the one place every review control sits, and this page links there from the header, the vehicle photos header and the documents panel.

## Layout & on-screen sections
Top to bottom:

1. **PageHeader** (`edit/PageHeader.tsx`) — breadcrumb (`Drivers › {name} › Edit`) on the left; on the right a cluster of action buttons: a **Verified** / **Not verified** state pill that opens the detail page's Verification tab (`?tab=verification`), a **Block**/**Unblock** toggle, an inline status message, a **Cancel** button (back to detail), and the primary **Save changes** button (disabled unless the form is dirty).
2. **Save error banner** — red banner rendered above the grid when `saveError` is set.
3. **Two-column responsive grid** (`lg:grid-cols-3`):
   - **Left column (1/3):** `ProfileCard` — avatar upload, first/last name, email and phone (read-only, each with a lock icon and the hint "Only the driver can change this, from their own account."), dispatch status.
   - **Right column (2/3), stacked:**
     - `VehicleCard` — vehicle type picker, model/plate, read-only make/year/color/fuel strip, the open-ended vehicle-photo gallery (status badge per photo, always-visible remove, **Add photo** tile to upload on the driver's behalf). The gallery header states the photo minimum and the vehicle's approval state, with the review hand-off beside it: **Verify N pending photos** (green) while photos await review, **Review vehicle** (green) while the vehicle awaits approval, otherwise **Open verification** — each opens the Verification tab.
     - **Home location** card — inline `AddressInput` (pickup pin) used as the driver's fallback start position when GPS is unavailable.
     - **Branch** card — only rendered when `useActiveBranch().locations` is non-empty; a `<select>` to pick the branch the driver works out of (or "No branch (all)").
     - `DriverDocumentsPanel` — the compliance slots (view / upload / replace only) with a **Review N pending** link to the Verification tab.
     - **Dispatcher notes** card — a free-text notes textarea plus a tag editor for internal labels. The notes and tags are visible to merchant staff only; drivers and customers never see them. Tags are added as removable pills (up to 10 tags, 50 characters each).
     - `ResetPasswordCard` — set a new password directly or email a reset link.
     - `ZonesCard` — assigned delivery zones with add/remove.

## Components used
- [edit/PageHeader.tsx](../../../views/dashboard/drivers/edit/PageHeader.tsx) — breadcrumb + verification-state pill / block / cancel / save action bar (internal `SuspendButton`, `Chevron`).
- [edit/sections/ProfileCard.tsx](../../../views/dashboard/drivers/edit/sections/ProfileCard.tsx) — uses shared [AvatarUpload](../../../components/common/AvatarUpload.tsx) (raster picks open the shared `ImageCropModal` crop dialog) and [OwnedContactField](../../../components/common/OwnedContactField.tsx) for the read-only email / phone.
- [edit/sections/VehicleCard.tsx](../../../views/dashboard/drivers/edit/sections/VehicleCard.tsx) — vehicle fields + internal `MerchantPhotoTile` gallery (view / remove) and `MerchantAddPhotoTile`; status badges from the shared [ReviewStatusPill](../../../views/dashboard/drivers/components/ReviewStatusPill.tsx); vehicle icons from [drivers/components/DriverIcons](../../../views/dashboard/drivers/components/DriverIcons.tsx). Owns its own photo state and an inline fullscreen image viewer.
- [edit/sections/ResetPasswordCard.tsx](../../../views/dashboard/drivers/edit/sections/ResetPasswordCard.tsx) — uses shared [PasswordField](../../../components/common/PasswordField.tsx).
- [edit/sections/ZonesCard.tsx](../../../views/dashboard/drivers/edit/sections/ZonesCard.tsx) — zone chips + picker/free-text add.
- [edit/sections/DispatcherNotesCard.tsx](../../../views/dashboard/drivers/edit/sections/DispatcherNotesCard.tsx) — merchant-internal `dispatch_notes` textarea + `dispatch_tags` pill editor (add/remove, capped at 10 tags × 50 chars).
- [drivers/components/DriverDocumentsPanel.tsx](../../../views/dashboard/drivers/components/DriverDocumentsPanel.tsx) — upload-only documents panel built on the shared [DocumentSlotRow](../../../views/dashboard/drivers/components/DocumentSlotRow.tsx) and [documentSlots.ts](../../../views/dashboard/drivers/components/documentSlots.ts) helpers (the same row chrome the Verification tab uses); uses shared [DocumentViewer](../../../components/common/DocumentViewer.tsx).
- Shared inline: [AddressInput](../../../components/common/AddressInput.tsx) for the home-location card; [ActiveBranchProvider](../../../components/common/ActiveBranchProvider.tsx) (`useActiveBranch`) for the branch list.
- `INPUT_CLS` / `LABEL_CLS` from [edit/sections/constants.ts](../../../views/dashboard/drivers/edit/sections/constants.ts); `fullName` from [detail/formatters](../../../views/dashboard/drivers/detail/formatters.ts).

## Data & API
Services consumed: [services/drivers.ts](../../../services/drivers.ts) and [services/settings.ts](../../../services/settings.ts). All driver calls go through `authorizedRequest` and append `tenant_id` from the session. No polling — every read is a one-shot fetch on mount or after a mutation.

- `fetchDriver(id)` → **GET** `/platform/merchant/drivers/{id}` — initial load (`reload`), normalizes `documents` via `coerceDocumentStatuses`.
- `updateDriver(id, payload)` → **PATCH** `/platform/merchant/drivers/{id}` — used by the main **Save changes** (which now also persists `dispatcher_notes` and `tags`).
- `uploadDriverAvatar(id, file)` → **POST** `/platform/merchant/drivers/{id}/avatar` (multipart `avatar`).
- `deleteDriverAvatar(id)` → **DELETE** `/platform/merchant/drivers/{id}/avatar`.
- `sendDriverPasswordReset(id)` → **POST** `/platform/merchant/drivers/{id}/send-password-reset` — returns `{ email }` for the confirmation toast.
- `fetchDriverDocumentRecords(id)` → **GET** `/platform/merchant/drivers/{id}/documents` — used by both `DriverDocumentsPanel` and `VehicleCard` (the latter filters to `vehicle_photo_*` records).
- `uploadDriverDocumentAsMerchant(id, docType, file)` → **POST** `/platform/merchant/drivers/{id}/documents` (multipart `file` + `doc_type`).
- `deleteDriverDocumentAsMerchant(id, documentId)` → **DELETE** `/platform/merchant/drivers/{id}/documents/{documentId}`.
- `fetchDeliveryPricing()` → **GET** `/platform/merchant/delivery-pricing` — loads `zones[].name` to populate the `ZonesCard` picker (`availableZones`).
- URL helpers `resolveDriverAvatarUrl` / `resolveDriverDocumentUrl` prefix `/storage/...` paths with the API origin.

This is all live API — no mock data on this page.

## State & interactions
- **Per-field local state** mirrors the loaded `ApiDriver`: first/last name, email, phone, dispatch `status`, vehicle type/make/model/year/color/plate/fuel, `zones`, `locationId` (branch), `dispatcherNotes` / `tags` / `newTag` (dispatcher-notes card), and `homeAddressValue` (`AddressInputValue`). `make`/`year`/`color`/`fuel` are display-only and not sent on save (fuel is shown by name via `getFuelLabel`, e.g. `gas` → "Gasoline"). `email` / `phone` are held for display only.
- **Dirty tracking:** `isFormDirty` (memo) compares current state against the original driver (falling back to `name`-split and `default_*` fields). **Save changes** is disabled until something differs; a password entry also marks the form dirty.
- **Save validation:** first + last name required; if a new password is entered it must be ≥8 chars with a letter and a number, no whitespace, and match the confirm field. Save posts `name` as `"{first} {last}"` plus password fields only when set. `email` / `phone` are never sent and never count toward `isFormDirty`.
- **Email / phone are driver-owned:** the API's `OwnedContactGuard` refuses a merchant-side change to either, including filling a blank one; only a platform admin can correct them. The page renders them through `OwnedContactField` (read-only input, still selectable and copyable).
- **Password sets a usable credential:** when staff set a new password here, the backend marks the driver's sign-in identifier (email and/or phone) as verified at the same time. Without this, a driver whose email was never verified would still be blocked by the tenant-login verification gate and could not sign in with the password just set — so a merchant-provisioned password now works immediately.
- **Header actions** set a transient `verifyActionMsg`:
  - **Verified / Not verified** pill → navigates to the detail page's Verification tab; the verify / withdraw decision is made there.
  - **Block/Unblock** → suspends or reinstates the driver (blocking also forces them offline and off dispatch).
- **Vehicle photos** (inside `VehicleCard`): the open-ended gallery, one tile per upload, each with its status badge, a fullscreen viewer on click and an always-visible remove button (confirm dialog; removing deletes the photo for good — to ask for a re-shoot with a note, reject it on the Verification tab). The **Add photo** tile uploads on the driver's behalf via `uploadDriverDocumentAsMerchant` (multiple files, 10 MB each). No review controls here.
- **Documents panel**: view, upload and replace only, plus a `DocumentViewer` for PDF/image preview. 10 MB client-side size cap. Its header links to the Verification tab (**Review N pending** while anything awaits review).
- **Avatar / profile photo:** clicking the avatar uploads or removes the photo, which **saves immediately** — independent of the main **Save changes** button. An upload surfaces a brief "Photo saved." confirmation in the header (auto-clears after ~3s); a removal saves silently. Both round-trip through `uploadDriverAvatar`/`deleteDriverAvatar` and refresh the driver. **Save changes** continues to apply the other editable fields, with its own "Changes saved." confirmation.
- **Zones:** add from the delivery-pricing picker or free-text (Enter to add); duplicates blocked; chips removable.
- **Dispatcher notes & tags** (`DispatcherNotesCard`): a free-text `dispatcherNotes` textarea plus a `tags` pill editor. New tags add via the **Add** button or Enter; duplicates, blanks, over-length (>`MAX_TAG_LENGTH` = 50 chars) and over-limit (≥`MAX_TAGS` = 10) entries are blocked, and the input disables once the limit is hit; pills are individually removable. Both fields feed `isFormDirty` (compared against `driver.dispatcher_notes` / `driver.tags`) and persist on **Save changes** as `dispatcher_notes` (trimmed, or `null` when empty) + `tags`. Merchant-internal only — never shown to the driver or customer.
- **Branch select** only appears when the tenant has locations.
- **Navigation:** Cancel and the breadcrumb name go to `/dashboard/drivers/{id}`; "Drivers" and the not-found button go to `/dashboard/drivers`.

## Dialogs & modals
- **Inline vehicle-photo viewer** — fixed full-screen `bg-black/80` overlay inside `VehicleCard`, opened by clicking a vehicle-photo thumbnail; click-outside or the close button dismisses.
- **DocumentViewer** — shared modal launched from `DriverDocumentsPanel`'s **View** button to preview a document (PDF or image) via its resolved `file_url` and `mime_type`.
- **Native confirm** — `window.confirm` guards document removal in the docs panel.
- No bespoke React dialog component beyond these; all other actions are inline cards.

## Empty, loading & error states
- **Loading:** while `isLoading`, the whole page is replaced by a centered spinner with "Loading driver…".
- **Load error / missing driver:** if `loadError` is set or `driver` is null, a red "Driver not found" panel renders with the error message and a "Back to drivers" button.
- **Save error:** red banner above the grid (`saveError`).
- **Sub-panel loading:** `VehicleCard` shows 4 pulsing skeleton tiles while photos load; `DriverDocumentsPanel` shows a "Loading…" line when documents are still fetching and none are present yet.
- **Empty zones:** "No zones assigned yet." plus a tip to define zones in Settings when no `availableZones` exist.
- **Reset-email feedback / action messages** render as inline emerald/blue/grey notes rather than toasts.
- **Success confirmations:** a successful save shows a brief "Changes saved." note in the header, and a profile-photo upload shows a brief "Photo saved." note; both self-dismiss after a few seconds.

## File map
```
views/dashboard/drivers/
├─ DriverEditPage.tsx              # this page (state owner + orchestration)
├─ components/
│  ├─ DriverDocumentsPanel.tsx     # upload-only docs panel (review lives on the Verification tab)
│  ├─ DocumentSlotRow.tsx          # shared row chrome (also used by the Verification tab)
│  ├─ ReviewStatusPill.tsx         # shared pending / verified / rejected pill
│  ├─ documentSlots.ts             # slot list + latest-per-slot helpers
│  └─ DriverIcons.tsx              # vehicle-type icons
├─ detail/formatters.ts           # fullName()
└─ edit/
   ├─ PageHeader.tsx              # breadcrumb + verification pill/block/cancel/save bar
   └─ sections/
      ├─ ProfileCard.tsx          # avatar / name / contact / dispatch status
      ├─ VehicleCard.tsx          # vehicle fields + photo gallery (upload/remove) + review hand-off in the photos header
      ├─ ResetPasswordCard.tsx    # set password / send reset email
      ├─ ZonesCard.tsx            # assigned-zone chips + picker
      ├─ DispatcherNotesCard.tsx  # internal dispatcher notes + tag pills (MAX_TAGS / MAX_TAG_LENGTH)
      └─ constants.ts             # INPUT_CLS / LABEL_CLS shared styles
```
The home-location and branch cards are written inline in `DriverEditPage.tsx` rather than extracted into `edit/sections/`.

## Notes
- Photo and document uploads and the profile-photo upload are saved independently of the main **Save changes** button — they each persist on their own action and hit `uploadDriverDocumentAsMerchant` / `uploadDriverAvatar` directly. Every review decision (account, vehicle, per document, per photo) is made on the detail page's Verification tab.
- `make`, `year`, `color`, and `fuel_type` are surfaced read-only and are intentionally **not** included in the `updateDriver` payload; only `vehicle_type`, `vehicle_model`, and `vehicle_plate` are editable/persisted from the main save.
- `DriverDocumentsPanel` is used by this page only; the Verification tab renders its own `DocumentsStep` on the same shared `DocumentSlotRow`. The `?section=documents` notification deep link lands on the Verification tab, not here.
- No polling anywhere; the page refreshes data only on mount and after each mutation resolves.
