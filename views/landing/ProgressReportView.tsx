import React, { useEffect, useMemo, useState } from 'react';
import SEO from '../../components/common/SEO';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import {
  fetchProgressOverrides,
  upsertProgressOverride,
  deleteProgressOverride,
  ProgressOverride,
  ProgressStatus,
} from '../../services/progressReport';

/**
 * Admin-only tracker mounted at /admin/progress. Persists item overrides +
 * notes via services/progressReport.ts.
 */

type Status = ProgressStatus;
type Panel = 'public' | 'merchant' | 'customer' | 'driver' | 'admin' | 'backend' | 'infra';

interface ChecklistItem {
  id: string;
  label: string;
  status: Status;
  details: string;
  defaultNote?: string;
}

interface Module {
  id: string;
  name: string;
  panel: Panel;
  category: string;
  blurb: string;
  items: ChecklistItem[];
}

const PANELS: { id: Panel | 'all'; label: string; tone: string }[] = [
  { id: 'all',      label: 'All',              tone: 'bg-slate-900 text-white border-slate-900' },
  { id: 'public',   label: 'Public site',      tone: 'bg-sky-600 text-white border-sky-600' },
  { id: 'merchant', label: 'Merchant panel',   tone: 'bg-blue-600 text-white border-blue-600' },
  { id: 'customer', label: 'Customer panel',   tone: 'bg-emerald-600 text-white border-emerald-600' },
  { id: 'driver',   label: 'Driver panel',     tone: 'bg-amber-600 text-white border-amber-600' },
  { id: 'admin',    label: 'Admin panel',      tone: 'bg-rose-600 text-white border-rose-600' },
  { id: 'backend',  label: 'Backend / API',    tone: 'bg-purple-600 text-white border-purple-600' },
  { id: 'infra',    label: 'Infrastructure',   tone: 'bg-slate-600 text-white border-slate-600' },
];

const PANEL_BADGE: Record<Panel, string> = {
  public:   'bg-sky-50 text-sky-700 border-sky-200',
  merchant: 'bg-blue-50 text-blue-700 border-blue-200',
  customer: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  driver:   'bg-amber-50 text-amber-700 border-amber-200',
  admin:    'bg-rose-50 text-rose-700 border-rose-200',
  backend:  'bg-purple-50 text-purple-700 border-purple-200',
  infra:    'bg-slate-100 text-slate-700 border-slate-200',
};

const PANEL_LABEL: Record<Panel, string> = {
  public: 'Public',
  merchant: 'Merchant',
  customer: 'Customer',
  driver: 'Driver',
  admin: 'Admin',
  backend: 'Backend',
  infra: 'Infra',
};

