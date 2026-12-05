# Driver settings

> Module: `driver` · Source: [views/tenant/driver/DriverSettingsView.tsx](../../../views/tenant/driver/DriverSettingsView.tsx) · Route `/driver/dashboard/settings` (tabs via `?tab=`) · Documented from current code

## Route(s)
- `/driver/dashboard/settings` — tenant subdomain (driver dashboard); guarded by `ActorGuard allowedActors={['tenant_driver']}` with `loginPath="/driver/login"` (see [App.tsx](../../../App.tsx) lines 444–456). Active tab is read from the `?tab=` query param.
- `/driver/dashboard/profile` redirects to `/driver/dashboard/settings?tab=profile` (`<Navigate replace>` in App.tsx).
- Legacy `?tab=documents` is rewritten in-page to `?tab=vehicle` (the documents surface was merged into the Vehicle tab).

## Purpose
Self-service settings hub for the signed-in driver. A single tabbed page lets the driver edit their profile, vehicle and compliance documents, payout methods, availability/dispatch preferences, app language, appearance, notification preferences, and account security (password, 2FA, biometric, active sessions, account deletion).

The page itself is thin JSX composition: all state, effects, and save handlers live in the [`useDriverSettings`](../../../views/tenant/driver/settings/useDriverSettings.ts) hook, and each tab is rendered by a dedicated child component.

## Layout & on-screen sections
Top to bottom:

1. **Pill tab bar** ([`SettingsTabBar`](../../../views/tenant/driver/settings/components/SettingsTabBar.tsx)) — horizontally scrollable row of 8 pills, each an icon + label, active pill filled `#2548AB`. The Vehicle pill carries a colored status dot badge (emerald = verified, pulsing amber = pending, rose = rejected). Any pill whose tab holds something for the driver to fix — a rejected vehicle, a missing or rejected document, too few vehicle photos, no payout account, no home location — shows a red dot, and the sidebar's **Settings** entry shows a red dot too whenever any tab does (hover it for what needs attention). Both read one rule, `settingsTabIssues()` in `settings/attention.ts`.
2. **Feedback banner** — transient green "<section> saved successfully" banner shown for ~2.5s after a save.
3. **Active tab body** — exactly one of the eight tab components renders based on `activeTab`:
   - `profile` → [`ProfileTab`](../../../views/tenant/driver/settings/components/ProfileTab.tsx): profile photo card, personal information (first/last name, email, phone — the phone and emergency-contact fields preselect a dial code so a typed number always composes and saves) with its own Save personal information / Discard row, read-only account info (workspace, user ID, and "Member since" — the date the driver joined this workspace, the same date the merchant sees), emergency contact (own Save), home location (`AddressInput` — street + map pin plus country / state / city / postal code, all persisted and re-hydrated on reload, own Save), and an earnings export link to `/driver/dashboard/earnings`. Every editable card saves itself and shows its own errors and unsaved-changes reminder; there is no page-level Save.
   - `vehicle` → [`VehicleTab`](../../../views/tenant/driver/settings/components/VehicleTab.tsx): approval-status banner, vehicle details — whose title carries an always-visible vehicle status chip (Approved / Pending review / Rejected / Not submitted) — (type picker, plate, make, model, year, color, fuel) with an open-ended vehicle photo gallery, insurance card, Save progress / Send for approval / Discard row (once the vehicle details, the photo minimum and a profile photo are all on file, the vehicle goes to the merchant for review on its own, even from Save progress), and an identity-and-compliance documents card (National ID, driver's license, vehicle insurance, then vehicle registration — the merchant module's order) — each document slot shows its expiry date when one is on file (red once past).
   - `bank-accounts` → [`BankAccountsTab`](../../../views/tenant/driver/settings/BankAccountsTab.tsx): saved payout methods list + an add-method form.
   - `availability` → [`AvailabilityTab`](../../../views/tenant/driver/settings/components/AvailabilityTab.tsx): working hours + preferred zones, dispatch toggles, max-distance slider.
   - `language` → [`LanguageTab`](../../../views/tenant/driver/settings/components/LanguageTab.tsx): English / Khmer selector.
   - `appearance` → [`AppearanceTab`](../../../views/tenant/driver/settings/components/AppearanceTab.tsx): dark mode + low-data toggles.
   - `notifications` → [`NotificationsTab`](../../../views/tenant/driver/settings/components/NotificationsTab.tsx): alert toggles + delivery-channel toggles.
   - `security` → [`SecurityTab`](../../../views/tenant/driver/settings/components/SecurityTab.tsx): change password, 2FA + biometric, active sessions, danger zone (delete account).
