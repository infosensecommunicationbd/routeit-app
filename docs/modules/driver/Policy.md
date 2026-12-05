# Driver policy

> Module: `driver` · Source: [views/tenant/driver/DriverPolicyView.tsx](../../../views/tenant/driver/DriverPolicyView.tsx) · Route `/driver/dashboard/policy` · Documented from current code

## Route(s)
- `/driver/dashboard/policy` — tenant driver dashboard (tenant subdomain). Nested under `DriverDashboardLayout` and wrapped by `<ActorGuard allowedActors={['tenant_driver']} loginPath="/driver/login" />` (see [App.tsx](../../../App.tsx) lines 444–450), so only an authenticated `tenant_driver` actor reaches it.

## Purpose
A static, read-only policy and guidelines document bundled with the app so drivers can reference the platform rules at any time. There is no fetch, no save, and no interaction — it is the in-app equivalent of a handbook page covering account safety, performance standards, proof of delivery, vehicle/document requirements, customer interaction, and payments.

## Layout & on-screen sections
Top to bottom, rendered inside a `dashboard-page` container:

- **Header** — `<h1>` "Driver policy & guidelines" with a sub-line "Rules for using the platform. Last revised {date}." The date is computed at render time via `new Date().toLocaleDateString()`, so it always shows the current viewing date rather than a real revision date.
- **Section cards** — a vertical stack (`space-y-4`) of white rounded cards, one per entry in the local `SECTIONS` array. Each card has a bold title in a bordered header row, followed by a bullet list (`•` glyph in brand blue `#2548AB`) of policy paragraphs.
- The six sections are: `Account & safety`, `Performance standards`, `Proof of delivery`, `Vehicle & documents`, `Customer interaction`, `Payments`.
- **Footer** — a trailing centered `<p>` that intentionally renders empty (`t('common.loading').startsWith('Loading') ? '' : ''` always evaluates to an empty string); it produces no visible text.

## Components used
None beyond plain markup. The page renders inline `div`/`h1`/`h3`/`ul`/`li` elements styled with Tailwind utility classes and shared card/typography tokens. It does not use shared widgets such as `DataTable`, `MapContainer`, `EmptyState`, or `InlineLoader`.

## Data & API
No API. All copy lives in a hard-coded module-level constant `SECTIONS: Array<{ title: string; body: string[] }>` inside the page file itself — content is local/static, not fetched. The only external dependency is `useTranslator` from [services/i18n](../../../services/i18n.ts), imported as `const { t } = useTranslator();`, but `t` is used solely in the no-op footer expression; the actual policy text is plain English literals and is **not** routed through the translation dictionary. There is no polling.

## State & interactions
None. The component holds no React state, registers no event handlers, and exposes no buttons, filters, toggles, view-mode switches, bulk actions, or edit (amber) mode. It is a pure render of static content. The "Last revised" date is the only dynamic value and is derived, not stored.

## Dialogs & modals
None. The page launches no dialogs or modals.

## Empty, loading & error states
Not applicable — there is no data fetch. The page always renders the same six static sections immediately on mount; there is no loading spinner, empty state, or error boundary specific to this view (the surrounding route is covered by the layout/guard, not a per-page boundary).

## File map
This page is a single self-contained file with no child folder:

- [views/tenant/driver/DriverPolicyView.tsx](../../../views/tenant/driver/DriverPolicyView.tsx) — the entire page; default-exports `DriverPolicyView` and contains the inlined `SECTIONS` content array.

No `components/`, `dialogs/`, `filters/`, `main/`, or `tabs/` subfolders belong to this view.

## Notes
- Current design is deliberately minimal: the page comment in source describes it as "A static policy document bundled with the app … Uses existing card/typography tokens - nothing new."
- The "Last revised" date is **not** a real revision date — it is `new Date().toLocaleDateString()`, so it always equals today's date on the viewer's machine. If an authentic revision timestamp is ever needed, it must be hard-coded or sourced from a config/API.
- Policy copy is not internationalized; only the `en` literals exist despite the `useTranslator` import. A tenant-specific policy override is noted as a TODO elsewhere in the codebase ([views/landing/ProgressReportView.tsx](../../../views/landing/ProgressReportView.tsx) line 435: "Static policy text. Tenant-specific policy override TODO.").
- The final footer `<p>` is effectively dead markup (always empty string) and is a candidate for removal.
