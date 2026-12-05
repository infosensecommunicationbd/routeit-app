# Account profile

> Module: `dashboard` · Source: [views/dashboard/profile/ProfileView.tsx](../../../views/dashboard/profile/ProfileView.tsx) · Route `/dashboard/profile` · Documented from current code

## Route(s)
- `/dashboard/profile` — merchant dashboard (tenant subdomain). Nested under `/dashboard` inside `<DashboardLayout>` and gated by `<ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']} loginPath="/login" />` (see [App.tsx](../../../App.tsx) lines 408–435). A logged-in customer or driver who hits `/dashboard/*` is bounced to their own portal. (The driver/customer dashboards have their own `profile` routes — the driver one redirects to `/driver/dashboard/settings?tab=profile`; this doc covers only the merchant `DashboardProfileView`.)

## Purpose
The account-settings page for a signed-in merchant user. It is the single place a merchant manages their own identity and security: avatar, name/email/phone, timezone & language, password, two-factor authentication, active sessions, notification preferences, a recent-activity feed, and account deletion.

It reads the current `AuthSession` from local storage on mount and falls back to a demo session/sessions list (`dummySession` / `dummySessions`) when no one is authenticated, so the page always renders something. Profile saves and the photo crop also broadcast the updated user via `syncStoredAuthUser` so the dashboard header avatar/name refresh immediately without a reload.

## Layout & on-screen sections
Top-to-bottom, inside a `space-y-5 p-5` container:

1. **Page header** — `Profile settings` title + `Manage your account settings and preferences` subtitle, with an `Account active` pill (emerald dot) on the right.
2. **Two-column grid (`lg:grid-cols-12`, `items-start`)**:
   - **Sticky left rail** (`lg:col-span-4 xl:col-span-3`, `lg:sticky lg:top-4`): **`ProfileCard`** (avatar with edit/remove badges, name, role pill, email, quick-info rows for phone / tenant / "Member since Jan 2026") and a **section nav** (shown on `lg+` only) that lists the settings sections (Personal info, Security, Preferences, Active sessions, Activity log, Danger zone) and highlights whichever is in view via scroll-spy; clicking smooth-scrolls to it (jump when reduced motion is preferred). Danger zone is tinted red.
   - **Main settings stack** (`lg:col-span-8 xl:col-span-9`): every section in one vertical flow, each wrapped in a `<section id>` (with `scroll-mt-20` so the heading clears the top bar on jump): **`PersonalInfoSection`** → **`SecuritySection`** → **`PreferencesSection`** → **`SessionsSection`** → **`ActivityLogSection`** → **`DangerZone`**.
3. Four modals are mounted at the end and toggled by state: `DeleteAccountModal`, `TwoFactorSetupModal`, `Disable2faModal`, `ImageCropModal` (shared).

## Components used
Local section components (all under `views/dashboard/profile/components/`):
- [ProfileCard.tsx](../../../views/dashboard/profile/components/ProfileCard.tsx) — avatar (image or initial), role label mapped from `session.actorType` (`tenant_owner`→Owner, etc.), pencil "change photo" badge that opens the file picker, red "remove" badge when a custom photo is set, and quick-info rows.
- [PreferencesSection.tsx](../../../views/dashboard/profile/components/PreferencesSection.tsx) — two `ToggleSwitch` rows (email / SMS notifications). Local UI state only.
- [PersonalInfoSection.tsx](../../../views/dashboard/profile/components/PersonalInfoSection.tsx) — name/email inputs, [CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx), the shared searchable [TimezoneSelect](../../../components/common/TimezoneSelect.tsx) (offset-sorted rows with live local times, device-timezone shortcut, legacy short-code resolution via [utils/regional](../../../utils/regional.ts)), a language `SearchSelect` (14 languages), and the Save-changes button with inline saved/error feedback.
- [SecuritySection.tsx](../../../views/dashboard/profile/components/SecuritySection.tsx) — three password fields with show/hide eye toggles, Update-password button, and the two-factor `ToggleSwitch` + active-method note.
- [SessionsSection.tsx](../../../views/dashboard/profile/components/SessionsSection.tsx) — list of sessions, per-row revoke (×) for non-current sessions, and a "Log out all other devices" action when more than one session exists.
- [ActivityLogSection.tsx](../../../views/dashboard/profile/components/ActivityLogSection.tsx) — filterable + refreshable activity feed (see Data & API).
- [DangerZone.tsx](../../../views/dashboard/profile/components/DangerZone.tsx) — delete-account entry point.

Shared components: [ToggleSwitch](../../../components/common/ToggleSwitch.tsx) (wrapped by the local `ToggleSwitch` in [constants.tsx](../../../views/dashboard/profile/constants.tsx)), [InlineLoader](../../../components/common/InlineLoader.tsx) and [EmptyState](../../../components/common/EmptyState.tsx) (both used by `ActivityLogSection`), [CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx). Shared style tokens (`inputCls`, `btnPrimary`, `sectionIcon`, etc.) and `backupCodes` live in [constants.tsx](../../../views/dashboard/profile/constants.tsx).