4. **Modals** (always mounted, render when their `open` flag is set): delete-account confirm, 2FA setup, 2FA disable.

## Components used
- [`SettingsTabBar`](../../../views/tenant/driver/settings/components/SettingsTabBar.tsx) — pill tab strip with optional per-tab badge.
- Tab bodies: [`ProfileTab`](../../../views/tenant/driver/settings/components/ProfileTab.tsx), [`VehicleTab`](../../../views/tenant/driver/settings/components/VehicleTab.tsx), [`BankAccountsTab`](../../../views/tenant/driver/settings/BankAccountsTab.tsx), [`AvailabilityTab`](../../../views/tenant/driver/settings/components/AvailabilityTab.tsx), [`LanguageTab`](../../../views/tenant/driver/settings/components/LanguageTab.tsx), [`AppearanceTab`](../../../views/tenant/driver/settings/components/AppearanceTab.tsx), [`NotificationsTab`](../../../views/tenant/driver/settings/components/NotificationsTab.tsx), [`SecurityTab`](../../../views/tenant/driver/settings/components/SecurityTab.tsx).
- Shared primitives in [`settings/components/`](../../../views/tenant/driver/settings/components): `Toggle`, `ToggleRow`, `EditingBadge` (amber "EDITING" pill), `UnsavedReminder`, `ErrorBanner`, plus the `icons.tsx` icon set (`IconUser`, `IconCar`, `IconBank`, `IconClock`, `IconGlobe`, `IconShield`, `IconBell`, `IconCamera`).
- Shared common components: [`CountryPhoneInput`](../../../components/common/CountryPhoneInput.tsx) (phone fields), [`AddressInput`](../../../components/common/AddressInput.tsx) (home location with map pin), [`DarkModeToggle`](../../../components/common/DarkModeToggle.tsx) (Appearance), and `DriverIcons` (vehicle-type SVGs) reused from [`dashboard/drivers/components/DriverIcons`](../../../views/dashboard/drivers/components/DriverIcons.tsx).
- No `DataTable` / `MapContainer` / shared `EmptyState` / `InlineLoader` on this page — lists and empty/loading states are bespoke inline markup.

## Data & API
The hook reads the auth session via `getAuthSession()` and calls two services.

[`services/driverApp.ts`](../../../services/driverApp.ts) (driver-token requests, no explicit `?tab` polling — all loads are lazy/on-mount, no intervals):
- `GET /driver/me` — `fetchDriverProfile()`, on mount: hydrates vehicle, avatar, emergency contact, home address, biometric flag, notification prefs, availability settings.
- `PUT /driver/preferences` — `updateDriverPreferences()` for biometric, dark mode, low-data.
- `PUT /driver/vehicle` — `updateDriverVehicle()` (Save progress = `submit:false`; Send for approval = `submit:true`, sets status to pending).
- `PUT /driver/home-address` — `updateDriverHomeAddress()`.
- `PUT /driver/emergency-contact` — `updateDriverEmergencyContact()`.
- `PUT /driver/notifications` — `updateDriverNotificationPreferences()`.
- `PUT /driver/availability` — `updateDriverAvailabilitySettings()`.
- `POST /driver/avatar` (multipart) / `DELETE /driver/avatar` — `uploadDriverProfileAvatar()` / `deleteDriverProfileAvatar()` (image resized client-side before upload).
- `GET /driver/documents`, `POST /driver/documents` (multipart, 60s timeout), `DELETE /driver/documents/{id}` — `fetchDriverDocuments()` / `uploadDriverDocument()` / `deleteDriverDocument()` (Vehicle tab photos + identity docs; images compressed client-side).
- `GET /driver/bank-accounts`, `POST /driver/bank-accounts`, `PATCH /driver/bank-accounts/{id}`, `POST /driver/bank-accounts/{id}/set-default`, `DELETE /driver/bank-accounts/{id}` — bank-account CRUD.

