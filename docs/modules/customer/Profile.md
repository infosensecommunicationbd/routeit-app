# Customer profile

> Module: `customer` · Source: [views/tenant/customer/CustomerProfileView.tsx](../../../views/tenant/customer/CustomerProfileView.tsx) · Route `/customer/dashboard/profile` · Documented from current code

## Route(s)
- `/customer/dashboard/profile` — tenant subdomain (customer storefront dashboard) ; rendered inside [CustomerDashboardLayout](../../../views/tenant/customer/layout/CustomerDashboardLayout.tsx) under `ActorGuard allowedActors={['tenant_customer']}` (`loginPath="/customer/login"`). Linked from the sidebar as "My profile" ([CustomerLayout.tsx](../../../views/tenant/customer/CustomerLayout.tsx)).

## Purpose
The account-settings surface for a signed-in storefront customer. It lets the customer edit their own identity fields (name, email, phone, avatar), manage sign-in security (password, two-factor authentication, active sessions), choose notification channels, set delivery instructions for drivers, and delete their account.

Data spans two backend records: the `users` row (carried in the auth session and edited via `/auth/profile`) and the tenant-scoped `customers` row (totals, type, status, `delivery_instructions`, avatar). Both are reconciled here on mount.

## Layout & on-screen sections
Top to bottom, the page is a single scroll with a pill tab bar driving four mutually exclusive panels (`activeTab` state):

- **Tab bar** — four pills (`Profile`, `Security`, `Notification`, `Danger zone`), styled like the merchant payments `TabNavigation` (rounded-xl gray container, active pill is white-on-gray with a blue `#2548AB` icon).
- **Profile tab**
  - `ProfileHeaderSection` — gradient header with `AvatarUpload`, the customer name, the tenant/workspace name, and a row of pills: `Workspace: <domain>`, customer `type` (e.g. `vip`), `<total_orders> orders · $<total_spent> spent`, and `<n> preferences active`. Below the header, three `InlineEditField` tiles for Full name / Email / Phone.
  - **Account snapshot** — a read-only 4-up metric grid: Customer ID (`#<id>`), Account status pill, Registered by (underscores → spaces), Marketing opt-in (Yes/No pill).
- **Security tab**
  - `AccountActionsSection` filtered to the single `password` card ("Change password").
  - `TwoFactorSection` — 2FA status row with Enable / Re-enroll authenticator / Disable buttons and a backup-codes-remaining count. When 2FA is already on, the secondary button is "Re-enroll authenticator"; clicking it first warns (via confirm) that it creates a new secret and requires re-scanning the QR code in the authenticator app, since the existing entry stops working.
  - `SessionsSection` — lists only the current device; offers "Log out all other devices" when other sessions exist.
- **Notification tab** — `NotificationPreferencesSection` renders the channel toggles inline (Email, SMS, Push, WhatsApp) with a single "Save preferences" button.
- **Danger zone tab** — `AccountActionsSection` filtered to the single `delete` card ("Delete account").

Note: although the `instructions` card and the modal-based notifications card exist in `AccountActionsSection`, the current page only mounts the `password` and `delete` cards. The delivery-instructions modal is wired (`onOpenInstructions`) but no card currently triggers it in the rendered tabs.

## Components used
Profile-local components (all under [views/tenant/customer/profile/](../../../views/tenant/customer/profile)):
- [ProfileHeaderSection](../../../views/tenant/customer/profile/components/ProfileHeaderSection.tsx) — identity header + inline-edit tiles.
- [InlineEditField](../../../views/tenant/customer/profile/components/InlineEditField.tsx) — per-field view/edit toggle with amber edit state.
- [AccountActionsSection](../../../views/tenant/customer/profile/components/AccountActionsSection.tsx) — action cards (password / notifications / instructions / delete); accepts a `cards` subset.
- [TwoFactorSection](../../../views/tenant/customer/profile/components/TwoFactorSection.tsx) — 2FA status + controls.
- [SessionsSection](../../../views/tenant/customer/profile/components/SessionsSection.tsx) — active-session list + revoke.
- [NotificationPreferencesSection](../../../views/tenant/customer/profile/components/NotificationPreferencesSection.tsx) — inline channel toggles.
- [ActionModal](../../../views/tenant/customer/profile/components/ActionModal.tsx) — shared modal chrome for every dialog.
- [PasswordField](../../../views/tenant/customer/profile/components/PasswordField.tsx), [EyeIcon](../../../views/tenant/customer/profile/components/EyeIcon.tsx), [EyeOffIcon](../../../views/tenant/customer/profile/components/EyeOffIcon.tsx).