There is no `DataTable` or `MapContainer` on this page.

## Data & API
Context is derived per call via `detectDomain()` from [services/tenant](../../../services/tenant.ts): `context = isTenantDomain ? 'tenant' : 'platform'`, which selects the path prefix (`/auth/...` vs `/platform/auth/...`).

From [services/auth](../../../services/auth.ts) (live, token-authenticated):
- `updateProfile(token, { name, email, phone }, context)` → **PUT** `/auth/profile` (tenant) or `/platform/auth/profile` (platform). Returns `{ user }`; the page merges back the locally-managed `photo` and calls `syncStoredAuthUser`.
- `changePassword(token, current, new, confirm, context)` → **PUT** `/auth/password` or `/platform/auth/password` (body `current_password` / `password` / `password_confirmation`).
- `fetchSessions(token, context)` → **GET** `/auth/sessions` or `/platform/auth/sessions` → `SessionInfo[]`. Falls back to `dummySessions` when empty or on error.
- `revokeSession(token, id, context)` → **DELETE** `/auth/sessions/{id}` or `/platform/auth/sessions/{id}`.
- `revokeAllSessions(token, context)` → **DELETE** `/auth/sessions` or `/platform/auth/sessions`.
- `deleteAccount(token, password, context, confirmation)` → **DELETE** (with body `{ password, confirmation: 'DELETE' }`) `/auth/account` or `/platform/auth/account`. Typed-confirmation field shared via `components/common/TypedConfirmationField.tsx`.

From [services/activityLog](../../../services/activityLog.ts) (live), used by `ActivityLogSection`:
- `fetchProfileActivityLog({ type, per_page: 25 })` → **GET** `/platform/profile/activity-log?type=&per_page=25` (the `all` type is omitted from the query). Returns `{ entries, meta }` from the standard Laravel paginated envelope.

**Polling / timers:** No network polling. `PersonalInfoSection` runs a 30s `setInterval` only to re-format timezone offset labels (`now`). `ActivityLogSection` refetches on filter change or when the manual Refresh button bumps `refreshTick`.

**Mock vs live:** Session, profile, password, sessions, account-deletion and the activity log are all wired to the API. The following are local-only / mock for now:
- Notification preferences (email/SMS toggles) — UI state, not persisted.
- Timezone and language selects — local state, not sent to `updateProfile` (which only posts name/email/phone).
- Two-factor authentication — the entire `TwoFactorSetupModal` flow (QR, codes, backup codes in `constants.backupCodes`) is mock; `twoFactorEnabled`/`twoFaMethod` are local state and not persisted to a 2FA endpoint. (`services/auth.ts` does define `fetchTwoFactorStatus` / TOTP helpers, but this page does not call them.)
- (Avatar photo is live: cropped client-side, then uploaded via the own-avatar endpoint with an optimistic preview that reverts on failure.)

## State & interactions
Key state lives in `ProfileView`: `session`, `profileImage`, `cropSource`, the personal-info fields (`fullName`/`email`/`phone`/`timezone`/`language`), password fields, `twoFactorEnabled`/`twoFaMethod`, `emailNotifications`/`smsNotifications`, `sessions` + loading/error, delete-account state, and per-action feedback flags (`profileSaved`, `profileError`, `profileLoading`, `passwordUpdated`, `passwordError`, `passwordLoading`).

User actions:
- **Save changes** (`handleSaveProfile`) — validates auth, calls `updateProfile`, merges photo, broadcasts via `syncStoredAuthUser`, shows "Saved successfully" for 3s.
- **Update password** (`handleUpdatePassword`) — client-side checks (all fields present, match, ≥8 chars) then `changePassword`; clears fields and shows "Password updated" for 3s.
- **Change / remove avatar** — file picker → `handleImageChange` reads a dataURL into `cropSource` (opens the shared crop dialog) → `handleCropConfirm` converts the cropped 512×512 JPEG to a `File`, uploads it (optimistic preview, reverted on failure), and broadcasts via `syncStoredAuthUser`; `handleRemoveImage` deletes it server-side. The file input is reset after each pick so the same file re-triggers `onChange`.
- **Two-factor toggle** (`handle2faToggle`) — `true` opens `TwoFactorSetupModal`, `false` opens `Disable2faModal`.
- **Sessions** — revoke a single non-current session (optimistic filter from list) or "Log out all other devices" then reload.
- **Activity log** — type filter `<select>` and a Refresh button.

Dark mode: the page applies the merchant module's scoped dark-mode preference via `useDarkMode({ module: 'merchant', userId })` but exposes no toggle here. There are no view-mode toggles, bulk actions, edit-mode (amber) banners, or deep-link query params on this page.