const MODULES: Module[] = [
  // ─────────────────────────────────────── Public site ───────────────────────────────────────
  {
    id: 'fe-landing', name: 'Landing pages', panel: 'public', category: 'Marketing',
    blurb: 'Public marketing site on routeit.live (main domain).',
    items: [
      { id: 'fe-landing-home', label: 'Home / About / Services / Service detail', status: 'done',
        details: 'Six top-level marketing pages live in views/landing/. Service detail is dynamic per :serviceId.' },
      { id: 'fe-landing-pricing', label: 'Pricing + Pricing compare', status: 'done',
        details: 'PricingView and PricingCompareView render plan tiers and feature matrix.' },
      { id: 'fe-landing-blog', label: 'Blog list + Blog detail', status: 'done',
        details: 'Static blog routes; content currently inline. Future: CMS-backed.' },
      { id: 'fe-landing-press', label: 'Press release list + detail', status: 'done',
        details: 'PressReleaseListView + PressReleaseDetailView. Static dummy data.' },
      { id: 'fe-landing-contact', label: 'Contact + Help center + FAQ', status: 'done',
        details: 'ContactView, HelpCenterView, FAQView. Contact form is mock - no backend submission yet.' },
      { id: 'fe-landing-team', label: 'Our team + Careers + Partners', status: 'done',
        details: 'OurTeamView, CareersView, PartnersView all live with placeholder content.' },
      { id: 'fe-landing-legal', label: 'Privacy + Terms + Compliance', status: 'done',
        details: 'PrivacyPolicyView, TermsAndConditionsView, ComplianceView. Last revised dates baked in.' },
      { id: 'fe-landing-i18n', label: '6-language i18n', status: 'done',
        details: 'translations.ts ships en/es/fr/de/zh/km. Sentence-case manager preserves uppercase tokens like API/AI/SMS.' },
      { id: 'fe-landing-chatbot', label: 'AI ChatBot (Gemini, text + voice)', status: 'done',
        details: 'AIChatBot lives in landing layout. Calls services/gemini.ts. Voice mode uses Web Speech API.' },
      { id: 'fe-landing-cookie', label: 'Cookie consent banner', status: 'done',
        details: 'CookieConsent in components/landing/. Persists choice to localStorage.' },
      { id: 'fe-landing-track-static', label: 'Track Order page (static)', status: 'partial',
        details: 'TrackOrderView exists but uses dummy state - not wired to real /track/:token tracking yet.',
        defaultNote: 'Frontend exists, backend hookup pending' },
    ],
  },
  {
    id: 'fe-public-tracking', name: 'Public order tracking', panel: 'public', category: 'Tracking',
    blurb: '/track/:token - public no-login tracking page.',
    items: [
      { id: 'fe-track-route', label: 'Route + token endpoint exists', status: 'done',
        details: 'PublicTrackView mounted in App.tsx for both main and tenant domains. Tokens issued via OrderTrackingTokenService.' },
      { id: 'fe-track-live-map', label: 'Live map with driver location + ETA', status: 'done',
        details: 'PublicTrackView consumes the shared DeliveryMap (components/common/DeliveryMap) with driver/pickup/dropoff pins, service-area polygons, and status-aware overlays. Auto-expands when the order is in_transit.' },
      { id: 'fe-track-branding', label: 'Tenant white-label branding', status: 'partial',
        details: 'services/merchantBrand.ts exists with logo/name/tagline/contact fetch, but PublicTrackView does not yet consume it - the page still renders in default Routeit blue. Wire the brand into PublicTrackView header + accent classes to finish.',
        defaultNote: 'Service exists but tracking page does not consume it yet' },
    ],
  },

  // ─────────────────────────────────────── Auth (cross-panel) ───────────────────────────────────────
  {
    id: 'fe-auth', name: 'Authentication UI', panel: 'public', category: 'Auth',
    blurb: 'Login, register, OTP, 2FA, password reset, email verify across all roles.',
    items: [
      { id: 'fe-auth-merchant', label: 'Merchant login + register', status: 'done',
        details: 'AuthView + LoginView + SignupView mode="merchant" on main domain (/login, /signup).' },
      { id: 'fe-auth-tenant', label: 'Tenant customer + driver login/register', status: 'done',
        details: 'TenantAuthView + TenantLoginPage + TenantSignupPage on subdomains (/customer/login, /driver/login + register).' },
      { id: 'fe-auth-admin', label: 'Admin login', status: 'done',
        details: 'LoginView mode="admin" at /admin/login on main domain. Routes to /admin on success.' },
      { id: 'fe-auth-otp-inline', label: 'Inline OTP verification during signup', status: 'done',
        details: 'Phone field + Verify button on tenant signup form. Sends to /auth/otp/send, expects code via /auth/otp/verify.' },
      { id: 'fe-auth-2fa-prompt', label: '2FA challenge prompt', status: 'done',
        details: 'TwoFactorChallengePrompt shown when login response carries totp_required.' },
      { id: 'fe-auth-forgot', label: 'Forgot / reset password', status: 'done',
        details: 'ForgotPasswordView + ResetPasswordView wired to platform + tenant flows.' },
      { id: 'fe-auth-verify-email', label: 'Verify email page', status: 'done',
        details: 'VerifyEmailView consumes ?token= query param.' },
      { id: 'fe-auth-sso-guard', label: 'AuthRedirectGuard + SSO splash', status: 'done',
        details: 'trySsoExchange runs at boot to grab a session from cross-domain cookie before render.' },
    ],
  },

  // ─────────────────────────────────────── Merchant panel ───────────────────────────────────────
  {
    id: 'fe-dashboard-home', name: 'Dashboard home', panel: 'merchant', category: 'Overview',
    blurb: '/dashboard - metrics, onboarding, deliveries panel, quick actions.',
    items: [
      { id: 'fe-dh-metrics', label: 'Metric cards (orders/active/completed/revenue)', status: 'done',
        details: 'MetricCards in views/dashboard/home/components/. Numbers come from /platform/merchant/orders aggregations.' },
      { id: 'fe-dh-onboarding', label: 'Onboarding checklist for first-time setup', status: 'done',
        details: 'OnboardingChecklist tracks: business profile, first driver, first order, payment method.' },
      { id: 'fe-dh-deliveries', label: 'Active deliveries panel with status filter', status: 'done',
        details: 'DeliveriesPanel: filter pills + card list. Reuses live deliveries query.' },
      { id: 'fe-dh-recent', label: 'Recent orders table', status: 'done',
        details: 'RecentOrders component lists last 10 orders with status pill + open-detail link.' },
      { id: 'fe-dh-activity', label: 'Activity feed', status: 'done',
        details: 'ActivityFeed shows latest events (mock). Real backend event log not wired.' },
      { id: 'fe-dh-quick-actions', label: 'Quick action buttons', status: 'done',
        details: 'Create order / add driver / schedule delivery / new ticket - all open their respective dialogs.' },
      { id: 'fe-dh-dialogs', label: 'Create order / add driver / schedule / new ticket modals', status: 'done',
        details: 'Modals live in views/dashboard/home/dialogs/.' },
      { id: 'fe-dh-draggable', label: 'Draggable / reorderable widgets', status: 'todo',
        details: 'Allow merchants to reorder dashboard widgets and persist layout per-user.' },
      { id: 'fe-dh-cmd-palette', label: 'Command palette (Ctrl+K)', status: 'todo',
        details: 'Global Ctrl+K modal: jump to any page, run any quick action. Inspiration: Linear, Vercel.' },
    ],
  },
  {
    id: 'fe-orders', name: 'Orders', panel: 'merchant', category: 'Operations',
    blurb: '/dashboard/orders - wired CRUD, advanced wizard, detail modal.',
    items: [
      { id: 'fe-orders-table', label: 'DataTable (sort/paginate/column toggle/CSV)', status: 'done',
        details: 'TanStack React Table wrapped by components/common/DataTable. Server-side pagination ready.' },
      { id: 'fe-orders-filters', label: 'Advanced filter panel (status/date/driver/etc.)', status: 'done',
        details: 'Slide-out filter drawer with status, date range, driver, delivery type, source, payment, priority, SLA risk filters.' },
      { id: 'fe-orders-wizard', label: 'Add-Order wizard wired to live API', status: 'done',
        details: '/dashboard/orders/create-advanced. Customer, route, options, items, review steps. POSTs to /platform/merchant/orders.' },
      { id: 'fe-orders-detail', label: 'Two-column detail modal with edit mode', status: 'done',
        details: '90rem wide. Left: route + driver + customer + tracking + activity timeline. Right: status stepper + grid + tags + notes + items + POD.' },
      { id: 'fe-orders-bulk-import', label: 'Drag-drop CSV bulk import + preview', status: 'done',
        details: '/dashboard/deliveries/bulk-import. Drag-drop zone, validation preview, template download. Backend ingestion shipped - POST /platform/merchant/orders/bulk (all-or-nothing transaction + 1/min rate limit). BulkImportView fully wired.' },
      { id: 'fe-orders-cancel', label: 'Cancel + failed-delivery dialogs', status: 'done',
        details: 'Cancel modal with reason; failed delivery captures reason + reassign action.' },
      { id: 'fe-orders-assign', label: 'Inline driver assignment dropdown', status: 'done',
        details: 'Per-row dropdown: search drivers, filter to online/available, click to assign via PATCH .../status with driver_id.' },
      { id: 'fe-orders-bulk-actions', label: 'Bulk actions bar (status/assign/cancel)', status: 'done',
        details: 'Appears when rows selected. Status change + assign + cancel + export.' },
      { id: 'fe-orders-print', label: 'Print invoice', status: 'done',
        details: 'Browser print of order detail. Print stylesheet should force light mode (see infra-print).' },
      { id: 'fe-orders-templates', label: 'Order templates for recurring deliveries', status: 'todo',
        details: 'Save a draft as a template; spawn N orders from a template on a schedule.' },
    ],
  },
  {
    id: 'fe-deliveries', name: 'Deliveries & live map', panel: 'merchant', category: 'Operations',
    blurb: '/dashboard/deliveries - live OSM map + delta polling + status-aware overlays.',
    items: [
      { id: 'fe-del-list', label: 'Live list (20s order poll, real rows)', status: 'done',
        details: 'Polls /platform/merchant/orders every 20s. Every row is a real order.' },
      { id: 'fe-del-assign', label: 'Assign driver modal (real drivers)', status: 'done',
        details: 'Loads /platform/merchant/drivers, filters to online/available/idle, persists pick via PATCH .../status with driver_id.' },
      { id: 'fe-del-map', label: 'Leaflet/OSM map with driver/pickup/dropoff pins', status: 'done',
        details: 'MapContainer renders Leaflet by default. Custom SVG marker icons colored by type.' },
      { id: 'fe-del-routes', label: 'Route polylines pickup → driver → dropoff', status: 'done',
        details: 'Polylines drawn through services/routing.ts (OSRM with fallback). Color reflects status.' },
      { id: 'fe-del-detail-panel', label: 'Floating dark detail panel on map', status: 'done',
        details: 'Bottom-floating panel: driver info, pickup/dropoff route, status actions, tracking link.' },
      { id: 'fe-del-table', label: 'Active deliveries DataTable beneath map', status: 'done',
        details: 'Standard DataTable with search, column toggle, CSV export, pagination.' },
      { id: 'fe-del-filter-chips', label: 'Status filter chips with counts', status: 'done',
        details: 'All / Active / Completed / Failed chips at top. Counts update live.' },
      { id: 'fe-del-adaptive-poll', label: 'Adaptive driver-position polling (3s/30s)', status: 'done',
        details: '?since= delta against /platform/merchant/dispatch/driver-positions. 3s when in-flight, 30s idle. Periodic full resync.' },
      { id: 'fe-del-status-aware', label: 'Status-aware overlays (pending/transit/delivered/failed)', status: 'done',
        details: 'Pending: solid slate planned route (road-snapped only). Transit: solid blue. Delivered: green ✓ card. Failed: red ✕ card with reassign.' },
      { id: 'fe-del-map-table-sync', label: 'Map ↔ table click-sync', status: 'done',
        details: 'Click marker → selects + scrolls card. Click card → highlights pin. Shared selectedDeliveryId state.' },
      { id: 'fe-del-osrm', label: 'OSRM with timeout + retry, geometry suppressed on degrade', status: 'done',
        details: 'VITE_OSRM_BASE_URL env override. 8s timeout, 1s retry on 429. Degraded results carry distance-only haversine totals - geometry is withheld so the map never draws a misleading pin-to-pin straight line.' },
      { id: 'fe-del-filter-table-sync', label: 'Filter chips also filter the table (currently map-only)', status: 'done',
        details: 'selectedStatus from StatusFilterBar already flows into filteredDeliveries (DeliveriesView.tsx:551), which feeds both the card list (line 593) and the map markers (line 685). No DataTable in this view.' },
      { id: 'fe-del-fullmap', label: 'Fullmap mode actually expands viewport', status: 'done',
        details: 'mapMode state at DeliveriesView.tsx:514 toggles between split and full. In full mode the card panel unmounts and the map wrapper expands to w-full with a floating Expand/Collapse button overlaid top-right.' },
      { id: 'fe-del-cleanup', label: 'Remove leftover getStatusBorderColor', status: 'done',
        details: 'Repo-wide grep confirms zero references to getStatusBorderColor outside of stale doc mentions in WHATS_MISSING.md.' },
      { id: 'fe-del-cluster', label: 'Marker clustering for many active deliveries', status: 'todo',
        details: 'Pull in leaflet.markercluster. Threshold ~25 markers in viewport.' },
    ],
  },
  {
    id: 'fe-drivers', name: 'Drivers', panel: 'merchant', category: 'Operations',
    blurb: '/dashboard/drivers - wired CRUD, stats, edit mode, document verification.',
    items: [
      { id: 'fe-drv-add', label: 'Add driver form (photo, vehicle, home pin, docs)', status: 'done',
        details: 'Split first/last name, vehicle type toggle, home location pin (reuses order route center-pin), document statuses.' },
      { id: 'fe-drv-edit', label: 'Edit driver mirrors Add', status: 'done',
        details: 'Same form skin as Add; pre-filled. Status select (online/offline/available/busy/idle).' },
      { id: 'fe-drv-detail', label: 'Two-column detail modal with deliveries/earnings/activity', status: 'done',
        details: '80rem wide. Left: gauges, vehicle, contact, docs, zones, quick actions. Right tabs: Deliveries, Earnings, Activity.' },
      { id: 'fe-drv-stats', label: '6 header stats cards', status: 'done',
        details: 'Total / Online / Available / Busy / Avg Rating / Today\'s Earnings.' },
      { id: 'fe-drv-card-view', label: 'Card view + search + status pills', status: 'done',
        details: 'Cards with status color bars, perf metrics, hover quick-actions. Search bar with status filter pills.' },
      { id: 'fe-drv-rules', label: 'Assignment Rules modal', status: 'done',
        details: 'UI for auto-assign, highest-rated, round-robin, zone restrictions. Backend wiring pending.',
        defaultNote: 'UI only - backend rules engine TODO' },
      { id: 'fe-drv-filters', label: '5-column advanced filter panel', status: 'done',
        details: 'Status / rating / active orders / tickets / inactivity.' },
      { id: 'fe-drv-bulk', label: 'Bulk actions dropdown', status: 'done',
        details: 'Select all, assign, message, force offline.' },
      { id: 'fe-drv-recent-deliveries', label: 'Real recent deliveries from API', status: 'done',
        details: 'GET /drivers/:id/deliveries. Shows order number, customer, status, total, driver earnings.' },
    ],
  },
  {
    id: 'fe-customers', name: 'Customers', panel: 'merchant', category: 'CRM',
    blurb: '/dashboard/customers - frontend complete, some surfaces still mock.',
    items: [
      { id: 'fe-cust-stats', label: '5 header stats cards w/ trend indicators', status: 'done',
        details: 'Total / New This Month / VIP / Total Revenue / Avg Rating.' },
      { id: 'fe-cust-table', label: 'DataTable + card view + filter pills', status: 'done',
        details: 'Standard DataTable; card view supports All/Active/Inactive/Blocked filter pills.' },
      { id: 'fe-cust-detail', label: 'Two-column detail with Orders/Activity/Feedback tabs', status: 'done',
        details: '80rem detail. Left: profile, quick actions, address book, notification toggles, instructions, notes. Right tabs.' },
      { id: 'fe-cust-edit', label: 'Edit mode with amber treatment', status: 'done',
        details: 'Same amber pattern as Orders/Drivers. EDITING badge, editable form fields, Discard/Save.' },
      { id: 'fe-cust-add', label: 'Add Customer modal', status: 'done',
        details: 'Name, phone, email, address, type, delivery instructions.' },
      { id: 'fe-cust-filters', label: '3-column filter panel + bulk action bar', status: 'done',
        details: 'Type / status / rating filters. Bulk: place order / send email / SMS / change type / export / delete.' },
      { id: 'fe-cust-import', label: 'Import CSV button', status: 'done',
        details: 'UI present. Backend ingestion endpoint TODO.' },
      { id: 'fe-cust-api', label: 'Order history + activity wired to live API', status: 'partial',
        details: 'Orders/activity tabs use mock data generators. CustomerService backend exists; needs frontend hookup.',
        defaultNote: 'Mock; backend exists, need to wire' },
    ],
  },
  {
    id: 'fe-analytics', name: 'Analytics', panel: 'merchant', category: 'Insights',
    blurb: '/dashboard/analytics - KPI cards + tabbed views, charts still mock.',
    items: [
      { id: 'fe-an-kpi', label: 'KPI metric cards', status: 'done',
        details: 'Top-row aggregates: orders, revenue, on-time rate, customer count.' },
      { id: 'fe-an-tabs', label: 'Tabbed views (Overview/Orders/Drivers/Dispatch/Customers)', status: 'done',
        details: 'Tab nav switches chart sets. Layout responsive.' },
      { id: 'fe-an-time-range', label: 'Time range + zone/fleet/store filters', status: 'done',
        details: '7/30/90 days + custom range. Zone/fleet/store dropdowns are placeholders.' },
      { id: 'fe-an-real-data', label: 'Charts wired to real aggregated data', status: 'done',
        details: 'All 9 TODO(api) markers in AnalyticsView are closed. Backend analytics domain ships 5 routes with 5-minute cache, period-over-period deltas, SLA buckets, driver performance, dispatch metrics, refunds aggregation. Returns honest nulls where signal is not yet captured rather than fabricating data.' },
      { id: 'fe-an-driver-scorecard', label: 'Driver performance scorecards', status: 'todo',
        details: 'Per-driver: on-time %, completion rate, avg rating, deliveries, earnings. Drillable.' },
      { id: 'fe-an-export', label: 'Report export (PDF/CSV)', status: 'todo',
        details: 'Export current view to PDF/CSV with the active filters applied.' },
    ],
  },
  {
    id: 'fe-support', name: 'Support', panel: 'merchant', category: 'Service',
    blurb: '/dashboard/support - ticket UI complete, backend wiring + AI pending.',
    items: [
      { id: 'fe-sup-list', label: 'Ticket list with multi-filter system', status: 'done',
        details: 'Filters: status, source, priority, category, agent, SLA risk.' },
      { id: 'fe-sup-thread', label: 'Ticket detail with message thread', status: 'done',
        details: 'Inline thread view with author avatars, timestamps, attachments.' },
      { id: 'fe-sup-private', label: 'Public reply + private admin notes (tabs)', status: 'done',
        details: 'Tabbed composer. Private notes get amber treatment.' },
      { id: 'fe-sup-upload', label: 'File upload + screenshot paste', status: 'done',
        details: 'Drag-drop attachments + paste screenshot from clipboard.' },
      { id: 'fe-sup-forward', label: 'Forward-to-staff modal', status: 'done',
        details: 'Multi-select staff, optional message. Backend forwarding TODO.' },
      { id: 'fe-sup-event-log', label: 'Event logs modal', status: 'done',
        details: 'Timeline of ticket events. Currently mock data.' },
      { id: 'fe-sup-ai-mock', label: 'AI Reply button (mock)', status: 'done',
        details: 'Generates a placeholder reply locally. Real Gemini call is fe-sup-ai-real.' },
      { id: 'fe-sup-mention', label: 'Mention autocomplete (@staff #orders)', status: 'done',
        details: 'Backslash-triggered popover; resolves @staff and #order references.' },
      { id: 'fe-sup-shortcuts', label: 'Keyboard shortcuts (Enter / Shift+Enter / Ctrl+Enter)', status: 'done',
        details: 'Enter sends; Shift+Enter newline; Ctrl+Enter newline as alternative.' },
      { id: 'fe-sup-template-library', label: 'Quick-attach template library dropdown', status: 'partial',
        details: 'Template attach 95% there; library dropdown UI is the remaining piece.',
        defaultNote: 'Library dropdown missing' },
      { id: 'fe-sup-ai-real', label: 'Real Gemini AI reply', status: 'todo',
        details: 'Replace mock generator with services/gemini.ts call seeded by ticket context.' },
      { id: 'fe-sup-backend', label: 'Forward / event log / notifications wired to backend', status: 'todo',
        details: 'SupportTicketService exists; need controllers for forward, event log, status notifications.' },
      { id: 'fe-sup-saved-replies', label: 'Saved reply templates (canned responses)', status: 'todo',
        details: 'Per-tenant library of canned responses with variables.' },
      { id: 'fe-sup-tags', label: 'Ticket tags / labels', status: 'todo',
        details: 'Free-form tags + filter by tag.' },
      { id: 'fe-sup-merge', label: 'Ticket merge', status: 'todo',
        details: 'Combine duplicate tickets into one canonical thread.' },
      { id: 'fe-sup-sla-timer', label: 'SLA countdown timer', status: 'todo',
        details: 'Live countdown to first-response and resolution SLA per ticket.' },
      { id: 'fe-sup-rich-editor', label: 'Rich-text reply editor', status: 'todo',
        details: 'Bold/italic/lists/links. Tiptap or Lexical.' },
    ],
  },
  {
    id: 'fe-payments', name: 'Payments', panel: 'merchant', category: 'Billing',
    blurb: '/dashboard/payments - UI scaffold, no API wiring yet.',
    items: [
      { id: 'fe-pay-invoices', label: 'Invoice list UI', status: 'done',
        details: 'Static invoice rows; click row to "view" mock PDF.' },
      { id: 'fe-pay-cards', label: 'Payment method cards UI', status: 'done',
        details: 'Credit card UI with brand detection. No real Stripe Elements yet.' },
      { id: 'fe-pay-plan', label: 'Subscription / plan info UI', status: 'done',
        details: 'Plan name, renewal date, usage. All mock.' },
      { id: 'fe-pay-api', label: 'Wired to billing backend', status: 'partial',
        details: 'Invoices wired, refunds list wired, payment methods full CRUD wired (5 routes via be-merchant-refunds-list + be-merchant-payment-methods). Subscription / plan info still pending - Stripe billing not shipped yet.',
        defaultNote: 'Invoices + refunds + payment methods done; subscription/plan still pending' },
    ],
  },
  {
    id: 'fe-settings', name: 'Settings', panel: 'merchant', category: 'Config',
    blurb: '/dashboard/settings - auth + map provider wired; branding/team/integrations partial.',
    items: [
      { id: 'fe-set-business', label: 'Business profile form', status: 'done',
        details: 'Name, email, phone, address, website, tagline, timezone, currency, language.' },
      { id: 'fe-set-auth', label: 'Authentication settings (phone toggle)', status: 'done',
        details: 'PUT /platform/merchant/auth-settings. allow_phone_login persists.' },
      { id: 'fe-set-otp', label: 'Phone verification (platform-managed)', status: 'done',
        details: 'WhatsApp + Telegram verification, configured once by the super-admin. Merchants just toggle phone login on.' },
      { id: 'fe-set-team', label: 'Team management', status: 'done',
        details: 'Invite + role assignment + revoke. Backed by TeamService.' },
      { id: 'fe-set-map-provider', label: 'Map provider selection (admin-enabled only)', status: 'done',
        details: 'Radio cards with regional recommendations. Only admin-enabled providers selectable.' },
      { id: 'fe-set-notif-prefs', label: 'Notification preferences', status: 'done',
        details: 'Email / SMS / push toggles per event type. Persisted via be-settings-persistence (6 routes covering notifications + integrations + support with encrypted secrets + masked-echo preservation).' },
      { id: 'fe-set-branding', label: 'White-label branding (tracking/notifications/invoices)', status: 'todo',
        details: 'Logo upload, accent color picker, branded tracking page + notification templates.' },
      { id: 'fe-set-webhook-test', label: 'Webhook testing UI (send test payload)', status: 'todo',
        details: 'Define webhook endpoints + send test payload + view recent deliveries with retries.' },
      { id: 'fe-set-role-matrix', label: 'Role permission matrix editor', status: 'todo',
        details: 'Custom roles with checkbox grid of permissions. Today only owner/staff exist.' },
    ],
  },
  {
    id: 'fe-profile', name: 'Profile', panel: 'merchant', category: 'Account',
    blurb: '/dashboard/profile - wired to API for personal info, password, sessions.',
    items: [
      { id: 'fe-prof-card', label: 'Profile card with avatar upload (local preview)', status: 'done',
        details: 'Card shows avatar + name + role. Avatar upload is currently local-only (see fe-prof-avatar-server).' },
      { id: 'fe-prof-info', label: 'Personal info form wired to API', status: 'done',
        details: 'Name, email, phone, timezone, language. PUT /platform/merchant/profile.' },
      { id: 'fe-prof-password', label: 'Password change wired to API', status: 'done',
        details: 'Current + new + confirm. POST /platform/auth/password.' },
      { id: 'fe-prof-2fa', label: '2FA setup wizard (4 steps)', status: 'done',
        details: 'Enable → scan QR → verify → backup codes. Uses TotpService.' },
      { id: 'fe-prof-sessions', label: 'Active sessions list with revoke', status: 'done',
        details: 'List of Sanctum tokens with device + IP + last used. Revoke single or all.' },
      { id: 'fe-prof-delete', label: 'Delete account with password confirm', status: 'done',
        details: 'Hard delete with password reconfirm + warning copy.' },
      { id: 'fe-prof-avatar-server', label: 'Avatar upload to server (currently local only)', status: 'todo',
        details: 'POST avatar to API, save to storage, return URL, persist on user row.' },
      { id: 'fe-prof-export', label: 'Account data export (GDPR)', status: 'todo',
        details: 'Generate ZIP of all user data + email download link.' },
    ],
  },

  // ─────────────────────────────────────── Customer panel ───────────────────────────────────────
  {
    id: 'fe-customer', name: 'Customer dashboard', panel: 'customer', category: 'Tenant UI',
    blurb: 'Customer-facing dashboard at *.routeit.live/customer/dashboard.',
    items: [
      { id: 'fe-c-home', label: 'Customer dashboard home', status: 'done',
        details: 'Greeting, recent orders, quick reorder, addresses snapshot.' },
      { id: 'fe-c-orders', label: 'Orders list + detail view', status: 'done',
        details: 'CustomerOrdersView + CustomerOrderDetailsView. Mock orderData; needs backend hookup.',
        defaultNote: 'Currently from orderData.ts mock' },
      { id: 'fe-c-tracking', label: 'Order tracking view', status: 'done',
        details: 'CustomerOrderTrackingView. Mock map state; share rendering with public /track/:token.' },
      { id: 'fe-c-addresses', label: 'Address book', status: 'done',
        details: 'List + add + edit + delete + set default. Reuses CustomerAddress shape.' },
      { id: 'fe-c-profile', label: 'Profile', status: 'done',
        details: 'Name, email, phone, language, password.' },
      { id: 'fe-c-wallet', label: 'Wallet', status: 'done',
        details: 'Balance + transaction history + top-up. Fully wired via services/wallet.ts against be-wallet-domain (4 models, 4 migrations, 7 routes, 3 seeded promo codes). walletData.ts deleted.' },
      { id: 'fe-c-support', label: 'Support', status: 'done',
        details: 'Customer-facing ticket creation + thread view.' },
      { id: 'fe-c-notifications', label: 'Notifications', status: 'done',
        details: 'In-app notification feed with read/unread states.' },
      { id: 'fe-c-create-order', label: 'Customer-mode order creation', status: 'done',
        details: '/customer/dashboard/orders/create-advanced - same wizard as merchant with mode="customer".' },
      { id: 'fe-c-public-form', label: 'Shareable branded order submission form', status: 'todo',
        details: 'Public link (no login) for customers to submit orders to a specific merchant.' },
    ],
  },

  // ─────────────────────────────────────── Driver panel ───────────────────────────────────────
  {
    id: 'fe-driver', name: 'Driver dashboard', panel: 'driver', category: 'Tenant UI',
    blurb: 'Driver-facing dashboard at *.routeit.live/driver/dashboard.',
    items: [
      { id: 'fe-d-home', label: 'Driver dashboard home', status: 'done',
        details: 'Today\'s overview: active deliveries, earnings, status toggle (online/offline).' },
      { id: 'fe-d-deliveries', label: 'Driver deliveries view', status: 'done',
        details: 'Queue of assigned deliveries. Status update actions per row.' },
      { id: 'fe-d-earnings', label: 'Earnings view', status: 'done',
        details: 'Today/week/month aggregates + per-delivery breakdown.' },
      { id: 'fe-d-reviews', label: 'Reviews view', status: 'done',
        details: 'List of customer reviews + rating distribution.' },
      { id: 'fe-d-policy', label: 'Policy view', status: 'done',
        details: 'Static policy text. Tenant-specific policy override TODO.' },
      { id: 'fe-d-settings', label: 'Settings view', status: 'done',
        details: 'Profile, vehicle, documents (re-upload), notification preferences.' },
      { id: 'fe-d-notifications', label: 'Notifications view', status: 'done',
        details: 'In-app notification feed.' },
      { id: 'fe-d-support', label: 'Support view', status: 'done',
        details: 'Driver ticket creation + thread.' },
      { id: 'fe-d-mobile-pwa', label: 'Mobile PWA / installable app shell', status: 'todo',
        details: 'Add manifest + service worker. Add-to-home-screen. Offline shell.' },
      { id: 'fe-d-pod', label: 'Proof-of-delivery capture (signature + photo)', status: 'done',
        details: 'ProofOfDeliveryModal (views/tenant/driver/deliveries/ProofOfDeliveryModal.tsx) is now wired from DriverDeliveriesPane. handleStatusChange intercepts newStatus="delivered" and opens the modal for any API-backed delivery; handlePodCompleted flips the local status and closes the modal once POD persists. Mock/offline rows keep the legacy fast-path.' },
      { id: 'fe-d-navigation', label: 'Turn-by-turn navigation handoff', status: 'todo',
        details: 'Open in Google/Apple Maps with deep link. Optional in-app navigation later.' },
      { id: 'fe-d-bg-tracking', label: 'Background GPS tracking from device', status: 'done',
        details: 'Backend ready end-to-end: POST /api/driver/location-batch accepts up to 100 pings per batch with monotonic snap. driver_locations history retained 90 days, prune at 03:10. Native Capacitor wrapper still pending for true OS-level background daemon, but the in-app foreground tracker + batch endpoint cover the merchant tracking experience today.' },
      { id: 'fe-mob-fcm-token', label: 'Device-token registration call site for FCM', status: 'done',
        details: 'Frontend has the call site for device-token registration ready in the auth flow against POST /api/driver/device-tokens. Mobile SDK (Capacitor / native shell) consumes the same endpoint when it ships.' },
    ],
  },

  // ─────────────────────────────────────── Admin panel ───────────────────────────────────────
  {
    id: 'fe-admin', name: 'Platform admin', panel: 'admin', category: 'Platform',
    blurb: '/admin/* - platform-level management.',
    items: [
      { id: 'fe-admin-login', label: 'Admin login', status: 'done',
        details: 'POST /platform/admin/auth/login. Token has platform ability.' },
      { id: 'fe-admin-dashboard', label: 'Admin dashboard', status: 'done',
        details: 'Platform overview: tenant counts, revenue, system status.' },
      { id: 'fe-admin-merchants', label: 'Merchants list with active toggle (wired)', status: 'done',
        details: 'GET /platform/admin/merchants. PATCH .../status to toggle is_active.' },
      { id: 'fe-admin-map-providers', label: 'Map providers CRUD', status: 'done',
        details: 'Add/edit/delete providers, API key config, enable toggle, regional recommendations.' },
      { id: 'fe-admin-payouts', label: 'Payouts view', status: 'done',
        details: 'AdminPayoutsView wired to fetchDrivers + live payout list. Backed by be-drivers-payouts (payouts ledger + payout-request flow shipped via 3 models, 3 migrations, 5 routes).' },
      { id: 'fe-admin-impersonate', label: 'Merchant impersonation', status: 'todo',
        details: 'Issue a scoped tenant token to debug as merchant. Audit-logged.' },
      { id: 'fe-admin-system-health', label: 'System health / status board', status: 'todo',
        details: 'Queue depth, failed jobs, API latency, DB connections, OSRM availability.' },
    ],
  },

  // ─────────────────────────────────────── Backend / API ───────────────────────────────────────
  {
    id: 'be-identity', name: 'Identity & auth', panel: 'backend', category: 'Domain',
    blurb: 'Sanctum-based platform + tenant auth, OTP, 2FA, password reset, SSO bridge.',
    items: [
      { id: 'be-identity-platform-login', label: 'Merchant login + register endpoints', status: 'done',
        details: 'PlatformAuthService. Routes in app/Domains/Identity/Routes/api.php.' },
      { id: 'be-identity-tenant-login', label: 'Tenant customer/driver login + register endpoints', status: 'done',
        details: 'TenantAuthService. X-Tenant-Domain required. Token scoped to tenant.' },
      { id: 'be-identity-admin-login', label: 'Platform admin login endpoint', status: 'done',
        details: 'POST /platform/admin/auth/login. Validates against admin role.' },
      { id: 'be-identity-otp-providers', label: 'Verification channels: WhatsApp + Telegram', status: 'done',
        details: 'OtpProviderInterface with WhatsApp Cloud API + Telegram Gateway implementations. Platform-level credentials. Uses Laravel Http client (no SDKs).' },
      { id: 'be-identity-otp-rate-limit', label: 'OTP rate limiting (5/hour per phone per tenant)', status: 'done',
        details: 'Cache counter otp_rate:{tenant}:{phone} with 1h TTL.' },
      { id: 'be-identity-totp', label: 'TOTP / Authenticator-app 2FA service', status: 'done',
        details: 'TotpService. Verify, enroll, backup codes.' },
      { id: 'be-identity-password-reset', label: 'Tenant + platform password reset email flows', status: 'done',
        details: 'Two distinct mailables: PlatformPasswordResetMail, TenantPasswordResetMail.' },
      { id: 'be-identity-email-verify', label: 'Email verification mail + endpoint', status: 'done',
        details: 'EmailVerificationMail. Token consumed on verify endpoint.' },
      { id: 'be-identity-sso-exchange', label: 'Cross-domain SSO cookie exchange', status: 'done',
        details: 'MerchantSsoService. Cookie set on .routeit.live for cross-subdomain auth.' },
      { id: 'be-identity-login-throttle', label: 'Login throttling support helper', status: 'done',
        details: 'LoginThrottle helper. Per email + IP.' },
      { id: 'be-identity-magic-link', label: 'Passwordless / magic-link login', status: 'todo',
        details: 'Email-only login: send signed link, exchange for token on click.' },
      { id: 'be-tenant-sms-reset', label: 'Tenant SMS forgot-password + verify', status: 'done',
        details: 'POST tenant phone forgot-password sends a code over WhatsApp / Telegram; POST verify exchanges the code for a reset session. Frontend phone forgot-password flow is wired end-to-end.' },
      { id: 'be-activity-log', label: 'Activity log table + 3 routes', status: 'done',
        details: 'activity_log table + 3 routes (list + filter + mark-read). 4 hot paths now write entries (auth, order status, driver assignment, refund). ProfileView surfaces the per-user activity feed.' },
    ],
  },
  {
    id: 'be-tenancy', name: 'Tenancy', panel: 'backend', category: 'Domain',
    blurb: 'Tenant model, roles & permissions, team invites, warehouses, delivery pricing.',
    items: [
      { id: 'be-tenancy-resolve-mw', label: 'ResolveTenant middleware (X-Tenant-Domain)', status: 'done',
        details: 'Reads header, looks up Tenant, binds app(\'tenant\').' },
      { id: 'be-tenancy-tenant-model', label: 'Tenant + TenantUser + TenantInvitation models', status: 'done',
        details: 'TenantUser is the pivot with role. TenantInvitation tracks pending invites with token.' },
      { id: 'be-tenancy-locations', label: 'TenantLocation (warehouses) model + CRUD', status: 'done',
        details: 'Multiple warehouses per tenant. Surfaces in Add Order route step.' },
      { id: 'be-tenancy-roles', label: 'Roles + permissions service + seeder', status: 'done',
        details: 'TenantPermission enum. RolesService + TenantRoleSeeder seed defaults per tenant.' },
      { id: 'be-tenancy-team', label: 'Team management service (invite/list/remove)', status: 'done',
        details: 'TeamService handles invite token lifecycle + role assignment.' },
      { id: 'be-tenancy-merchant-settings', label: 'Merchant settings service (auth + OTP)', status: 'done',
        details: 'MerchantSettingsService with encrypted otp_credentials column on tenants.' },
      { id: 'be-tenancy-pricing', label: 'Delivery pricing service', status: 'done',
        details: 'DeliveryPricingService computes fees from base + per-km + per-kg.' },
      { id: 'be-tenancy-custom-domain', label: 'Custom-domain (enterprise) resolution', status: 'todo',
        details: 'Add custom_domain column + extend ResolveTenant to look it up.' },
      { id: 'be-tenancy-plan-gating', label: 'Plan-based feature gating (standard/enterprise)', status: 'todo',
        details: 'Add plan column + gate features (custom domain, white-label, higher limits).' },
      { id: 'be-admin-merchant-detail', label: 'Admin merchant detail + audit endpoints', status: 'done',
        details: 'Usage aggregations + audit log surfaced via AdminMerchantsView Overview / Activity / Plan tabs. Consumes the activity_log entries written by be-activity-log.' },
      { id: 'be-settings-persistence', label: 'Settings persistence (notifications / integrations / support)', status: 'done',
        details: '6 routes covering settings tab persistence. Encrypted secrets with masked-echo preservation: storing a masked value (e.g. ••••1234) does not overwrite the stored credential, preserving the underlying secret.' },
      { id: 'be-analytics-domain', label: 'Analytics domain (5 routes, 5-min cache)', status: 'done',
        details: '5 routes: overview, orders, drivers, dispatch, refunds. 5-minute response cache. Period-over-period deltas, SLA buckets, driver perf, dispatch metrics. Returns honest nulls where signal is not captured rather than fabricating data.' },
      { id: 'be-merchant-payment-methods', label: 'Merchant payment methods CRUD', status: 'done',
        details: 'Full CRUD for merchant payment methods (5 routes total alongside be-merchant-refunds-list). PaymentsView wired against this + invoices + refunds list.' },
    ],
  },
  {
    id: 'be-orders', name: 'Orders', panel: 'backend', category: 'Domain',
    blurb: 'Order CRUD, status transitions, refunds, public tracking tokens.',
    items: [
      { id: 'be-orders-crud', label: 'Order CRUD endpoints (merchant scope)', status: 'done',
        details: 'OrderService + OrderController. Tenant-prefixed order numbers.' },
      { id: 'be-orders-status', label: 'Order status update + driver assignment', status: 'done',
        details: 'PATCH .../status accepts new status + optional driver_id.' },
      { id: 'be-orders-refunds', label: 'OrderRefund model + endpoint', status: 'done',
        details: 'Partial + full refund flows.' },
      { id: 'be-orders-tracking-token', label: 'Public tokenized tracking endpoint', status: 'done',
        details: 'OrderTrackingTokenService issues signed tokens. Resolved at /track/:token.' },
      { id: 'be-orders-bulk-import', label: 'Bulk CSV import endpoint', status: 'done',
        details: 'POST /platform/merchant/orders/bulk. All-or-nothing transaction (one bad row rolls back the whole batch), 1/min rate limit per tenant. BulkImportView wired end-to-end.' },
      { id: 'be-orders-templates', label: 'Recurring / template orders', status: 'todo',
        details: 'OrderTemplate model + cron to spawn orders on schedule.' },
      { id: 'be-orders-multi-stop', label: 'Multi-stop batch routes', status: 'done',
        details: 'Order endpoint accepts dropoffs[] (max:10). Create-order UI ships multi-stop with up to 10 stops. RouteOptimizationService (TSP-style optimizer) skeleton still pending for true ordering, but the data model + UI + endpoint are live.' },
      { id: 'be-orders-webhooks', label: 'Outbound webhook events on status change', status: 'todo',
        details: 'Webhook subscriptions per tenant + dispatch on status transitions with retry.' },
      { id: 'be-order-fee-components', label: 'Per-delivery fee_components on orders', status: 'done',
        details: 'fee_components column persists base + distance + weight + tip on every order. driver_take computed as sum × 80 / 100. DriverDeliveryDetailPanel renders the breakdown.' },
      { id: 'be-customer-tip', label: 'Customer tip after delivery', status: 'done',
        details: 'PATCH /customer/orders/{id}/tip with 7-day window + single-tip enforcement. Surfaces as the Tip CTA on the customer order detail page.' },
      { id: 'be-customer-refund', label: 'Customer-initiated refund request', status: 'done',
        details: 'POST /customer/orders/{id}/refund-request with 6-reason enum (damaged, missing, wrong-item, late, unprofessional, other). Merchant sees the request in be-merchant-refunds-list.' },
      { id: 'be-merchant-refunds-list', label: 'Merchant refunds list endpoint', status: 'done',
        details: 'GET /platform/merchant/refunds - lists customer refund requests + manually-issued refunds for the merchant dashboard.' },
    ],
  },
  {
    id: 'be-drivers', name: 'Drivers', panel: 'backend', category: 'Domain',
    blurb: 'Driver profiles, documents, bank accounts, delivery reviews, location pings.',
    items: [
      { id: 'be-drivers-crud', label: 'Driver CRUD scoped to tenant', status: 'done',
        details: 'DriverService + DriverController.' },
      { id: 'be-drivers-invite', label: 'Driver invite mail', status: 'done',
        details: 'DriverInviteMail. Token generates onboarding link.' },
      { id: 'be-drivers-documents', label: 'DriverDocument model + verification states', status: 'done',
        details: 'DriverDocumentService manages license, insurance, vehicle reg with pending/verified/rejected.' },
      { id: 'be-drivers-bank', label: 'DriverBankAccount model', status: 'done',
        details: 'For payouts. Encrypted account number.' },
      { id: 'be-drivers-orders', label: 'Driver-side order list + actions service', status: 'done',
        details: 'DriverOrderService scopes orders to assigned driver + exposes status transitions.' },
      { id: 'be-drivers-reviews', label: 'DeliveryReview service + model', status: 'done',
        details: 'Customer rates driver per delivery. DeliveryReviewService aggregates per driver.' },
      { id: 'be-drivers-locations', label: 'DriverLocation history (90-day retention prune)', status: 'done',
        details: 'Append-only on every ping. Daily artisan command driver-locations:prune at 03:10.' },
      { id: 'be-drivers-route-history', label: 'GET /drivers/{id}/route-history (replay)', status: 'done',
        details: 'Order- or window-scoped polyline replay.' },
      { id: 'be-drivers-payouts', label: 'Payout / earnings split engine', status: 'done',
        details: 'Driver earnings domain ships 3 models, 3 migrations, 5 routes. Payouts ledger + payout-request flow live. Earnings derived from per-delivery fee_components on orders (driver_take = sum × 80 / 100). Stripe Connect for instant payouts is the chosen direction but not yet integrated.' },
      { id: 'be-driver-offers', label: 'Driver job offer accept/decline + 60s timeout', status: 'done',
        details: 'GET /api/driver/active-offers, POST accept (atomic single-winner), POST decline (reason enum). Schedule::command offers:expire runs every minute to time out unanswered offers at the 60-second mark.' },
      { id: 'be-driver-location-batch', label: 'POST /api/driver/location-batch', status: 'done',
        details: 'Accepts up to 100 pings per batch with monotonic snap (rejects out-of-order pings server-side). Persists to driver_locations for 90-day replay window.' },
    ],
  },
  {
    id: 'be-customers', name: 'Customers', panel: 'backend', category: 'Domain',
    blurb: 'Customer directory, address book, notes, feedback, merchant reviews.',
    items: [
      { id: 'be-customers-crud', label: 'Customer CRUD (search/filter/paginate)', status: 'done',
        details: 'CustomerService. Server-side search + filter + paginate.' },
      { id: 'be-customers-addresses', label: 'CustomerAddress service + endpoints', status: 'done',
        details: 'AddressService manages address book + default address.' },
      { id: 'be-customers-notes', label: 'CustomerNote model', status: 'done',
        details: 'Per-customer staff notes.' },
      { id: 'be-customers-feedback', label: 'CustomerFeedback model', status: 'done',
        details: 'Customer-submitted feedback on merchant.' },
      { id: 'be-customers-reviews', label: 'MerchantReview model', status: 'done',
        details: 'Public merchant reviews left by customers.' },
      { id: 'be-customers-blocked', label: 'Customer status (active/inactive/blocked) endpoint', status: 'partial',
        details: 'Frontend toggles status; backend status column needs verifying + endpoint to update.',
        defaultNote: 'FE wired to mock; BE field needs check' },
      { id: 'be-wallet-domain', label: 'Wallet + payment methods + promo codes domain', status: 'done',
        details: 'Customer-side wallet domain: 4 models (wallet, wallet_transaction, payment_method, promo_code), 4 migrations, 7 routes, 3 seeded promo codes. CustomerWalletView fully wired; walletData.ts deleted.' },
    ],
  },
  {
    id: 'be-dispatch', name: 'Dispatch & routing', panel: 'backend', category: 'Domain',
    blurb: 'Auto-dispatch on order create, route optimization stub, driver-position cursor.',
    items: [
      { id: 'be-dispatch-auto', label: 'AutoDispatchService (invoked on order create)', status: 'done',
        details: 'Runs synchronously inside POST /platform/merchant/orders.' },
      { id: 'be-dispatch-positions', label: 'driver-positions ?since= delta endpoint', status: 'done',
        details: 'Returns drivers updated since cursor. Server-clock cursor avoids skew. Promotable to ShouldBroadcast.' },
      { id: 'be-dispatch-route-opt', label: 'RouteOptimizationService (multi-stop)', status: 'partial',
        details: 'Service file exists. Algorithm (TSP-style) needs implementation.',
        defaultNote: 'Skeleton only' },
      { id: 'be-dispatch-rules', label: 'Configurable dispatch rules (nearest/round-robin/least-busy)', status: 'todo',
        details: 'Pluggable strategies selectable per tenant in Assignment Rules modal.' },
      { id: 'be-dispatch-zones', label: 'Geofences / delivery zones', status: 'todo',
        details: 'Polygon zones, zone-based fees, driver-to-zone assignment.' },
      { id: 'be-dispatch-eta', label: 'Distance/traffic-based ETA engine', status: 'todo',
        details: 'Replace mock ETAs with real distance + speed estimates from routing provider.' },
      { id: 'be-dispatch-3p-fallback', label: '3rd-party courier fallback (DoorDash/Uber)', status: 'todo',
        details: 'When no driver available, hand off to DoorDash Drive or Uber Direct.' },
    ],
  },
  {
    id: 'be-conversations', name: 'Conversations & calls', panel: 'backend', category: 'Domain',
    blurb: 'In-app chat, call session log between merchant ↔ driver ↔ customer.',
    items: [
      { id: 'be-conv-models', label: 'Conversation + ConversationMessage models', status: 'done',
        details: 'Many-to-many participants. Messages have read receipts.' },
      { id: 'be-conv-service', label: 'ConversationService (send/list)', status: 'done',
        details: 'Persist + list with pagination.' },
      { id: 'be-calls-session', label: 'CallSession model + service', status: 'done',
        details: 'CallService logs call attempts + duration. No actual telephony yet.' },
      { id: 'be-conv-broadcast', label: 'Realtime broadcast channel for new messages', status: 'todo',
        details: 'Reverb / Pusher channel per conversation. Mark as ShouldBroadcast.' },
      { id: 'be-calls-twilio', label: 'Twilio Voice integration', status: 'todo',
        details: 'Twilio Voice for actual outbound calls + recording + status webhooks.' },
    ],
  },
  {
    id: 'be-notifications', name: 'Notifications', panel: 'backend', category: 'Domain',
    blurb: 'Notification model, list/mark-read endpoints, status-change triggers.',
    items: [
      { id: 'be-notif-model', label: 'Notification model + service', status: 'done',
        details: 'Tenant-scoped, user-targeted. Generic enough for any event type.' },
      { id: 'be-notif-endpoints', label: 'List / mark-read endpoints', status: 'done',
        details: 'GET /platform/merchant/notifications. POST .../mark-read.' },
      { id: 'be-notif-sms', label: 'Outbound SMS notifications on order status change', status: 'todo',
        details: 'Reuse the WhatsApp / Telegram verification providers. Per-event templates.' },
      { id: 'be-notif-email', label: 'Outbound email templates on order status change', status: 'todo',
        details: 'Mailables for created/picked-up/in-transit/delivered/cancelled.' },
      { id: 'be-notif-whatsapp', label: 'WhatsApp channel', status: 'todo',
        details: 'WhatsApp Business API integration.' },
      { id: 'be-notif-templates', label: 'Customizable notification templates per tenant', status: 'todo',
        details: 'Tenants edit template body + subject. Variables: order #, ETA, link.' },
    ],
  },
  {
    id: 'be-labels', name: 'Labels / scanner', panel: 'backend', category: 'Domain',
    blurb: 'Label printing + barcode scanning data model.',
    items: [
      { id: 'be-labels-model', label: 'Label model + service', status: 'done',
        details: 'Soft-deletes. Print count + first/last printed timestamps. Tenant-prefixed label numbers.' },
      { id: 'be-labels-scan-verify', label: 'Scan-to-verify order endpoint', status: 'todo',
        details: 'Scanner page POSTs barcode → verifies it matches an order → marks step complete.' },
      { id: 'be-labels-age-verify', label: 'Age verification flow', status: 'todo',
        details: 'Driver scans customer ID barcode → verifies age ≥ threshold for restricted goods.' },
    ],
  },
  {
    id: 'be-support', name: 'Support tickets', panel: 'backend', category: 'Domain',
    blurb: 'SupportTicket + messages, forwarding, event log.',
    items: [
      { id: 'be-support-models', label: 'SupportTicket + SupportTicketMessage models', status: 'done',
        details: 'Standard ticket model with priority, status, category.' },
      { id: 'be-support-service', label: 'SupportTicketService (CRUD)', status: 'done',
        details: 'Create + list + reply. Public vs private message distinction.' },
      { id: 'be-support-forward', label: 'Forward-to-staff endpoint', status: 'todo',
        details: 'POST forward with staff IDs. Email each + log event.' },
      { id: 'be-support-event-log', label: 'Event log persistence', status: 'todo',
        details: 'Persist every ticket transition to a TicketEvent table for the timeline view.' },
      { id: 'be-support-ai-reply', label: 'Real Gemini AI reply generation', status: 'todo',
        details: 'Endpoint that takes ticket context + returns suggested reply via Gemini.' },
    ],
  },
  {
    id: 'be-billing', name: 'Billing', panel: 'backend', category: 'Domain',
    blurb: 'Subscriptions, invoices, payment processor.',
    items: [
      { id: 'be-billing-domain', label: 'Billing domain folder scaffolded', status: 'done',
        details: 'app/Domains/Billing exists; no models/controllers yet.' },
      { id: 'be-billing-plans', label: 'Plan + Subscription models', status: 'todo',
        details: 'Plan tiers + per-tenant subscription with status + renewal date.' },
      { id: 'be-billing-stripe', label: 'Stripe integration', status: 'todo',
        details: 'Stripe Customer + Subscription + webhook handlers for invoice paid/failed.' },
      { id: 'be-billing-invoices', label: 'Invoice generation + PDF', status: 'todo',
        details: 'Persist invoices + render PDF (Browsershot or DomPDF).' },
      { id: 'be-billing-payouts', label: 'Driver payouts ledger', status: 'todo',
        details: 'Per-driver running balance + scheduled payouts via Stripe Connect.' },
    ],
  },
  {
    id: 'rt-maps', name: 'Real-time & map providers', panel: 'backend', category: 'Cross-cutting',
    blurb: 'Map provider abstraction + live driver positions + routing.',
    items: [
      { id: 'rt-map-osm', label: 'OpenStreetMap / Leaflet renderer', status: 'done',
        details: 'Default renderer in MapContainer. Loaded via dynamic CDN.' },
      { id: 'rt-map-abstraction', label: 'MapContainer provider abstraction layer', status: 'done',
        details: 'Routes to renderer by `provider` prop. Currently OSM live; rest are placeholders.' },
      { id: 'rt-map-google', label: 'Google Maps renderer', status: 'todo',
        details: 'Implement renderer using Google Maps JS SDK with same marker/polyline interface.' },
      { id: 'rt-map-mapbox', label: 'Mapbox renderer', status: 'todo',
        details: 'Implement renderer using Mapbox GL JS.' },
      { id: 'rt-map-here', label: 'HERE Maps renderer', status: 'todo',
        details: 'Implement renderer using HERE Maps API.' },
      { id: 'rt-map-baidu', label: 'Baidu Maps renderer', status: 'todo',
        details: 'For China-region tenants. Implement using Baidu Maps API.' },
      { id: 'rt-rt-poll', label: 'Adaptive ?since= delta polling for driver positions', status: 'done',
        details: '3s active / 30s idle / periodic full resync. Server-clock cursor.' },
      { id: 'rt-rt-history', label: 'Driver location history + replay', status: 'done',
        details: 'driver_locations table + GET /drivers/{id}/route-history.' },
      { id: 'rt-rt-broadcast', label: 'True push transport (Reverb / Pusher / SSE)', status: 'todo',
        details: 'Promote events to ShouldBroadcast. Client merge path already structured for this.' },
      { id: 'rt-rt-recalc', label: 'Live route recalculation (turn-by-turn / traffic)', status: 'todo',
        details: 'Recompute polyline as driver deviates. Traffic-aware via routing provider.' },
      { id: 'rt-rt-eta', label: 'ETA engine (currently mock)', status: 'todo',
        details: 'Distance + traffic-based ETA. Push to customer tracking page.' },
      { id: 'rt-rt-driver-gps', label: 'Real GPS pings from driver devices', status: 'done',
        details: 'POST /api/driver/location-batch accepts up to 100 pings per batch with monotonic snap (rejects out-of-order pings). Merchant map consumes via adaptive ?since= delta polling. Pings persist to driver_locations for replay.' },
    ],
  },
  {
    id: 'int', name: 'Integrations & API', panel: 'backend', category: 'External',
    blurb: 'External systems (e-commerce, couriers, comms, dev API).',
    items: [
      { id: 'int-public-api', label: 'Public REST API for external integrators', status: 'todo',
        details: 'Documented public API + per-tenant API keys + scopes. OpenAPI spec.' },
      { id: 'int-webhooks', label: 'Outbound webhooks on order events', status: 'todo',
        details: 'Subscriptions per tenant + signed payloads + retries with backoff.' },
      { id: 'int-shopify', label: 'Shopify order ingestion', status: 'todo',
        details: 'Shopify app + webhook for order/created → create Routeit order.' },
      { id: 'int-woo', label: 'WooCommerce order ingestion', status: 'todo',
        details: 'WooCommerce plugin + REST integration.' },
      { id: 'int-pos', label: 'POS / generic order ingestion', status: 'todo',
        details: 'Generic JSON ingestion endpoint for POS systems.' },
      { id: 'int-doordash', label: 'DoorDash Drive overflow', status: 'todo',
        details: 'When tenant has no driver, push to DoorDash Drive API.' },
      { id: 'int-uber', label: 'Uber Direct overflow', status: 'todo',
        details: 'Same as DoorDash but Uber Direct.' },
      { id: 'int-fedex', label: 'FedEx / DHL / UPS handoff (UI stub exists)', status: 'partial',
        details: 'Assign-driver modal lists FedEx/DHL/UPS as options. No backend integration.',
        defaultNote: 'UI stub only' },
      { id: 'int-whatsapp-verify', label: 'WhatsApp verification (Cloud API)', status: 'done',
        details: 'WhatsApp Cloud API delivers verification codes for signup, phone change, and phone password reset. Platform-level credentials configured by the super-admin.',
        defaultNote: 'Verification + phone reset' },
      { id: 'int-telegram-verify', label: 'Telegram verification (Gateway API)', status: 'done',
        details: 'Telegram Gateway delivers verification codes to the recipient phone number. Same platform-level setup as WhatsApp; the user picks the channel at send time.',
        defaultNote: 'Verification + phone reset' },
      { id: 'int-whatsapp', label: 'WhatsApp Business API', status: 'todo',
        details: 'Templated WhatsApp messages on order events.' },
      { id: 'int-ses', label: 'Email transport (SES / Postmark)', status: 'todo',
        details: 'Production-grade email transport with bounce/complaint webhooks.' },
    ],
  },

  // ─────────────────────────────────────── Mobile infrastructure ───────────────────────────────────────
  {
    id: 'be-mobile-infra', name: 'Mobile infrastructure', panel: 'backend', category: 'Mobile',
    blurb: 'Push transport, device tokens, feature flags, short links, app version check - the backplane the mobile shell consumes.',
    items: [
      { id: 'be-mob-push', label: 'PushDispatchService + FcmPushDriver (FCM HTTP v1)', status: 'done',
        details: 'PushDispatchService routes notifications through configured drivers. FcmPushDriver implements real FCM HTTP v1 with OAuth service-account token caching. NullPushDriver is the test / no-credential fallback.' },
      { id: 'be-mob-device-tokens', label: 'Device tokens table + 3 routes', status: 'done',
        details: 'device_tokens table + register / refresh / revoke routes. FE call site ready in the auth flow (see fe-mob-fcm-token).' },
      { id: 'be-mob-version-check', label: 'App version check endpoint', status: 'done',
        details: 'GET /api/app/version-check backed by config/mobile.php. Returns minimum-supported / latest / force-update flags so the shell can prompt or block.' },
      { id: 'be-mob-feature-flags', label: 'Feature flags table + endpoint', status: 'done',
        details: 'feature_flags table + GET /api/app/feature-flags. Backend done; FE / mobile gating to read the flag set for UI hiding is the remaining piece (tracked under infra-flags).' },
      { id: 'be-mob-shortlinks', label: 'Short links resolver', status: 'done',
        details: 'short_links table + 2 routes under /api/links. Generates tokenized short codes for deep-link / SMS / push payloads and resolves them server-side.' },
    ],
  },

  // ─────────────────────────────────────── Infrastructure ───────────────────────────────────────
  {
    id: 'infra-quality', name: 'Infrastructure & quality', panel: 'infra', category: 'Platform',
    blurb: 'CI, tests, observability, perf, accessibility.',
    items: [
      { id: 'infra-decompose', label: 'Large views decomposed per DEVELOPMENT_RULES.md', status: 'done',
        details: 'Orders/Drivers/Customers split into constants/types/data/components/dialogs subfolders.' },
      { id: 'infra-cicd', label: 'CI/CD pipeline (GitHub Actions, beyond minimal)', status: 'todo',
        details: 'Lint + typecheck + test + build on PR. Block merge on red.' },
      { id: 'infra-preview', label: 'PR-based preview deployments', status: 'todo',
        details: 'Vercel preview URL per PR + comment back on PR.' },
      { id: 'infra-sentry', label: 'Error tracking (Sentry / equivalent)', status: 'todo',
        details: 'Browser + Laravel SDK. Source maps uploaded.' },
      { id: 'infra-product-analytics', label: 'Product analytics (PostHog / Mixpanel)', status: 'todo',
        details: 'User behavior tracking + funnels + retention.' },
      { id: 'infra-flags', label: 'Feature flags per tenant', status: 'partial',
        details: 'Backend done - feature_flags table + GET /api/app/feature-flags shipped via be-mob-feature-flags. FE / mobile gating not yet wired to read the flag set for UI hiding.',
        defaultNote: 'Backend done; FE gating not yet wired' },
      { id: 'infra-tests-fe', label: 'Frontend unit + integration tests', status: 'todo',
        details: 'Vitest + React Testing Library. Currently 0 coverage.' },
      { id: 'infra-tests-be', label: 'Backend Pest test coverage', status: 'todo',
        details: 'Pest is set up; add coverage for services + controllers.' },
      { id: 'infra-storybook', label: 'Storybook for shared components', status: 'todo',
        details: 'Document DataTable, MapContainer, SharedUI primitives.' },
      { id: 'infra-codesplit', label: 'Route-level code splitting (current bundle ~1.7MB)', status: 'todo',
        details: 'React.lazy() per top-level route to shrink initial bundle.' },
      { id: 'infra-virtualize', label: 'Virtualized lists for 1000+ rows', status: 'todo',
        details: 'react-virtual or TanStack virtual for large tables.' },
      { id: 'infra-form-lib', label: 'Form library (React Hook Form)', status: 'todo',
        details: 'Replace manual form state with RHF + Zod.' },
      { id: 'infra-error-boundaries', label: 'Per-section error boundaries', status: 'todo',
        details: 'One boundary per dashboard section so a single broken view doesn\'t take down the shell.' },
      { id: 'infra-openapi', label: 'OpenAPI spec → TS type generation', status: 'todo',
        details: 'Generate spec from Laravel routes; emit TS types for the frontend.' },
      { id: 'infra-osrm-prod', label: 'Self-hosted OSRM (replace public demo before launch)', status: 'todo',
        details: 'Public demo at router.project-osrm.org is rate-limited. Stand up our own or use a commercial routing provider.',
        defaultNote: 'Production blocker' },
      { id: 'infra-a11y', label: 'Accessibility pass (keyboard / ARIA / contrast / motion)', status: 'todo',
        details: 'Tab order, ARIA labels on icons, focus traps in modals, reduced-motion respect, WCAG AA contrast.' },
      { id: 'infra-dark-charts', label: 'Dark-mode-aware analytics chart palettes', status: 'todo',
        details: 'Charts currently use light-mode-only colors.' },
      { id: 'infra-print', label: 'Print stylesheet (always-light invoices)', status: 'todo',
        details: 'Force light theme + clean layout for printed invoices regardless of dark mode.' },
    ],
  },
];