Shared components:
- [AvatarUpload](../../../components/common/AvatarUpload.tsx) — avatar preview + file picker; raster picks open the shared crop dialog ([ImageCropModal](../../../components/common/ImageCropModal.tsx): circular mask, pan/zoom anchored to the crop center) and emit a 512×512 JPEG.
- [CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx) — used inside `InlineEditField` for the phone field.
- [ToggleSwitch](../../../components/common/ToggleSwitch.tsx) — notification channel toggles.

## Data & API
Live API throughout (no mock data). Calls go through [services/auth.ts](../../../services/auth.ts) and [services/customers.ts](../../../services/customers.ts). All `auth` calls pass `context = 'tenant'`, which selects the tenant-scoped (non-`/platform`) path and sends the customer's Sanctum token.

On mount (three effects + a `loadSessions` callback):
- `fetchOwnCustomerRecord()` → **GET `/auth/me`** — hydrates the `customers` row (totals, status, `delivery_instructions`, `avatar_url`) and seeds the shared avatar cache.
- `fetchOwnNotificationPreferences()` → **GET `/customer/notification-preferences`**.
- `fetchTwoFactorStatus(token, 'tenant')` → **GET `/auth/2fa/status`**.
- `loadSessions()` → `fetchSessions(token, 'tenant')` → **GET `/auth/sessions`**.

