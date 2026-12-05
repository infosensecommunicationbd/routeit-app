# Trust and safety (escalations, blocklist, data requests)

> Module: `admin` · Routes `/admin/escalations`, `/admin/blocklist`, `/admin/data-requests` · Documented from current code

## Route(s)
All under [AdminLayout](../../../views/admin/AdminLayout.tsx), `ActorGuard allowedActors={['platform_admin']}`.

| Page | Route | Permission | Source |
| --- | --- | --- | --- |
| Escalations | `/admin/escalations` | `platform.merchants.view` | [AdminEscalationsView.tsx](../../../views/admin/AdminEscalationsView.tsx) |
| Blocklist | `/admin/blocklist` | view / `platform.merchants.suspend` to change | [AdminBlocklistView.tsx](../../../views/admin/AdminBlocklistView.tsx) |
| Data requests | `/admin/data-requests` | `platform.support.view` / `.manage` | [AdminDataRequestsView.tsx](../../../views/admin/AdminDataRequestsView.tsx) |

## Escalations — deliberately read-only
Refunds and driver verification are settled inside each merchant, and that is correct for the ordinary case. What has never existed is the layer above: a refund a merchant and customer disagree about, or a driver working for two merchants whose documents one of them rejected.

**The platform surfaces; it does not override.** There is no approve button here. A platform admin silently reversing a merchant's refund decision is a support escalation, not a click — it needs a conversation this console cannot have. Acting still happens in the merchant's own dashboard.

Two things the queue is built around:

- **Origin is a column.** A customer-initiated refund the merchant has not actioned is the row that escalates; a merchant-initiated one is just a refund. They look identical without the distinction.
- **Sorted oldest first.** A queue is worked from the end that has been waiting longest. Each row shows how many days it has been sitting.

Verification is split into two lists rather than one, because a pending vehicle and an unverified payout destination are different problems: one stops the driver driving, the other stops them being paid.

**Account numbers are masked** to their last four digits. The console needs to tell two accounts apart, which four digits do; the rest is a payout credential with no reason to leave the merchant's database.

Same guarded fan-out as the metrics service — one unreachable merchant is skipped and counted, not allowed to blank the queue during the incident it exists for.

## Blocklist — and it actually blocks
Four rule types, checked on **every** signup path (merchant, customer, driver). A blocklist covering one of three routes covers none of them.

| Type | Matches |
| --- | --- |
| `email` | One exact address |
| `domain` | Every address at a domain — the rule that actually stops a disposable-mailbox wave, because the addresses are endless and the domain is not |
| `phone` | One number, normalised to digits so formatting cannot evade it |
| `ip` | One address |

Values are normalised on write (lower-cased, trimmed; phones stripped to digits) so the check is an exact indexed comparison rather than a set of tolerant ones. `+1 (555) 010-0000` and `+15550100000` are the same number, and a rule catching only one spelling catches nothing.

**Failure direction matters.** The lookup is cached for a minute and, if the blocklist cannot be read at all, it **fails open** — an outage for everyone is a worse outcome than a few unblocked signups. The rejection message never names which identifier matched, because that turns the blocklist into a probe for what is on it.

Blocks can expire, and an expired rule releases itself with nothing having to sweep it. The list distinguishes **Blocking / Expired / Disabled** — showing only "active" would make an expired rule look live.

A reason is required. A block with no reason is one nobody can safely remove six months later.

## Data requests
Access, export, deletion, and correction requests, each with a **30-day statutory clock** stamped on arrival.

A correction to the phase plan is worth recording: `/delete-account` is a public *information* page (Google Play and Apple both require a signed-out URL explaining deletion), and in-app deletion already works through `DELETE /account`. Neither was collecting anything. What never existed — and what this is for — is handling a request from someone who **cannot sign in**, or a data *export* request.

The intake at `POST /platform/data-requests` is therefore **unauthenticated on purpose**, throttled to 3 per hour, and **never reveals whether an account exists** for the address. A form that answers "no account found" is an account-enumeration oracle.

The queue sorts by deadline, not arrival — a request three days out and one three weeks out are different jobs. Overdue rows are tinted and counted in a banner. A resolution note is required when rejecting: the requester is entitled to know why.

`days_remaining` is null once a request is resolved. A countdown on a closed request is noise.

## Why the queue outlives the account
`data_requests` is central and deliberately survives the account it concerns. The record that a deletion was requested and completed is the *evidence* the deletion happened — storing it inside the data being deleted would destroy it at exactly the wrong moment.

## Data & API
Service: [services/trustSafety.ts](../../../services/trustSafety.ts). Endpoints under `/platform/admin/safety`, plus the public intake. Every blocklist and data-request write is audited.
