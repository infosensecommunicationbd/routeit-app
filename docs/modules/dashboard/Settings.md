# Settings

> Module: `dashboard` · Source: [views/dashboard/SettingsView.tsx](../../../views/dashboard/SettingsView.tsx) · Documented from current code

## Route(s)
- `/dashboard/settings` — tenant subdomain (merchant dashboard); guarded by `ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']}` (loginPath `/login`) and wrapped in `ActiveBranchProvider` + `DashboardLayout`. A logged-in customer/driver hitting this route is bounced to their own portal.

## Purpose
The merchant settings hub. A single tabbed page where a tenant merchant configures everything about their business account: profile/branding, pickup locations, delivery pricing, customer banners, rewards, team members & roles, third-party integrations, notification preferences, security (two-step verification), and login methods.

Almost every slice is server-backed (per-tenant rows), loaded lazily as each tab is opened. Two-step verification is wired to the real account 2FA endpoints. The only remaining front-end-only panel is the Integrations "API key / webhook URL" block.

## Layout & on-screen sections
Top to bottom:

1. **Settings navigation.** On desktop a **grouped vertical left-rail** organises the tabs into sections — **Business** (Business profile, Locations, Delivery rates), **Growth** (Customer banners, Rewards), **Brand** (Branding), **Operations** (Integrations, Notifications), **Account & security** (Users & roles, Authentication), and **Billing** (Plan & billing). On narrow screens this collapses to a horizontally scrollable pill strip. The active item is `#2548AB` filled with white text.
2. **Inline status banners** under the tab bar: a blue "Loading merchant settings…" banner while the mount fetch is in flight, a red `settingsError` banner, and a `settingsFeedback` toast that renders emerald on success and red on failure (`{ text, kind }`; auto-clears after ~2–3s).
3. **Active tab body** — only the selected tab's component renders (`activeTab === '…' && <…Tab />`). Each tab is its own card-stacked form.
4. **`CloneLocationDialog`** — mounted at the page root, shown only when a clone source is set.