## Dialogs & modals
- [ImageCropModal.tsx](../../../components/common/ImageCropModal.tsx) (shared, `components/common/`) — shown when `cropSource !== null`. Pan (drag/pointer-capture) and zoom (slider, − / + buttons, scroll wheel, or two-finger pinch) inside a 256px circular mask over a 320px viewport, with a live zoom-percentage readout, Reset button, rule-of-thirds guides while dragging, and Esc to cancel. Zoom is anchored to the crop-window center — the pan offset scales with the zoom ratio so whatever is framed in the middle stays in the middle. Apply renders the visible crop to a 512×512 JPEG dataURL and calls `onConfirm`. Pan is clamped so the image always covers the crop window. The same dialog is reused by the business-settings logo upload, the shared `AvatarUpload` widget (customer profile, add/edit customer, add/edit driver), and the driver settings profile tab.

All under `views/dashboard/profile/dialogs/`:
- [TwoFactorSetupModal.tsx](../../../views/dashboard/profile/dialogs/TwoFactorSetupModal.tsx) — 4-step wizard: (1) choose method (authenticator / SMS / email), (2) setup (mock QR + manual key, or phone/email entry), (3) enter 6-digit code (auto-advancing OTP inputs), (4) success + backup codes (`constants.backupCodes`, "Copy all"). `onComplete(method)` sets `twoFactorEnabled` true. Entirely client-side / mock.
- [Disable2faModal.tsx](../../../views/dashboard/profile/dialogs/Disable2faModal.tsx) — confirm dialog ("Keep enabled" / "Disable 2fa"); `onDisable` flips the toggle off.
- [DeleteAccountModal.tsx](../../../views/dashboard/profile/dialogs/DeleteAccountModal.tsx) — requires the account password, calls `deleteAccount`, then `clearAuthSession()` and `window.location.assign('/')`.

## Empty, loading & error states
- **Sessions** — `Loading sessions...` while fetching; `sessionsError` (red) on failure; `No active sessions found.` when the list is empty and there is no error. In practice an empty/failed live fetch falls back to `dummySessions`, so the page is rarely truly empty.
- **Activity log** — `InlineLoader` ("Loading activity…") while fetching; on error, a centered red message with a "Try again" button (bumps `refreshTick`); on no rows, `EmptyState` with "No activity yet" / "Sign-ins and account updates will show up here." Header shows a live `N event(s)` count (or "Loading…").
- **Profile / password** — inline red text under each form on validation or API failure; transient green "Saved successfully" / "Password updated" on success.
- **Avatar crop** — Apply is disabled until the image element loads; load errors clear the preview.
- **Unauthenticated** — the whole page renders against `dummySession` / `dummySessions`; mutation handlers short-circuit with a "Not authenticated. Please log in again." message.

## File map
```
views/dashboard/profile/
├── ProfileView.tsx              # page shell, state, handlers, modal mounts
├── constants.tsx                # style tokens, local ToggleSwitch, backupCodes, checkIcon
├── dummyData.ts                 # dummySession, dummySessions, (legacy) dummyActivityLog
├── components/
│   ├── ProfileCard.tsx          # avatar + role + quick info
│   ├── PreferencesSection.tsx   # email/SMS notification toggles (local)
│   ├── PersonalInfoSection.tsx  # name/email/phone/timezone/language + Save
│   ├── SecuritySection.tsx      # password change + 2FA toggle
│   ├── SessionsSection.tsx      # active sessions + revoke
│   ├── ActivityLogSection.tsx   # recent-activity feed (live API)
│   └── DangerZone.tsx           # delete-account entry point
└── dialogs/
    ├── TwoFactorSetupModal.tsx  # 4-step 2FA enrollment wizard (mock)
    ├── Disable2faModal.tsx      # confirm 2FA disable
    └── DeleteAccountModal.tsx   # password-gated account deletion (live)

components/common/
└── ImageCropModal.tsx           # shared pan/zoom crop dialog (circle/square) → 512×512 dataURL
```

## Notes
- `dummyData.ts` still exports `dummyActivityLog` / `ActivityLogItem`, but `ActivityLogSection` no longer uses them — it fetches live from `/platform/profile/activity-log`. The local mock activity list is dead code for this page.
- `updateProfile` posts only name/email/phone. **Timezone and language are not persisted** despite having selects, and **notification preferences are not persisted** — these are UI placeholders. TODO(api) gaps.
- Two-factor authentication is **entirely mock UI** here (QR pattern is random pixels; secret/backup codes are hard-coded constants). The auth service has real TOTP endpoints (`/auth/2fa/...`, `fetchTwoFactorStatus`) that this page does not yet call.
- "Member since Jan 2026" in `ProfileCard` is a hard-coded string, not derived from account data.
- The `ProgressReportView` landing page references this page as "wired to API for personal info, password, sessions" and mentions `PUT /platform/merchant/profile` — note the live code actually uses `/platform/auth/profile` (or `/auth/profile` on a tenant domain), not `/platform/merchant/profile`.
