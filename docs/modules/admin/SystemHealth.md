# System health

> Module: `admin` · Source: [views/admin/AdminHealthView.tsx](../../../views/admin/AdminHealthView.tsx) · Route `/admin/health` · Documented from current code

## Route(s)
- `/admin/health` — apex admin panel inside [AdminLayout](../../../views/admin/AdminLayout.tsx); `ActorGuard allowedActors={['platform_admin']}`. The API requires `platform.health.view`.

## Purpose
What is quietly broken right now. Four checks the console previously had no way to run:

1. **Merchant databases** — which merchants answer a trivial query and which do not. This is also the explanation behind any "could not be reached" notice on the dashboard or analytics pages.
2. **Schema drift** — merchant databases missing migrations that exist on disk. A merchant provisioned mid-deploy, or one whose migration run failed partway, otherwise surfaces much later as a support ticket about that merchant's orders behaving strangely.
3. **Background jobs** — queue depth, failure count, and the five most recent failures.
4. **Cache** — a real write-then-read round trip. The dashboard and analytics pages rest on a five-minute cache; if it is not writable, every request recomputes a full fan-out.

## Layout & on-screen sections
1. **Page header** with an overall status chip and a `Re-check` button.
2. **Four check cards**, each a status dot, a title, a one-line summary, and the detail rows for anything wrong.
3. **Footer line** naming the tenancy mode and the check timestamp.

Status is a word as well as a colour — `Healthy`, `Needs attention`, `Critical` — because colour alone is not a status. Unreachable databases and schema drift are `critical` (merchant data is missing or wrong); failed jobs are `warning` (the system still serves requests while somebody looks).

### Not applicable is stated, not faked
Under single-database tenancy every merchant shares one schema, so drift cannot occur. The drift card says exactly that rather than showing a green all-clear that would mean nothing. The same applies to job counts on a queue driver with no job table: they come back as "not tracked", never as `0`, which would read as a healthy empty queue.

## Components used
- [AdminPageHeader](../../../views/admin/components/AdminPageHeader.tsx), [InlineLoader](../../../components/common/InlineLoader.tsx)
- **Local**: `Check` (the status card).

## Data & API
Service: [services/platformMetrics.ts](../../../services/platformMetrics.ts).

- `GET /platform/admin/metrics/health` — `fetchSystemHealth`.

**Deliberately uncached, unlike every other metrics endpoint.** A health page whose numbers are five minutes old is worse than no health page during the incident it exists for.

Server-side, `PlatformHealthService` reaches each merchant through `TenantContext::run`, which is what makes the check meaningful in both tenancy modes — a bare `$tenant->run()` throws under single-database tenancy, and every merchant would report unreachable.

## State & interactions
- `data` / `loading` / `error`. `Re-check` re-runs every check.
- No polling and no auto-refresh: the checks visit every merchant database, so repeating them on a timer would add load to a system somebody is already investigating.

## Empty, loading & error states
- **Loading** — full-card `InlineLoader`.
- **Error** — rose banner with `Retry`. A failure here means the health endpoint itself is unreachable, which is its own signal.