Tab bodies:
- **Business profile** (`ProfileTab`): company logo upload/remove card (raster picks open the shared square-mask crop dialog; SVG uploads as-is); business info form (name, email, phone via `CountryPhoneInput`, website, address, optional `#CODE-PREFIX-` order prefix with live preview, and an optional SKU prefix that seeds the inventory form's auto-generated SKUs like `ASD-0001` — see [Inventory](Inventory.md)); regional settings (searchable timezone picker + currency/language selects); delivery preferences (auto-assign drivers toggle); profile colors (primary/accent color pickers + swatches + live preview); portal sign-up link section; Save/Cancel.
- **Plan & billing** (`BillingTab`): the merchant's Routeit plan. Top to bottom: a pending plan-request banner (with Withdraw) plus a collapsible list of previous requests; the current-plan card (name, status pill, price, trial/period end, seats, billing method, negotiated-price tag, past-due and scheduled-end notices) beside usage meters for every limit (orders this month, drivers, locations, team seats, products; a null usage renders as a dash, a null limit as "no limit", over-limit rows go red with a block/warn explanation); the plan catalog as side-by-side cards with the current plan marked and a **Subscribe** (or **Start N-day free trial**, while the business still has its one free trial) / **Request this plan** / **Ask about this plan** button per card, plus a **Compare everything** toggle that expands a grouped feature table from the catalog; and the merchant's Routeit invoices (number, period, due, total, status). Requesting a plan opens a dialog stating that nothing changes until a person at Routeit approves it; one open request at a time. Visible to members with the billing permissions; only `billing.manage` may file or withdraw.
- **Locations** (`LocationsTab`): create-location form, per-location cards with edit/delete/clone, operating-hours editor, holiday form, embeds map via `MapModalProvider` (`useMapModal`). Location phones are pinned to the merchant's dial code (`useMerchantLockedPhoneCountry` — picker locked, number editable), like the merchant's drivers and customers. While editing, the address is held structured for the whole edit (`useLocationDraftAddress`, parsed once from the stored line) so typing a comma in the address box can't shift text into the Country / State / City fields. The shared `AddressInput` box shows the full address while unfocused and the editable street line while focused.
- **Delivery rates** (`DeliveryTab`): pricing-strategy selector (`flat | distance | zones | package_size | hybrid`), per-type flat-fee editor, distance/zones/package-size/surcharge editors, and a live fee-preview panel computed client-side by `quoteDeliveryFee`. Each per-type rate and tier shown as a **default** is a platform default the merchant inherits and can override — set a value to use the merchant's own rate, leave it and the platform default applies. The same rate/tier editor now also powers a platform **Delivery pricing** admin surface where the platform sets those shared defaults (see [admin/DeliveryPricing.md](../admin/DeliveryPricing.md)).
- **Customer banners** (`BannersTab`): master on/off switch, per-banner cards with impression/click/CTR stats, reorder/pause/delete, and an add/edit dialog that opens with a live preview of the banner exactly as it appears on the customer dashboard — artwork, badge, headline, accent line, body, and button update as you type. Banners are shown to customers on the dashboard hero strip.
- **Rewards** (`RewardsTab`): the customer rewards program. A master on/off switch (saves immediately) plus, when on: the earning config — rewards earned per $1, tax/tip/delivery-fee earning exclusions, which order statuses earn rewards, and rewards/coupon expiry windows (saved together via a Save button) — and two managed lists. The **reward catalog** lets the merchant author rewards-priced offers (name, fixed-amount or percent discount, optional minimum order, cost, active toggle) that customers redeem with their rewards. **Public codes** lets the merchant create shared promo codes (code, discount, optional minimum order, usage limit, validity window, and an "advertise on the customer dashboard" toggle) that any customer applies at checkout. Both lists are add/edit/delete tables with their own dialogs. Codes are redeemable in two places: customers enter them at checkout, and merchants apply them on a customer's behalf via the Add order wizard's Review-step coupon card (an applied code discounts the order total and shows as its own line on every receipt). Turning the program on surfaces the Rewards page in the customer app; off hides it. Server-backed (per-tenant).
- **Users & roles** (`TeamManagementPanel`): members table, pending invitations, invite form, role cards + role editor.
- **Integrations** (`IntegrationsTab`): connected-services grid of progressive-disclosure connect cards (credentials revealed on expand), an AI assistants section (MCP server connect card: enable switch, server URL, API key + secret or account authentication token — shown once — and an auto-refreshing tool list), the WhatsApp/Telegram messaging-channel connections, and the map-provider selector. Phone verification is platform-managed (WhatsApp / Telegram) and no longer configured here.
- **Notifications** (`NotificationsTab`): four-channel (email/push/WhatsApp/Telegram) × eight-event matrix. WhatsApp and Telegram only deliver once a destination is connected (Authentication tab); an inline callout links there.
- **Security** (`SecurityTab`): **two-step verification**, wired to the real account 2FA endpoints. When it's off, a "Set up" button opens a Microsoft Authenticator-style enrollment wizard with a numbered stepper — (1) get an authenticator app, (2) scan the QR code (with a "Can't scan? enter the key manually" fallback), (3) enter the 6-digit code in a segmented one-time-code field, (4) save the one-time recovery codes (copy/download, shown once). When it's on, the card shows the enabled state, the date it was turned on, and how many recovery codes remain; a "Turn off" action requires the account password to confirm.
- **Authentication** (`AuthenticationTab`): phone-login allow toggle and the "Require a phone number at customer sign-up" switch (both server-backed on `PUT /platform/merchant/auth-settings`; drivers always give a number, the switch only changes the customer form), plus the WhatsApp / Telegram verification-channel cards.

## Components used
Page-local tabs (all under [views/dashboard/settings/tabs/](../../../views/dashboard/settings/tabs/)):
- [ProfileTab.tsx](../../../views/dashboard/settings/tabs/ProfileTab.tsx)
- [LocationsTab.tsx](../../../views/dashboard/settings/tabs/LocationsTab.tsx)
- [DeliveryTab.tsx](../../../views/dashboard/settings/tabs/DeliveryTab.tsx)
- [BannersTab.tsx](../../../views/dashboard/settings/tabs/BannersTab.tsx)
- [RewardsTab.tsx](../../../views/dashboard/settings/tabs/RewardsTab.tsx) — plus `tabs/rewards/`: `RewardCatalogSection.tsx`, `RewardDialog.tsx`, `PublicCodesSection.tsx`, `PublicCodeDialog.tsx`.
- [IntegrationsTab.tsx](../../../views/dashboard/settings/tabs/IntegrationsTab.tsx)
- [NotificationsTab.tsx](../../../views/dashboard/settings/tabs/NotificationsTab.tsx)
- [SecurityTab.tsx](../../../views/dashboard/settings/tabs/SecurityTab.tsx)
- [AuthenticationTab.tsx](../../../views/dashboard/settings/tabs/AuthenticationTab.tsx)

Other locals: [CloneLocationDialog.tsx](../../../views/dashboard/settings/dialogs/CloneLocationDialog.tsx), [components/Icons.tsx](../../../views/dashboard/settings/components/Icons.tsx), [components/PortalLinks.tsx](../../../views/dashboard/settings/components/PortalLinks.tsx), and the shared [components/SettingsSection.tsx](../../../views/dashboard/settings/components/SettingsSection.tsx) primitives (`SettingsSection`, `FormField`, `PrimaryButton`, `fieldInputClass`).

`SecurityTab` is **self-contained** — it loads and saves its own slice directly via `services/auth.ts` (2FA), so `SettingsView` passes it no props.

Shared/imported: [TeamManagementPanel](../../../views/dashboard/team/TeamManagementPanel.tsx) (rendered for the Users tab), [ToggleSwitch](../../../components/common/ToggleSwitch.tsx), [CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx), [AddressInput](../../../components/common/AddressInput.tsx), the `MapModalProvider` (`useMapModal`) used inside `LocationsTab`, and `MapContainer`'s `MapProviderSlug` type. `QRCode` (the `qrcode` package) generates the 2FA authenticator data URL.

No `DataTable` / `EmptyState` / `InlineLoader` shared primitives are used on this page — empty/loading states are bespoke inline markup.

## Data & API
All endpoints come from [services/settings.ts](../../../services/settings.ts) (base `VITE_ROUTEIT_API_BASE_URL`, default `http://routeit-api.test/api`), called through `fetchWithDiagnostics` + `parseApiEnvelope`. Most carry a `tenant_id` query param / body field and `X-Tenant-Domain` header derived from the auth session.

Loaded **once on page mount**:
- `GET /platform/merchant/settings` (`fetchMerchantSettings`) — profile, locations, auth_settings, map_settings. Seeds `profileDraft`/`settings`, syncs the stored tenant `code`/`order_prefix`, hydrates the map-provider cache.

Loaded **lazily per tab** via [hooks/useSettingsLoaders.ts](../../../views/dashboard/settings/hooks/useSettingsLoaders.ts) (fires when the tab activates and the slice cache is empty):
- Authentication / Integrations → `GET /platform/merchant/auth-settings` (`fetchAuthSettings`)
- Delivery → `GET /platform/merchant/delivery-fees` (`fetchDeliveryFees`) and `GET /platform/merchant/delivery-pricing` (`fetchDeliveryPricing`)
- Notifications → `GET /platform/merchant/settings/notifications` (`fetchNotificationPreferences`) + `GET /platform/merchant/settings/notification-destinations` (`fetchNotificationDestinations` — gates which channel columns render)
- Integrations → `GET /platform/merchant/settings/integrations` (`fetchSettingsIntegrations`); the MCP card self-loads `GET /platform/merchant/settings/mcp` (`fetchMcpStatus`) and the messaging-channel cards self-load `GET /platform/merchant/settings/notification-destinations`

The **Security** tab self-loads on mount instead of going through `useSettingsLoaders`:
- Security (`SecurityTab`) reads `GET /auth/2fa/status` (`fetchTwoFactorStatus`, tenant context) via `services/auth.ts`.

Mutations:
- `PUT /platform/merchant/profile` (`updateMerchantProfile`)
- `POST /platform/merchant/profile/logo` (`uploadMerchantLogo`), `DELETE /platform/merchant/profile/logo` (`deleteMerchantLogo`)
- `PUT /platform/merchant/auth-settings` (`updateAuthSettings` — toggle phone login)
- `PUT /platform/merchant/otp-settings` (`updateOtpSettings`) — legacy alias; verification credentials are platform-level (super-admin: `/platform/admin/verification-credentials`)
- `PUT /platform/merchant/map-settings` (via `setMerchantMapProvider` in [services/mapProviderStore.ts](../../../services/mapProviderStore.ts) → `updateMapSettings`)
- `PUT /platform/merchant/delivery-fees` (`updateDeliveryFees`) and `PUT /platform/merchant/delivery-pricing` (`updateDeliveryPricing`) — wired through [hooks/useDeliveryHandlers.ts](../../../views/dashboard/settings/hooks/useDeliveryHandlers.ts)
- `PUT /platform/merchant/settings/notifications` (`updateNotificationPreferences`)
- `PUT /platform/merchant/settings/integrations` (`updateSettingsIntegrations` — masked-secret-safe; values starting `***` are preserved server-side)
- Notification destinations: `PUT /platform/merchant/settings/notification-destinations` (`updateNotificationDestinations` — WhatsApp receive number), `POST .../telegram/link` (`createTelegramLink` — mints the t.me /start deep link), `DELETE .../telegram` (`unlinkTelegramDestination`)
- MCP: `PUT /platform/merchant/settings/mcp` (`updateMcpEnabled`), `POST/DELETE .../mcp/key` (`generateMcpKey`/`revokeMcpKey`), `POST/DELETE .../mcp/auth-token` (`generateMcpAuthToken`/`revokeMcpAuthToken`) — generate responses carry the secret exactly once
- Two-factor (in `services/auth.ts`, tenant context): `POST /auth/2fa/setup` (`setupTwoFactor`), `POST /auth/2fa/confirm` (`confirmTwoFactor`), `POST /auth/2fa/disable` (`disableTwoFactor`).
- Locations CRUD via [hooks/useLocationHandlers.ts](../../../views/dashboard/settings/hooks/useLocationHandlers.ts): `POST /platform/merchant/locations`, `PATCH /platform/merchant/locations/:id`, `DELETE /platform/merchant/locations/:id`.
- Banners (`BannersTab`) call [services/promotions.ts](../../../services/promotions.ts) — `fetchMerchantPromotions`, `fetchMerchantPromotionsSettings`, create/update/delete/reorder + image upload/delete + settings toggle.

The delivery **fee preview** is computed entirely client-side by `quoteDeliveryFee` (a mirror of the backend `DeliveryPricingService::quote`), not a network call — deliberately, so it can quote *unsaved draft* rules ("updates live, no save needed"). The server-authoritative `quoteDeliveryFeeRemote` (`POST /platform/merchant/delivery-pricing/quote`) is what the Add order wizard polls; once rules are saved, the preview here and the wizard's quote agree because the backend resolves the base fee through one shared path (tenant override → platform default → curated type default fee), which is also exactly what order creation bills.

**No polling** — there are no intervals against the API. The only interval is a 30s clock tick inside the shared timezone picker driving its live "current time" column.

Local/mock-only (no API): **none remaining** — every panel on this page persists server-side (the old placeholder "API key + Webhook URL" panel was removed in the Integrations redesign; real credentials now live in the MCP connect card).

## State & interactions
- `activeTab` (`SettingsTab`) is the master switch. Initialised from `location.state.tab` and kept in sync with a `?tab=` query param via an effect (so deep links like `/dashboard/settings?tab=users` and the `navigate('/dashboard/settings', { state: { tab: 'users' } })` from the support ticket sidebar both land on the right tab).
- Profile: `profileDraft` vs `settings.profile` diffed by JSON to compute `hasProfileChanges`, gating Save/Cancel. Logo upload routes PNG/JPG picks through the shared crop dialog ([ImageCropModal](../../../components/common/ImageCropModal.tsx): square mask, **contain** fit so the whole wordmark fits by default, pan/zoom anchored to the crop center, 512×512 PNG output that keeps transparency) while SVG skips the crop; the upload shows an instant base64 preview, then swaps to the returned absolute URL; the picked image is downscaled before upload so a large logo doesn't fail with a network error, and >5 MB or non-PNG/JPG/SVG is rejected client-side before the crop opens. Brand (logo/name/colors) is mirrored into `localStorage` via `persistCompanyBrand` so the sidebar updates without reload; `syncStoredTenant` keeps the order-number prefix stem in sync.
- Delivery: `pricingStrategy` is the single lens; switching it only changes which dimensions show (state preserved, inert fields pruned at save). `deliveryTypesDraft` rows carry `_originalKey` so server-side renames round-trip. Live preview inputs (`previewType/DistanceKm/Postcode/Time/WeightKg/VolumeL`) drive `previewQuote`.
- Integrations: `integrationDrafts` keyed by slug hold `{ enabled, config }`; per-card Save. Map-provider selection updates `settings.mapProvider` optimistically; only `google_maps`, `openstreetmap`, `mapbox` are selectable (others shown disabled as "Not available").
- Notifications dirty state (`notificationsDirty`) is computed by JSON diff against the loaded server value; its Save button gates on it. Security/2FA holds all its own state — none of it lives in `SettingsView`.
- Banners: optimistic reorder/toggle with rollback on failure; master switch is optimistic.
- No bulk actions and no amber edit-mode banner on this page.

## Dialogs & modals
- **`CloneLocationDialog`** ([dialogs/CloneLocationDialog.tsx](../../../views/dashboard/settings/dialogs/CloneLocationDialog.tsx)) — fixed-overlay modal shown when `cloneSource` is set. Prompts for a new location name and clones the source location's hours/settings via `handleCloneLocation`.
- **Banner add/edit dialog** — rendered inside `BannersTab` (fixed overlay) for creating/editing a promotion banner (image, badge, title/accent, body, CTA, validity window, active toggle).
- **Location map modal** — opened from `LocationsTab` through the shared `MapModalProvider` (`useMapModal`) rather than a local component.
- **Edit member modal** — lives inside `TeamManagementPanel` (Users tab), not in this folder.
- **Request plan dialog** (`RequestPlanDialog`, on the shared `ModalShell`) — confirms the plan being asked for with its price, explains that the current plan stays until approval, and takes an optional note to the reviewer.

## Empty, loading & error states
- Page mount: blue "Loading merchant settings…" banner while `isSettingsLoading`. On fetch failure the catch is swallowed and local/mock data stays in place (no global error banner).
- Per-tab loaders surface their own inline banners (e.g. "Loading integrations…", "Loading banners…", red error strips). Save errors render as red/emerald inline text or the shared `settingsFeedback` toast.
- Locations with an empty API list render an empty Locations tab (no seeded mock rows — the mount fetch reflects the API list verbatim, including empty).
- Banners empty state: dashed "No banners yet" card with guidance.
- Plan & billing: an inline loader while the billing payload loads; a red card with **Try again** on failure; a "No plan yet" card when the merchant is on no plan (noting the dashboard stays locked until one is chosen — in practice such a merchant is held on the Choose a plan page); a "No invoices yet" empty state; no banner at all when there is no open request.

## File map
```
views/dashboard/SettingsView.tsx        # page container: tabs, mount fetch, all handlers, shared state
views/dashboard/settings/
  constants.ts                          # storage keys, notification defaults, MAP_PROVIDERS, integrationFieldsBySlug, mock audit logs
  types.ts                              # SettingsTab, PricingStrategy, LocationDraft, etc.
  helpers.ts                            # apiLocationToUi, persistCompanyBrand, getScheduleBarStyle
  components/
    Icons.tsx                           # tab + inline SVG icons (incl. IconWhatsApp / IconTelegram brand marks)
    IntegrationCard.tsx                 # progressive-disclosure connect card (collapsed: icon+name+status; expand: credentials)
    McpIntegrationCard.tsx              # MCP server connect card (enable, server URL, key/token generate-rotate-revoke, tool list)
    NotificationDestinationsPanel.tsx   # WhatsApp receive-number + Telegram /start connect cards
    PortalLinks.tsx                     # customer/driver/merchant portal sign-up link card
    SettingsSection.tsx                 # shared card / FormField / PrimaryButton primitives
  dialogs/
    CloneLocationDialog.tsx             # clone-location modal
  hooks/
    useSettingsLoaders.ts               # tab-driven lazy GETs
    useDeliveryHandlers.ts              # delivery fees + pricing mutations / row editing
    useLocationHandlers.ts              # location CRUD + clone + hours
  tabs/
    ProfileTab.tsx  LocationsTab.tsx  DeliveryTab.tsx  BannersTab.tsx
    RewardsTab.tsx  IntegrationsTab.tsx  NotificationsTab.tsx  SecurityTab.tsx
    AuthenticationTab.tsx
    rewards/                            # RewardCatalogSection, RewardDialog, PublicCodesSection, PublicCodeDialog
```
Cross-folder: `views/dashboard/team/TeamManagementPanel.tsx` (Users tab), `services/settings.ts`, `services/promotions.ts`, `services/mapProviderStore.ts`, `services/team.ts`.

## Notes
- The `settings` object is seeded from `mockBusinessSettings` and then progressively overwritten by the API on mount — so profile/locations/map-provider are live, but any field the API doesn't return still reads from the mock seed.
- **Not yet server-persisted** (edited in the UI but not round-tripped through the API): the Business-profile **auto-assign drivers** toggle and the **brand color** pickers (colors are mirrored to `localStorage` only, so they reset on another device), and the Locations **holiday hours** + **assigned drivers** (session-only — dropped on the next settings re-fetch). These currently report a success state on save; treat them as TODO(api) until columns/payload fields exist.
- The old front-end-only "API key / webhook URL" block was removed in the 2026-07 Integrations redesign; real, persisted credentials now live in the MCP connect card (API key + secret / authentication token, shown once at generation). Security/2FA is server-backed.
- Notifications matrix gating: the WhatsApp / Telegram columns render only when that channel has a connected destination (Integrations → Messaging channels); until then merchants see Email + Push plus a hint pointing at the Integrations tab.
- The former Settings → Support tab (contact preferences, AI assistant, knowledge base, embeddable widget) was removed in 2026-07; merchant → Routeit platform support now lives on the public Help Center (`/help-center/support`), and the merchant Support inbox (customer/driver tickets) is unchanged.
- Map provider is local-first: `setMerchantMapProvider` writes the localStorage cache and broadcasts a change event before the `PUT` resolves, and keeps the cached value even if the server call fails (per the consistency rule — a single provider drives every map surface).
- The `?tab=` query-param + `location.state.tab` deep-link contract is relied on by external callers (e.g. the support ticket sidebar routes to the Users tab).
- `data-no-sentence-case="true"` is applied around the order-prefix input group so codes like `ALCA-URGNT-0001` stay uppercase.
