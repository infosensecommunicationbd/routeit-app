# Marketing content (blog, legal documents, features, pricing)

> Module: `admin` · Routes `/admin/blog`, `/admin/legal` · Documented from current code

## Route(s)
| Page | Route | Permission | Source |
| --- | --- | --- | --- |
| Blog | `/admin/blog` | `platform.content.view` / `.manage` | [AdminBlogView.tsx](../../../views/admin/AdminBlogView.tsx) |
| Legal documents | `/admin/legal` | `platform.content.view` / `.manage` | [AdminLegalView.tsx](../../../views/admin/AdminLegalView.tsx) |

## Purpose
The help centre has been DB-backed and admin-editable for a while. Nothing else was: the blog rendered from a checked-in array, the feature catalogue was a 356-line `.tsx` file, and terms and privacy were hardcoded JSX. **Every wording change was a pull request and a deploy.**

## The fallback contract
All four content tables ship **empty**, and every public reader falls back to the content already in the code.

- `GET /platform/content/posts` → `{ posts: [] }` → the blog keeps its built-in articles
- `GET /platform/content/legal/{slug}` → `{ document: null }` → the page keeps its built-in copy
- `GET /platform/content/features` → `{ features: [] }`
- `GET /platform/content/pricing` → `{ plans: [] }` → the pricing page keeps its built-in tiers

Verified: all four return **200 with empty results**, not errors. That contract is what makes this deployable without a content migration — on the day it ships the public site is byte-for-byte what it was before, and it changes only when an admin publishes something.

The public fetchers in [services/marketingContent.ts](../../../services/marketingContent.ts) also swallow their own errors and resolve to the fallback. A marketing page going blank over a failed API call would be a worse outcome than slightly stale copy.

## Blog
Markdown body, rendered through the same [Markdown](../../../components/common/Markdown.tsx) component the help centre uses — one renderer, both surfaces.

Three states that look alike in a list are shown apart: **Draft**, **Scheduled**, **Live**. Scheduling is just a future `published_at` — the public query filters on `published_at <= now`, so nothing has to run for a post to appear.

Publishing without a date stamps one automatically. Leaving it null would make the post published-but-invisible, since the public query requires a date that has arrived.

SEO fields fall back at **render** time, not write time, so fixing a title fixes the meta description too instead of leaving a stale copy behind.

Deleting is a soft delete: a URL that has been shared should 404 rather than resurrect if the slug is reused.

## Legal documents — versioned and immutable
**There is no update-body endpoint, deliberately.** A published legal document is immutable; a new version is a new row. Editing one in place destroys the answer to *"what did this say when the user agreed to it"*, which is the only reason to version them at all.

Three states, kept distinct:

| State | Meaning |
| --- | --- |
| **In force** | Published, and its effective date has arrived |
| **Announced** | Published, effective date still in the future |
| **Draft** | Not published |

A version that is published but not yet effective is deliberately **not** served publicly. Announcing a change ahead of time is the normal way to do it, and serving it early would make the announcement *be* the change.

`legal_acceptances` records who accepted which exact version, keyed on the document row rather than the slug — the evidence is worthless unless it points at the exact text agreed to. A version with acceptances **cannot be unpublished**; the API refuses and says to publish a new version instead.

`POST /platform/content/legal/{slug}/accept` records an acceptance for any authenticated actor. It is deliberately *not* wired into signup — forcing a new consent step into the signup flow is a product decision, not a side effect of adding the table.

## Pricing — the loop finally closes
`GET /platform/content/pricing` reads the **plan catalogue** built in phase three. This is what fixes the problem the billing phase opened with: the landing page sold three tiers, the console assumed four with prices nothing charged, and the API returned a free-form `plan.tier` string that nothing wrote.

One catalogue now answers all three. [PricingOverviewSection](../../../components/landing/PricingOverviewSection.tsx) maps catalogue plans onto the shape it already rendered, so the markup is untouched by where the data came from.

Only **switch** features appear as highlights — limits are excluded. "3 drivers" on a pricing page reads as a restriction; the comparison table is the place for that detail.

## Feature catalogue
Replaces `data/featureCatalog.tsx`. `icon` stores a **name** the frontend maps to a component, never markup — storing SVG would let an editor put script into a page served to every visitor.

## Data & API
Service: [services/marketingContent.ts](../../../services/marketingContent.ts); hooks in [useMarketingContent.ts](../../../components/landing/useMarketingContent.ts). Admin endpoints under `/platform/admin/content`, public reads under `/platform/content`. Every write is audited.

Unlike the help centre — which is generated from developer docs and therefore runs through a sanitizer before publication — this content is authored directly by an admin, so there is nothing to strip. The rule it does keep is that nothing rendered unescaped accepts markup.
