# Platform configuration (flags, releases, templates, settings)

> Module: `admin` · Routes `/admin/feature-flags`, `/admin/releases`, `/admin/notification-templates`, `/admin/settings` · Documented from current code

Four console pages over one API surface. Two of them are the missing front end for services that shipped months ago and had no reach at all.

## Route(s)
All under [AdminLayout](../../../views/admin/AdminLayout.tsx), `ActorGuard allowedActors={['platform_admin']}`.

| Page | Route | Permission | Source |
| --- | --- | --- | --- |
| Feature flags | `/admin/feature-flags` | `platform.flags.manage` | [AdminFeatureFlagsView.tsx](../../../views/admin/AdminFeatureFlagsView.tsx) |
| App releases | `/admin/releases` | `platform.releases.manage` | [AdminReleasesView.tsx](../../../views/admin/AdminReleasesView.tsx) |
| Notification templates | `/admin/notification-templates` | `platform.settings.view` / `.manage` | [AdminNotificationTemplatesView.tsx](../../../views/admin/AdminNotificationTemplatesView.tsx) |
| Settings | `/admin/settings` | `platform.settings.view` / `.manage` | [AdminPlatformSettingsView.tsx](../../../views/admin/AdminPlatformSettingsView.tsx) |

## Feature flags
The model, the service, and the `(tenant override ?? global ?? false)` resolution have shipped since May and drive the mobile apps. The only way to flip one was SQL — which meant nobody flipped one. **A flag you cannot reach is a branch that never gets used.**

Flags are grouped by name, because a flag is one concept with a global value and any number of per-merchant overrides. A flat list would read as several unrelated flags that happen to share a name.

Two things the UI is careful to say:

- **Removing an override is not switching it off.** It falls back to the global value. The confirmation message distinguishes the two, because in a list they look identical.
- **Deleting the global row means the flag resolves to off**, not that it disappears from app behaviour.

Flag names are constrained to lowercase, digits, and underscores. App code reads the key literally, and a flag whose name varies by capitalisation is a flag that silently does not apply.

## App releases
The chunked upload endpoint and the version-check integration shipped; publishing was a post-build script with no way to see, withdraw, or set a force-update floor.

**Withdrawing actually withdraws.** `AppRelease::latestFor()` — which version-check and the public download endpoint both resolve through — now filters on `is_published`. Without that change the console's Withdraw button would have set a column nothing read, which is worse than not having the button.

**The forced-update floor moved from static config into the database.** It was `config('mobile.version.*.minimum_required')`, so raising it meant an env edit and a redeploy. It now lives in `app_update_policies`, one row per app — a property of the app, not of any build, so it survives the release it was set from being deleted. `MobileAppController::versionCheck` translates the build number an admin sets into the version name the client compares against, and leaves the config floor alone when no matching release exists rather than guessing a version string.

**What is live on Google Play is recorded by hand.** The Play Console upload is manual, so nothing told a store build that a newer version existed. The "Google Play releases" card (one per app) records the rolled-out version name and build number, an optional listing URL (the per-app default is the app's real Play listing) and what's new, on the same `app_update_policies` row. A store build asks the version check with `channel=store` and its own build number; it is told to update when it is older than the recorded build, and forced to when it is below the floor above. In the apps, Google Play's own in-app update runs first wherever it can (nothing to record for that); the recorded release drives the fallback prompt and its "what's new" text, and opens the listing. **After every Play rollout, record the build here**, or store builds that cannot use Google Play's own check are never told.

Download counts increment atomically on the public download endpoint.

## Notification templates
A grid of event × channel per audience. A cell reads **Default** or **Custom**.

**An absent row is not an error — it means "use the built-in copy."** The table ships empty and every notification behaves exactly as it does today until somebody deliberately overrides one. An editor that had to be filled in before anything sent would have been a migration that broke every notification on the platform.

"Revert to default" deletes the row; the notification keeps sending, with the built-in wording.

Variables are a declared list per audience rather than free text, shown as a click-to-append palette. A variable nothing substitutes renders as literal `{{ braces }}` in a customer's inbox.

## Settings
Toggles save the moment they are flipped; free text saves on an explicit button. A switch that needs a separate Save is a switch people leave half-flipped — and for maintenance mode that means believing the site is down when it is not. Text is different: saving per keystroke would write half a sentence.

| Setting | What it actually does |
| --- | --- |
| Maintenance mode | Apps and portals show a message instead of failing however a half-available backend fails |
| Signups open | Merchant registration is refused with a 503. Existing merchants unaffected |
| Require approval | New signups land in the [approval queue](./MerchantLifecycle.md) instead of operating immediately |
| Announcement banner | Message, severity, and an expiry that removes it without a cron |
| Default plan | The plan a new signup lands on. Null means no plan, which entitlements treat as unrestricted |

Every one of these is wired into the flow it claims to control. `signups_open` is checked in `PlatformAuthController::register` before validation, so a closed platform gives one clear answer rather than a field-level complaint about a form nobody can submit.

The **Require approval** toggle is the UI for a column added in phase four that previously had no way to turn on.

## Progress tracker access
The tracker's write endpoints were public. Reading stays public — the page reveals only build status — but `PUT` and `DELETE` now require a platform admin with `platform.settings.manage`. Anyone who found the endpoint could previously rewrite the roadmap; throttling limited the rate of that, not the possibility.

[services/progressReport.ts](../../../services/progressReport.ts) now sends the console's bearer token on both write calls.

## Data & API
Service: [services/platformConfig.ts](../../../services/platformConfig.ts). Endpoints under `/platform/admin/{feature-flags,releases,notification-templates,settings}`. Every write is audited.
