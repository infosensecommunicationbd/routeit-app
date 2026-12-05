# Merchant lifecycle (approval, suspension, deletion, impersonation)

> Module: `admin` · Routes `/admin/approvals` and the Lifecycle tab on the merchant detail modal · Documented from current code

## Route(s)
- `/admin/approvals` — [AdminApprovalsView.tsx](../../../views/admin/AdminApprovalsView.tsx), the approval queue and the entry point for creating a merchant.
- **Lifecycle tab** — [MerchantLifecycleTab.tsx](../../../views/admin/lifecycle/MerchantLifecycleTab.tsx), rendered inside the merchant detail modal. Not its own route.

Permissions split by consequence rather than sharing one grant: `platform.merchants.manage` creates and edits, `platform.merchants.suspend` switches a merchant off or deletes them, `platform.merchants.impersonate` signs in as one. A support agent holds only the last of the three.

## Purpose
Everything about a merchant's existence that previously needed either the public signup form or SSH.

Before this: merchants could only arrive by self-signup, so sales-led onboarding was a database task; `is_active` was the entire lifecycle model, with no record of who switched it or why; deletion was the `merchant:purge` artisan command; and the Impersonate button in the merchant detail modal had been sitting disabled with a "coming soon" tooltip.

## Creating a merchant
Provisions the same things signup does — tenant row, merchant code, subdomain, owner membership, and the owner mirrored into the merchant's own database — with one difference: **no password is set**. The owner is emailed a set-password link, so a merchant created and never claimed never becomes a usable account.

If the email already belongs to a user, that account is reused and made owner rather than a duplicate being created; they get a sign-in link instead of a password-reset one.

## Approval queue
`tenants.approval_status` is `pending` / `approved` / `rejected`, and **defaults to approved**. Every existing merchant was backfilled to approved and the column default matches, so deploying this changed nothing about signup.

Whether new signups wait for review is a *setting* (`platform_settings.require_merchant_approval`, default off), not a schema default. Making it a default would have silently gated every signup behind a queue nobody was watching yet. When the setting is off, the page says so — an empty queue otherwise reads as a broken page rather than as working correctly.

Rejection deactivates rather than deletes: a rejection may be reconsidered, and the record of what was applied for and why it was refused is worth more than the row it costs. A reason is required, because the applicant is told what it was.

## Suspension
`is_active` remains what every existing login check already reads, so flipping it is what actually suspends someone. The added columns record the story: reason, who did it, when, and an optional **grace window** during which the merchant keeps read access to export their data and settle up.

Reactivating clears all of it, so a previously suspended merchant does not carry a stale reason forever.

## Deletion
A two-call flow, deliberately. The console first fetches a **preview** — a per-table row count of exactly what would be destroyed — then requires the admin to **type the merchant's name** before the button enables.

"Delete merchant?" is a question nobody can answer well. "Delete 4,182 orders, 37 drivers and 1,204 customers?" is one they can, and a dialog you can click through without reading is not a confirmation.

The audit entry is written **before** the destructive step, not after. An entry written afterwards is one that never gets written if the delete throws halfway through — which is precisely the case where the record matters most. Deleting the tenant fires stancl's `TenantDeleted`, which drops the merchant's own database when tenancy is not single-database; that runs outside the transaction, because dropping a database is not transactional.

## Impersonation
The sharpest tool in the console. Five constraints, all deliberate:

1. **Read-only by default.** The token carries `impersonation:read_only`, and [BlockImpersonatedWrites](../../../../routeit-api/app/Http/Middleware/BlockImpersonatedWrites.php) refuses every non-GET request carrying it. Reproducing a bug almost never needs write access.
2. **Escalation is separate and named.** A write session requires passing `write` explicitly and produces its own audit entry, so "I looked" and "I changed something" are never the same record.
3. **Short-lived.** 30 minutes, enforced by the token's own `expires_at`. An impersonation token left open in a tab is a merchant account with nobody watching it.
4. **Visible.** `/auth/me` reports the impersonation, and the merchant dashboard renders a persistent, non-dismissible [banner](../../../components/common/ImpersonationBanner.tsx) naming the admin and counting down. A support session that cannot tell the person using it what it is would be worse than no support session at all.
5. **Audited at both ends.** Start and end both write to the platform audit log. A session with a start and no end is itself a signal.

Re-impersonating **replaces** the previous session rather than accumulating, so a forgotten tab cannot leave a second valid token behind after the visible one is ended.

### The middleware reads the bearer token directly
The obvious implementation — `$request->user()?->currentAccessToken()` — fails here, and fails *open*.

This middleware runs in the `api` group, which Laravel executes **before** route middleware, so `auth:sanctum` has not run and has not set the guard. `$request->user()` then falls back to the default guard, which this app configures as session-based `web`, and returns null for a bearer-token request. Every check would be skipped and the read-only marking would be decoration.

Resolving the token straight from the `Authorization` header removes the dependency on both middleware ordering and guard configuration.

### The handoff uses a URL fragment
The console opens the merchant dashboard with the token in the URL **fragment**, not a query string. Fragments are never sent to the server, so the token stays out of access logs, proxy logs, and `Referer` headers. [services/impersonation.ts](../../../services/impersonation.ts) consumes it at module load, before any component reads the session, and strips it from history immediately.

## Data & API
Service: [services/merchantLifecycle.ts](../../../services/merchantLifecycle.ts). Endpoints under `/platform/admin/merchants`, backed by `MerchantLifecycleService` and `ImpersonationService`.

## Account management
Internal notes and an assigned account owner live on the tenant row and are never shown to the merchant. Both are audited.