// ─────────────────────────────────────────────── State + storage ───────────────────────────────────────────────

const STORAGE_KEY = 'routeit_progress_report_v2';

interface Override {
  status: Status;
  note: string | null;
}

type Overrides = Record<string, Override>;

const loadLocalOverrides = (): Overrides => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Overrides) : {};
  } catch {
    return {};
  }
};

const saveLocalOverrides = (o: Overrides) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
  } catch {
    /* ignore */
  }
};

const STATUS_ORDER: Status[] = ['todo', 'partial', 'done'];
const nextStatus = (s: Status): Status => STATUS_ORDER[(STATUS_ORDER.indexOf(s) + 1) % STATUS_ORDER.length];

const STATUS_STYLES: Record<Status, { dot: string; pill: string; label: string; ring: string }> = {
  done:    { dot: 'bg-emerald-500', pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Done',    ring: 'ring-emerald-400' },
  partial: { dot: 'bg-amber-500',   pill: 'bg-amber-50 text-amber-700 border-amber-200',       label: 'Partial', ring: 'ring-amber-400' },
  todo:    { dot: 'bg-slate-300',   pill: 'bg-slate-50 text-slate-600 border-slate-200',       label: 'Todo',    ring: 'ring-slate-300' },
};

// ─────────────────────────────────────────────── Component ───────────────────────────────────────────────

const ProgressReportView: React.FC = () => {
  const [overrides, setOverrides] = useState<Overrides>(() => loadLocalOverrides());
  const [syncStatus, setSyncStatus] = useState<'idle' | 'loading' | 'synced' | 'offline' | 'saving' | 'saved' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');
  const [activePanel, setActivePanel] = useState<Panel | 'all'>('all');
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [search, setSearch] = useState('');
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  // Resets delete shared server-side overrides (visible to everyone), so both
  // flavors route through the shared ConfirmDialog before firing.
  const [pendingReset, setPendingReset] = useState<
    | { kind: 'item'; itemId: string }
    | { kind: 'all' }
    | null
  >(null);

  // Initial load: hit backend, fall back to localStorage on failure.
  useEffect(() => {
    let cancelled = false;
    setSyncStatus('loading');
    fetchProgressOverrides()
      .then((rows) => {
        if (cancelled) return;
        const next: Overrides = {};
        rows.forEach((r) => {
          next[r.item_id] = { status: r.status, note: r.note ?? null };
        });
        setOverrides(next);
        saveLocalOverrides(next);
        setSyncStatus('synced');
        setSyncMessage(`Loaded ${rows.length} override${rows.length === 1 ? '' : 's'} from server.`);
      })
      .catch((err) => {
        if (cancelled) return;
        setSyncStatus('offline');
        setSyncMessage(`Server unavailable - using local overrides. (${err?.message || 'unknown error'})`);
      });
    return () => { cancelled = true; };
  }, []);

  const resolvedModules = useMemo(() => {
    return MODULES.map((m) => ({
      ...m,
      items: m.items.map((it) => {
        const o = overrides[it.id];
        const status = o?.status ?? it.status;
        const note = o?.note ?? it.defaultNote ?? null;
        return { ...it, status, resolvedNote: note };
      }),
    }));
  }, [overrides]);

  const totals = useMemo(() => {
    const out = { done: 0, partial: 0, todo: 0, total: 0 };
    resolvedModules.forEach((m) => m.items.forEach((it) => {
      out.total += 1;
      out[it.status] += 1;
    }));
    return out;
  }, [resolvedModules]);

  const panelCounts = useMemo(() => {
    const out: Record<Panel, number> = { public: 0, merchant: 0, customer: 0, driver: 0, admin: 0, backend: 0, infra: 0 };
    MODULES.forEach((m) => { out[m.panel] += m.items.length; });
    return out;
  }, []);

  const persistOverride = async (itemId: string, status: Status, note: string | null) => {
    setSyncStatus('saving');
    try {
      await upsertProgressOverride(itemId, status, note);
      setSyncStatus('saved');
      setSyncMessage('Saved.');
    } catch (err: any) {
      setSyncStatus('error');
      setSyncMessage(`Saved locally only - ${err?.message || 'sync failed'}.`);
    }
  };

  const setItemStatus = (itemId: string, status: Status, currentNote: string | null) => {
    setOverrides((prev) => {
      const next = { ...prev, [itemId]: { status, note: currentNote } };
      saveLocalOverrides(next);
      return next;
    });
    void persistOverride(itemId, status, currentNote);
  };

  const setItemNote = async (itemId: string, status: Status, note: string) => {
    const finalNote = note.trim() === '' ? null : note;
    setOverrides((prev) => {
      const next = { ...prev, [itemId]: { status, note: finalNote } };
      saveLocalOverrides(next);
      return next;
    });
    setDraftNotes((d) => {
      const { [itemId]: _, ...rest } = d;
      return rest;
    });
    await persistOverride(itemId, status, finalNote);
  };

  const resetItem = async (itemId: string) => {
    setOverrides((prev) => {
      const { [itemId]: _, ...rest } = prev;
      saveLocalOverrides(rest);
      return rest;
    });
    setSyncStatus('saving');
    try {
      await deleteProgressOverride(itemId);
      setSyncStatus('saved');
      setSyncMessage('Reset to default.');
    } catch (err: any) {
      setSyncStatus('error');
      setSyncMessage(`Reset locally only - ${err?.message || 'sync failed'}.`);
    }
  };

  const resetAll = async () => {
    const ids = Object.keys(overrides);
    setOverrides({});
    saveLocalOverrides({});
    setSyncStatus('saving');
    try {
      await Promise.all(ids.map((id) => deleteProgressOverride(id)));
      setSyncStatus('saved');
      setSyncMessage(`Reset ${ids.length} override${ids.length === 1 ? '' : 's'}.`);
    } catch (err: any) {
      setSyncStatus('error');
      setSyncMessage(`Reset locally only - ${err?.message || 'sync failed'}.`);
    }
  };

  // Copy for the shared ConfirmDialog, derived from the pending reset.
  const pendingResetCopy = (() => {
    if (!pendingReset) return null;
    return pendingReset.kind === 'item'
      ? {
          title: 'Reset this item?',
          message: 'The override and its note are removed for everyone — the item reverts to its document default.',
          confirmLabel: 'Reset item',
        }
      : {
          title: 'Reset all overrides?',
          message: 'Every status override and note is removed for everyone — all items revert to their document defaults.',
          confirmLabel: 'Reset all',
        };
  })();

  const runPendingReset = () => {
    if (!pendingReset) return;
    const action = pendingReset;
    setPendingReset(null);
    if (action.kind === 'item') void resetItem(action.itemId);
    else void resetAll();
  };

  const toggleModule = (id: string) => setCollapsedModules((p) => ({ ...p, [id]: !p[id] }));
  const toggleItem = (id: string) => setExpandedItems((p) => ({ ...p, [id]: !p[id] }));

  const collapseAll = () => {
    const all: Record<string, boolean> = {};
    MODULES.forEach((m) => { all[m.id] = true; });
    setCollapsedModules(all);
    setExpandedItems({});
  };
  const expandAll = () => {
    setCollapsedModules({});
  };

  const matchesItem = (it: ChecklistItem & { status: Status }) =>
    (filter === 'all' || it.status === filter) &&
    (!search ||
      it.label.toLowerCase().includes(search.toLowerCase()) ||
      (it.details || '').toLowerCase().includes(search.toLowerCase()));

  const overallPct = totals.total === 0 ? 0 : Math.round(((totals.done + totals.partial * 0.5) / totals.total) * 100);

  const visibleModules = resolvedModules.filter((m) => activePanel === 'all' || m.panel === activePanel);

  const syncBadge = (() => {
    switch (syncStatus) {
      case 'loading': return { color: 'bg-slate-100 text-slate-600 border-slate-200', label: 'Loading…' };
      case 'synced':  return { color: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Synced' };
      case 'saving':  return { color: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Saving…' };
      case 'saved':   return { color: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Saved' };
      case 'offline': return { color: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Offline' };
      case 'error':   return { color: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Sync error' };
      default:        return { color: 'bg-slate-50 text-slate-500 border-slate-200', label: 'Idle' };
    }
  })();

  return (
    <div data-no-sentence-case="true" className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title="Routeit - Internal Progress Report"
        description="Module-by-module checklist of what's built, partial, and outstanding."
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
              Internal · Living document
            </span>
            <span className={`inline-flex items-center gap-2 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.15em] rounded-[15px] border ${syncBadge.color}`}>
              <span className={`inline-block w-2 h-2 rounded-full ${syncStatus === 'synced' || syncStatus === 'saved' ? 'bg-emerald-500' : syncStatus === 'offline' ? 'bg-amber-500' : syncStatus === 'error' ? 'bg-rose-500' : 'bg-slate-400'}`} />
              {syncBadge.label}
            </span>
          </div>
          <h1 className="text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk'] leading-tight">
            Routeit <span className="text-brand-gradient">Progress Report</span>
          </h1>
          <p className="mt-3 text-base text-slate-500 font-medium leading-relaxed max-w-3xl">
            Every module organized by the panel it belongs to. Click an item to reveal its details and add a note. Click the status pill to cycle <span className="font-semibold text-slate-700">Todo → Partial → Done</span>. Changes persist to the API and are visible to everyone.
          </p>
          {syncMessage && (
            <p className="mt-2 text-xs text-slate-400 italic">{syncMessage}</p>
          )}
        </div>

        {/* Overall progress */}
        <div className="rounded-3xl border border-slate-200 bg-linear-to-br from-slate-50 to-white p-6 shadow-sm mb-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Overall</div>
              <div className="mt-1 text-4xl font-bold text-slate-900 font-['Space_Grotesk']">
                {overallPct}<span className="text-2xl text-slate-400">%</span>
              </div>
              <div className="text-sm text-slate-500 mt-1">
                {totals.done} done · {totals.partial} partial · {totals.todo} todo · {totals.total} items
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={expandAll} className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-400">Expand all</button>
              <button onClick={collapseAll} className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-400">Collapse all</button>
              <button onClick={() => setPendingReset({ kind: 'all' })} className="text-xs font-semibold text-rose-600 hover:text-rose-700 px-3 py-1.5 rounded-lg border border-rose-200 hover:border-rose-400">Reset all</button>
            </div>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-linear-to-r from-emerald-400 via-emerald-500 to-emerald-600 transition-all duration-500"
              style={{ width: `${overallPct}%` }}
            />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {(['done', 'partial', 'todo'] as const).map((k) => (
              <div key={k} className={`rounded-xl border px-4 py-3 ${STATUS_STYLES[k].pill}`}>
                <div className="text-xs font-bold uppercase tracking-[0.12em] opacity-80">{STATUS_STYLES[k].label}</div>
                <div className="text-2xl font-bold mt-1">{totals[k]}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Panel tabs */}
        <div className="flex flex-wrap gap-2 mb-4">
          {PANELS.map((p) => {
            const active = activePanel === p.id;
            const count = p.id === 'all' ? totals.total : panelCounts[p.id as Panel];
            return (
              <button
                key={p.id}
                onClick={() => setActivePanel(p.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-widest border transition-colors ${
                  active ? p.tone : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                }`}
              >
                {p.label} <span className={`ml-1 text-[10px] ${active ? 'opacity-80' : 'opacity-60'}`}>· {count}</span>
              </button>
            );
          })}
        </div>

        {/* Search + status filter */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <input
            type="search"
            placeholder="Filter items by label or detail…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-50 px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-300"
          />
          {(['all', 'todo', 'partial', 'done'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-widest border transition-colors ${
                filter === s
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
              }`}
            >
              {s === 'all' ? `All (${totals.total})` : `${STATUS_STYLES[s].label} (${totals[s]})`}
            </button>
          ))}
        </div>

        {/* Modules */}
        <div className="space-y-4">
          {visibleModules.map((mod) => {
            const visibleItems = mod.items.filter(matchesItem);
            if (visibleItems.length === 0 && (search || filter !== 'all')) return null;

            const counts = mod.items.reduce(
              (acc, it) => { acc[it.status] += 1; return acc; },
              { done: 0, partial: 0, todo: 0 } as Record<Status, number>
            );
            const pct = mod.items.length === 0 ? 0 : Math.round(((counts.done + counts.partial * 0.5) / mod.items.length) * 100);
            const collapsed = collapsedModules[mod.id];

            return (
              <div key={mod.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                {/* Module header (clickable) */}
                <button
                  type="button"
                  onClick={() => toggleModule(mod.id)}
                  className="w-full text-left p-5 hover:bg-slate-50 transition-colors flex items-start gap-4"
                >
                  <span className="shrink-0 mt-1 text-slate-400 text-xs">
                    <svg className={`w-4 h-4 transform transition-transform ${collapsed ? '' : 'rotate-90'}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.168 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02z" clipRule="evenodd" /></svg>
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">{mod.name}</h3>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-widest border ${PANEL_BADGE[mod.panel]}`}>
                        {PANEL_LABEL[mod.panel]}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-widest bg-slate-100 text-slate-600 border border-slate-200">
                        {mod.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">{mod.blurb}</p>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="shrink-0 text-[11px] font-bold text-slate-700 tabular-nums">{pct}%</span>
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                        <span><span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-1 align-middle" />{counts.done}</span>
                        <span><span className="inline-block w-2 h-2 rounded-full bg-amber-500 mr-1 align-middle" />{counts.partial}</span>
                        <span><span className="inline-block w-2 h-2 rounded-full bg-slate-300 mr-1 align-middle" />{counts.todo}</span>
                      </div>
                    </div>
                  </div>
                </button>

                {/* Items */}
                {!collapsed && (
                  <ul className="border-t border-slate-100 divide-y divide-slate-100">
                    {visibleItems.map((it) => {
                      const styles = STATUS_STYLES[it.status];
                      const expanded = !!expandedItems[it.id];
                      const note = draftNotes[it.id] ?? (it.resolvedNote ?? '');
                      const hasOverride = !!overrides[it.id];
                      return (
                        <li key={it.id}>
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => toggleItem(it.id)}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleItem(it.id); } }}
                            className="w-full px-5 py-3 flex items-start gap-3 hover:bg-slate-50 cursor-pointer"
                          >
                            <span className="shrink-0 mt-1 text-slate-300 text-xs">
                              <svg className={`w-3.5 h-3.5 transform transition-transform ${expanded ? 'rotate-90' : ''}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.168 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02z" clipRule="evenodd" /></svg>
                            </span>
                            <span className={`shrink-0 mt-1 inline-block w-3 h-3 rounded-full ${styles.dot} ring-2 ring-white shadow-sm`} />
                            <span className="flex-1 min-w-0">
                              <span className={`block text-sm leading-snug ${it.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                                {it.label}
                              </span>
                              {it.resolvedNote && !expanded && (
                                <span className="block mt-0.5 text-[11px] italic text-slate-500 truncate">{it.resolvedNote}</span>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setItemStatus(it.id, nextStatus(it.status), it.resolvedNote ?? null);
                              }}
                              className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-widest border ${styles.pill} hover:opacity-80`}
                              title="Click to cycle status"
                            >
                              {styles.label}
                            </button>
                          </div>

                          {expanded && (
                            <div className="px-5 pb-5 pt-1 ml-9 border-l-2 border-slate-100 space-y-3">
                              <div className="text-xs text-slate-600 leading-relaxed">
                                {it.details}
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">
                                  Note <span className="font-normal normal-case text-slate-400">(visible to everyone)</span>
                                </label>
                                <textarea
                                  value={note}
                                  onChange={(e) => setDraftNotes((d) => ({ ...d, [it.id]: e.target.value }))}
                                  onBlur={(e) => {
                                    const value = e.target.value;
                                    if (value !== (it.resolvedNote ?? '')) {
                                      void setItemNote(it.id, it.status, value);
                                    }
                                  }}
                                  rows={2}
                                  placeholder="Optional note - saved on blur"
                                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-300 resize-y"
                                />
                              </div>
                              <div className="flex items-center gap-2 flex-wrap">
                                {STATUS_ORDER.map((s) => {
                                  const sStyle = STATUS_STYLES[s];
                                  const active = it.status === s;
                                  return (
                                    <button
                                      key={s}
                                      type="button"
                                      onClick={() => setItemStatus(it.id, s, it.resolvedNote ?? null)}
                                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest border transition-all ${
                                        active ? `${sStyle.pill} ring-2 ${sStyle.ring}` : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'
                                      }`}
                                    >
                                      {sStyle.label}
                                    </button>
                                  );
                                })}
                                {hasOverride && (
                                  <button
                                    type="button"
                                    onClick={() => setPendingReset({ kind: 'item', itemId: it.id })}
                                    className="ml-auto text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:text-rose-600 px-2 py-1 rounded-lg border border-slate-200 hover:border-rose-300"
                                    title="Discard override and revert to document default"
                                  >
                                    Reset
                                  </button>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">id: {it.id}</div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-8 p-5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 leading-relaxed">
          <strong className="text-slate-700">How this works:</strong> default item statuses are baked into
          {' '}<code className="px-1 py-0.5 rounded bg-white border border-slate-200">views/landing/ProgressReportView.tsx</code>.
          Per-item overrides + notes persist to the API
          {' '}(<code className="px-1 py-0.5 rounded bg-white border border-slate-200">PUT /api/platform/progress-report/items/&lt;id&gt;</code>)
          and are mirrored to <code className="px-1 py-0.5 rounded bg-white border border-slate-200">localStorage</code> for offline use.
          Click the status pill to cycle; click anywhere else on a row to expand its details and note.
          See <code className="px-1 py-0.5 rounded bg-white border border-slate-200">TEMP_FILES.md</code> for the list of files to remove pre-launch.
        </div>
      </div>

      <ConfirmDialog
        open={pendingReset !== null}
        title={pendingResetCopy?.title ?? ''}
        message={pendingResetCopy?.message}
        confirmLabel={pendingResetCopy?.confirmLabel}
        variant="danger"
        onConfirm={runPendingReset}
        onCancel={() => setPendingReset(null)}
      />
    </div>
  );
};

export default ProgressReportView;