[`services/auth.ts`](../../../services/auth.ts) (token-scoped, all called with `context: 'tenant'` → `/auth/*` paths):
- `PUT /auth/profile` — `updateProfile()` (name/email/phone).
- `PUT /auth/password` — `changePassword()`.
- `GET /auth/sessions`, `DELETE /auth/sessions` (all but current), `DELETE /auth/sessions/{id}` — session list + revoke.
- `DELETE /auth/account` (body `{ password, confirmation: 'DELETE' }`) — `deleteAccount()`.
- `GET /auth/2fa/status`, `POST /auth/2fa/setup`, `POST /auth/2fa/confirm`, `POST /auth/2fa/disable` — `fetchTwoFactorStatus()` / `setupTwoFactor()` / `confirmTwoFactor()` / `disableTwoFactor()`.

All data is live (real backend). The Language tab is the only "save" that does not hit an endpoint — it updates the in-app locale (`useTranslator().setLocale`) and shows transient feedback. The Appearance toggles persist to `/driver/preferences` and also write `localStorage` (`routeit_driver_low_data`, scoped dark-mode key).

## State & interactions
- **Tab routing**: `activeTab` initialized from `?tab=`, kept in sync both ways; `changeTab` updates state + `navigate(..., { replace: true })`. Legacy `?tab=documents` redirects to `?tab=vehicle`.
- **Amber edit-mode (unsaved changes)**: each editable form snapshots its values when its tab opens (and after hydration / a successful save). While live state differs from the snapshot, the card gets an amber ring (`DIRTY_RING_CLASS`), an `EditingBadge` appears next to the heading, an `UnsavedReminder` shows, and a Discard button restores the snapshot. A `snapshotVersion` counter is bumped on every re-snapshot so the dirty `useMemo`s recompute even when the server echoes an unchanged value. Tracked sections: personal info, emergency contact, home address, vehicle, availability, notifications, security (password fields).
- **Profile**: avatar upload/remove (hidden file input → shared `ImageCropModal` crop dialog: circular mask, pan/zoom → 512×512 JPEG; dispatches `routeit-driver-avatar-updated` and caches the URL in `localStorage`); separate Save buttons for personal info (`/auth/profile`), emergency contact (`/driver/emergency-contact`), and home address (`/driver/home-address`).
- **Vehicle**: vehicle-type icon picker, plate auto-uppercased; "Save progress" persists without changing review status — except that a never-reviewed vehicle is moved to pending automatically (server-side `submitVehicleIfReady`) once vehicle details, the photo minimum and a profile photo are all on file, whichever save completes the set (vehicle fields, a vehicle photo, the profile photo); a rejected or approved vehicle returns to review only by explicit resubmission. An **approved** vehicle can't be changed by a plain save at all: "Save progress" is hidden and the API refuses a save that changes it (422), so edits go through **Send changes for approval** and the vehicle returns to pending — the approved badge never sits on details the merchant hasn't seen. "Send for approval" validates required fields (type, plate, make, model, all 4 photos) before submitting and flips status to pending; verified vehicles show "Resubmit for approval". Photo/document slots upload independently to `/driver/documents`. Either path reaching pending pings merchant ops with a `vehicle.submitted` "Vehicle ready for review" bell notification.
- **Bank accounts**: per-row inline edit, set-default, delete; add-method form whose fields swap by type (bank / PayPal / card / digital wallet / other). Saved account numbers are masked and never echoed back.
- **Availability**: working-hours time inputs, preferred-zones text, dispatch toggles (auto-accept, voice nav, share-offline-location), and a 1–50 km max-distance range slider.
- **Security**: password change with client validation (all fields, min 8 chars, match); 2FA toggle opens setup/disable modal; biometric toggle is optimistic with revert-on-failure; session list with per-row and "sign out other devices" revoke (revoking the current session clears auth and redirects to `/driver/login`).
- **Deep links into tabs**: header user menu links to `?tab=profile`; the earnings payout flow links to `?tab=bank-accounts` ([RequestPayoutInline](../../../views/tenant/driver/earnings/components/RequestPayoutInline.tsx)).