User-triggered:
- Inline field save → `updateProfile` → **PUT `/auth/profile`** (`{ name | email | phone }`).
- Avatar upload → `uploadOwnCustomerAvatar` → **POST `/customer/avatar`** (multipart `avatar`); remove → `deleteOwnCustomerAvatar` → **DELETE `/customer/avatar`**.
- Delivery instructions save → `updateOwnCustomerProfile` → **PUT `/auth/profile`** (`{ delivery_instructions }`).
- Notification save → `updateOwnNotificationPreferences` → **PUT `/customer/notification-preferences`**.
- Change password → `changePassword` → **PUT `/auth/password`** (`current_password`, `password`, `password_confirmation`).
- Delete account → `deleteAccount` → **DELETE `/auth/account`** (body `{ password, confirmation: 'DELETE' }` — the dialog's button stays disabled until the user types DELETE), then `clearAuthSession()` + redirect to `/customer/login`. The server permanently removes personal data across every workspace; order history stays with the store, de-identified.
- 2FA enable wizard → `setupTwoFactor` (**POST `/auth/2fa/setup`**) on open, `confirmTwoFactor` (**POST `/auth/2fa/confirm`** with `{ code }`) on verify; disable → `disableTwoFactor` (**POST `/auth/2fa/disable`** with `{ password }`).
- Sessions → revoke one `revokeSession` (**DELETE `/auth/sessions/:id`**), revoke all others `revokeAllSessions` (**DELETE `/auth/sessions`**, then refetch).

No polling — all reads are one-shot on mount or after a mutation.

The 2FA setup QR is rendered client-side by encoding `twoFaSetup.otpauth_uri` into a `https://api.qrserver.com/v1/create-qr-code/` image URL (external QR renderer, not a Routeit endpoint).

## State & interactions
- **Tabs** — `activeTab: 'profile' | 'security' | 'notification' | 'danger'`.
- **Inline editing (amber)** — `editingField` plus `nameDraft` / `emailDraft` / `phoneDraft` drafts and an `editSnapshot` baseline. Entering edit mode snapshots the pristine value; Discard restores it; Save persists then exits. The active tile turns amber with an "EDITING" badge and shows "You have unsaved changes" when the draft differs from the snapshot. Enter saves, Escape discards.
- **Avatar** — optimistic local preview while uploading, rolled back on failure; resolved server URL written into the shared `customer-avatar` cache and broadcast so the header/map pin stay in sync.
- **Notification preferences** — toggles mutate local state optimistically; only "Save preferences" persists. `enabledPreferenceCount` drives the "n on / n preferences active" badges. Defaults from `DEFAULT_PREFERENCES` (`email`+`sms` on) if the GET fails.
- **2FA wizard** — `twoFaWizardStep` (1–4), a 6-digit `twoFaCodeDigits` grid with auto-advance/backspace focus management (`twoFaCodeRefs`), and copy-to-clipboard for the setup key and recovery codes. Pasting a full code into any box distributes its digits across all six inputs (`handleTwoFaCodePaste`).
- **Sessions** — `sessionsRevoking` (`number | 'all' | null`) gates per-row and bulk spinners; single revoke prunes local state without a refetch, revoke-all refetches.
- **Per-section status** — independent `*Message` / `*Error` / `*Loading` flags surface inline success/error banners per card.

## Dialogs & modals
A single `activeModal: ModalType` switch renders one dialog at a time (all use `ActionModal`):
- [ChangePasswordDialog](../../../views/tenant/customer/profile/dialogs/ChangePasswordDialog.tsx) — current + new + confirm password; client-side checks (all filled, ≥8 chars, match) before the PUT.
- [DeliveryInstructionsDialog](../../../views/tenant/customer/profile/dialogs/DeliveryInstructionsDialog.tsx) — 2000-char textarea with live counter (wired but not currently triggered by a rendered card — see Notes).
- [DeleteAccountDialog](../../../views/tenant/customer/profile/dialogs/DeleteAccountDialog.tsx) — red-accent confirm with password.
- [TwoFactorSetupDialog](../../../views/tenant/customer/profile/dialogs/TwoFactorSetupDialog.tsx) — 4-step wizard (intro → scan/key → 6-digit verify → backup codes).
- [DisableTwoFactorDialog](../../../views/tenant/customer/profile/dialogs/DisableTwoFactorDialog.tsx) — red-accent password re-auth to turn 2FA off.

## Empty, loading & error states
- **No session** — if `getAuthSession().user` is null, the whole page is replaced by a "Session not found" card prompting re-sign-in (no API calls fire).
- **Account snapshot** — renders `-` placeholders until `customerRecord` loads; the mount fetch failure is swallowed (very new accounts may not have a `customers` row yet).
- **Notifications** — "Loading your preferences…" while `prefsLoading`; falls back to `DEFAULT_PREFERENCES` silently on fetch failure; `prefsError` banner on save failure.
- **2FA** — fetch-status failure is silent (card defaults to "off"); setup/confirm/disable errors render inline on the card or in the wizard step.
- **Sessions** — "Loading sessions…" while fetching, "No active sessions found." when the current-device list is empty, `sessionsError` banner on failure.
- **Avatar** — "Uploading photo…" banner while in flight; `avatarError` banner on failure with preview rollback.

## File map
```
views/tenant/customer/
  CustomerProfileView.tsx          # page: tabs, all state + handlers, modal switch
  profile/
    constants.ts                   # DEFAULT_PREFERENCES, cardBaseClass, NOTIFICATION_PREFERENCE_ITEMS
    types.ts                       # EditableField, ModalType, TwoFaWizardStep, CustomerPreferences
    components/
      ProfileHeaderSection.tsx
      InlineEditField.tsx
      AccountActionsSection.tsx
      TwoFactorSection.tsx
      SessionsSection.tsx
      NotificationPreferencesSection.tsx
      ActionModal.tsx
      PasswordField.tsx
      EyeIcon.tsx
      EyeOffIcon.tsx
    dialogs/
      ChangePasswordDialog.tsx
      DeliveryInstructionsDialog.tsx
      DeleteAccountDialog.tsx
      TwoFactorSetupDialog.tsx
      DisableTwoFactorDialog.tsx
```

## Notes
- **Removed from earlier iterations**: a Quick-stats row and Quick-actions card on the Profile tab, and the modal-based notifications card, were intentionally dropped. Notification preferences now live inline on their own tab; the Account snapshot remains because it surfaces metadata not visible elsewhere.
- **Latent wiring**: `AccountActionsSection` still defines `notifications` and `instructions` cards (and the page passes `onOpenInstructions`/`onOpenNotifications`), but the rendered Security/Danger tabs only mount the `password` and `delete` cards. The Delivery instructions modal therefore has no current entry point on this page, even though the dialog and its `updateOwnCustomerProfile` save path are fully functional.
- **Two records, one page**: identity fields persist to the `users` row via `/auth/profile`; `delivery_instructions` and avatar persist to the tenant `customers` row. `fetchOwnCustomerRecord` reads both through `/auth/me`.
- **2FA reuses the platform auth routes** under the tenant context (`/auth/2fa/*`), which already accept customer Sanctum tokens; the QR image is rendered by the external `api.qrserver.com` service from the `otpauth_uri`.
- All user-facing copy is sentence case per project convention; brand name rendered as "Routeit" inside the 2FA wizard.
