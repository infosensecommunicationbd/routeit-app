# Driver activity log

> Module: `driver` · Source: [views/tenant/driver/DriverActivityLogView.tsx](../../../views/tenant/driver/DriverActivityLogView.tsx) · Route `/driver/dashboard/activity` · Documented from current code

## Route(s)
- `/driver/dashboard/activity` — tenant driver surface, nested under `/driver/dashboard` (`DriverDashboardLayout`). Gated by `<ActorGuard allowedActors={['tenant_driver']} loginPath="/driver/login" />` in [App.tsx](../../../App.tsx). Like every `/driver/dashboard/*` page it opens only once the merchant has verified the driver; before that the driver is on the verification flow (see [Verification.md](./Verification.md)).

## Purpose
A record of what **this driver** did: their account being created, email and phone verified, documents uploaded, orders assigned to them, deliveries completed or cancelled, and when they were last active.

It is deliberately the driver's activity and nothing else. Decisions merchant staff took about the driver — verifying or unverifying the account, approving or rejecting the vehicle or a document, blocking them, editing their details — and the names of the staff who made them do not appear here. Those live on the merchant's copy of the timeline on the driver detail page. The driver learns about decisions that affect them through notifications and their settings checklist, which is where the outcome and any reason are explained to them directly.

## Layout & on-screen sections
Top to bottom:

1. **Header** — `Activity log` title with the subtitle "A record of your account and delivery activity.", and a `Refresh` button on the right (reads `Refreshing…` while loading).
2. **Error banner** — rose-bordered box shown only when a load fails.
3. **Filter chips** — `All`, `Deliveries`, `Account`, each with a count. Hidden entirely when the driver has no activity at all. `Deliveries` covers order assignments and completed deliveries; `Account` covers account creation, identity verification, document uploads, and last-active.
4. **Timeline card** — entries grouped by calendar day under a `Today` / `Yesterday` / full-date heading, each row a colored type icon, title, optional detail line, and the time. Days and times render in the merchant's operating timezone, so a run that happened "yesterday evening" reads that way regardless of where the device is.

## Dialogs & modals
None. Interaction is limited to filtering and refreshing.

## Empty, loading & error states
- **Loading** — first load shows an inline loader reading "Loading your activity…".
- **Empty (no activity at all)** — "No activity yet" with the hint "Your account and delivery history will appear here as you work." The filter chips are hidden, since there is nothing to filter.
- **Empty (filtered)** — "Nothing under this filter" with the hint "Try a different filter to see the rest of your history."
- **Error** — the rose banner shows the failure message ("Could not load your activity." fallback) above the chips; the card falls back to its empty state.

## Notes
- The separation is enforced server-side, not by filtering in the page: the driver's endpoint composes its list from driver-caused events only (`DriverActivityService::forDriver`), so a staff event type added to the merchant timeline later cannot leak in by omission.
- Money is deliberately absent from delivery entries here — earnings belong on the Earnings page, in the driver's own currency, rather than in a timeline description.
- The dashboard home's "Recent activity" card is a separate, smaller surface derived from the driver's current orders; this page is the full history.