## Dialogs & modals
- **Delete account** ([`DeleteAccountModal`](../../../views/tenant/driver/settings/components/DeleteAccountModal.tsx)) — password + typed DELETE confirmation; the server purges profile, documents, payout methods, location history and devices, then the client clears auth and redirects to `/driver/login`. Launched from the Security tab danger zone.
- **2FA setup** ([`TwoFactorSetupModal`](../../../views/tenant/driver/settings/TwoFactorSetupModal.tsx)) — 3-step wizard (scan/secret → verify 6-digit code → backup recovery codes), wired to `POST /auth/2fa/setup` + `POST /auth/2fa/confirm`. On enable it refreshes 2FA status.
- **2FA disable** ([`TwoFactorDisableModal`](../../../views/tenant/driver/settings/TwoFactorSetupModal.tsx)) — password-confirm modal wired to `POST /auth/2fa/disable`; refreshes status on close.

## Empty, loading & error states
- **On mount**: `fetchDriverProfile` failure is swallowed silently — the form stays editable and a first save creates the driver row.
- **Sessions**: "Loading..." while fetching, "No active sessions found." when empty, inline red banner on error.
- **Bank accounts**: "Loading..." while fetching, a dashed empty-state card ("No payout methods yet") when none exist, red banner on load error.
- **Vehicle documents/photos**: 4 pulsing skeleton tiles while loading photos; inline red error banner with a Retry button; transient green success message after upload/re-upload.
- **Per-form errors**: each save surfaces an `ErrorBanner` (e.g. "You are not signed in.", validation messages) inline above its Save button. Avatar upload maps opaque "Failed to fetch" errors to an actionable connection/size hint.

## File map
Page file: `views/tenant/driver/DriverSettingsView.tsx`. Supporting folder `views/tenant/driver/settings/`:

```
settings/
├── useDriverSettings.ts      # all state, effects, save handlers (the page's brain)
├── constants.ts              # VALID_TABS, input classes, DIRTY_RING_CLASS, vehicle/fuel/photo/language options
├── types.ts                  # DriverSettingsTab + Profile/Vehicle/Availability/Notifications/Security state shapes
├── helpers.ts                # splitName, formatSessionWhen
├── BankAccountsTab.tsx       # payout-methods tab (self-contained, own CRUD)
├── TwoFactorSetupModal.tsx   # TwoFactorSetupModal + TwoFactorDisableModal
├── DocumentsTab.tsx          # legacy standalone docs tab — NOT rendered by DriverSettingsView (docs merged into VehicleTab)
├── components/
│   ├── index.ts              # barrel re-export consumed by the page
│   ├── SettingsTabBar.tsx
│   ├── ProfileTab.tsx
│   ├── VehicleTab.tsx        # vehicle details + photos + identity documents
│   ├── AvailabilityTab.tsx
│   ├── AppearanceTab.tsx
│   ├── LanguageTab.tsx
│   ├── NotificationsTab.tsx
│   ├── SecurityTab.tsx
│   ├── DeleteAccountModal.tsx
│   ├── Toggle.tsx / ToggleRow.tsx
│   ├── EditingBadge.tsx / UnsavedReminder.tsx / ErrorBanner.tsx
│   └── icons.tsx
└── deliveryHistory/          # used by DriverEarningsView, NOT by this settings page
    ├── DeliveryHistoryTab.tsx, useDeliveryHistory.ts, helpers.ts, trashStore.ts
    └── components/HistoryDetailModal.tsx
```

## Notes
- The "documents" tab was merged into **Vehicle & docs**; `?tab=documents` is rewritten to `?tab=vehicle` and the standalone `DocumentsTab.tsx` is dead code from the page's perspective.
- The `deliveryHistory/` subfolder lives under `settings/` but is consumed by [`DriverEarningsView`](../../../views/tenant/driver/DriverEarningsView.tsx), not by this page.
- Tabs are gated only by the param value being in `VALID_TABS`; there is no per-tab permission check beyond the route-level `tenant_driver` actor guard.
- 2FA and password/session/account-delete operations all run in `tenant` context (`/auth/*`), shared with the merchant and customer self-service flows; the driver-specific data lives under `/driver/*`.
- All UI text is sentence case per project convention; status enum values (`pending`/`verified`/`rejected`) are mapped to display labels at render via `STATUS_LABELS` in `VehicleTab`.
