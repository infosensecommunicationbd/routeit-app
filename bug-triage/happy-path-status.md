# Happy Path — bug triage ledger

Canonical status record for the QA bug list in the **"Happy Path"** Google Doc:
https://docs.google.com/document/d/1eKQLCfOyhXW9e7jiP5VXmDImSS7DrSFI9UAXIj28e3U/edit

- **Last full audit:** 2026-07-11 (static code audit of `routeit` + `routeit-api`)
- **Doc tab covered:** "Happy Path" only. The doc has other tabs the Drive API can't reach — see "Untracked tabs" below.

---

## Protocol for the daily cron (read this first)

The Google Doc is the **human input**. This file is the **agent's memory** of what has already
been triaged. Each day the cron should:

1. `read_file_content` the Google Doc (fileId `1eKQLCfOyhXW9e7jiP5VXmDImSS7DrSFI9UAXIj28e3U`).
2. Parse every numbered item under each `# Section` heading.
3. **Match by normalized item text, NOT by number** (lowercase, collapse whitespace, strip
   trailing punctuation). Item numbers in the doc shift as items are added/removed, so numbers
   are unreliable keys; the verbatim text in the `Item` column below is the key.
4. Any doc item **not found** in this ledger = **NEW** → investigate + fix → then append a new
   row here with its status. Any doc item already present = **already triaged → ignore**.
5. Do **not** re-work rows already marked `FIXED` / `BY_DESIGN`. Rows marked `NOT_FIXED`,
   `PARTIAL`, or `INCONCLUSIVE` are open — see "Open items" for what's left.

Status tokens (grep-stable): `FIXED` · `NOT_FIXED` · `PARTIAL` · `INCONCLUSIVE` · `BY_DESIGN`

- **FIXED** — code demonstrably handles the reported case (usually with a comment/commit on point).
- **NOT_FIXED** — still reproduces in code, or the requested change was not made.
- **PARTIAL** — mitigated but not fully closed.
- **INCONCLUSIVE** — pure runtime/visual/infra behavior; not decidable from source. Needs a live check.
- **BY_DESIGN** — intentional product decision; not a defect to fix.

> Method caveat: the 2026-07-11 pass was a **static** audit (app not run). "FIXED" means the code
> addresses it; a handful carry runtime caveats noted inline.

---

## Scoreboard (2026-07-11)

| Status | Count |
|---|---|
| ✅ FIXED | 93 |
| ⚠️ PARTIAL | 4 |
| ❌ NOT_FIXED | 3 |
| ❓ INCONCLUSIVE | 6 |
| 🎯 BY_DESIGN | 1 |
| **Total** | **107** |

---

## Open items (everything not fully FIXED)

| Ref | Status | Item | What's left |
|---|---|---|---|
| M3 | PARTIAL | Printing showing error | Errors are caught gracefully, but save‑then‑print opens the popup after an `await`, losing user-gesture activation → browser can still block it. `views/dashboard/scanner/components/invoice/printing.ts` |
| M4 | NOT_FIXED | AI reply not configured / issue | Real Gemini integration but gated on client-side `VITE_GEMINI_API_KEY`; unset → prints "AI chat is not configured yet." Provision the key (and reconsider exposing a Gemini key client-side). `services/gemini.ts:21` |
| M6 | INCONCLUSIVE | Showing API Error | Likely a missing `VITE_ROUTEIT_API_BASE_URL` at deploy (services fall back to `http://routeit-api.test`). Verify deployed env. |
| M15 | INCONCLUSIVE | Dark-view overlap on multi-select | No fixed/absolute/sticky selection bar in code → no overlap mechanism found. Needs a screenshot to confirm/repro. |
| D11 | INCONCLUSIVE | Pinned locations sometimes inaccurate | Code has accuracy-hardening; geocoder precision needs live testing with known coordinates. |
| S1 | PARTIAL | Cannot sign up without email | Phone-only + OTP works for customer/driver; merchant/platform signup still requires email by design (it's the verifier). |
| S3 | INCONCLUSIVE | Verification email deliverability (temp-mail) | Infra/ESP reputation (prod uses Resend). Test live per provider. |
| S4 | INCONCLUSIVE | Routeit slow to load | No route-level code-splitting in `App.tsx` → likely big eager bundle. Needs profiling. |
| S5 | NOT_FIXED | Can't copy password before revealing | Only a show/hide eye toggle exists; no copy button, and browsers block copy from a masked field. `views/auth/components/AuthPasswordInput.tsx:74` |
| O13 | FIXED | Cash (COD) can exceed order total | Closed 2026-09-06 with HP3-150. Over-collecting still warns (the driver hands back change — ordinary); collecting LESS now blocks the step, because no partial-payment field exists anywhere so the shortfall was unrecorded revenue. |
| O22 | INCONCLUSIVE | Marked menu disables scroll wheel | No `onWheel`/scroll-lock handler found. Need which dropdown + a repro. |
| C12 | NOT_FIXED | Merchants shouldn't change customer passwords | Direct password-set retained intentionally as "admin override"; reset-email flow added alongside. **Product decision needed** — keep or remove. `CustomerController.php:187` |
| CM5 | BY_DESIGN | Can't add merchant products as customer | Customer storefront is a courier/delivery-request flow; no catalog picker by design. |
| CM8 | PARTIAL | Takeaway looks like a delivery | Takeaway/pickup distinction added, but customer still sees merchant-voiced copy ("Deliver to the customer"). Needs a customer-voiced copy pass on the shared `FulfillmentModeChooser`. |

Notable ✅ caveats (fixed, but watch at runtime): **M13** notifications only fan out to ops-scope
roles (owner/admin/ops/dispatcher); **D4** phone-signup verify needs an active OTP channel
(WhatsApp/Telegram transports dormant pending API creds); **P2** dashboard profile page hardcodes
`America/New_York` initial timezone.

---

## Full ledger

### Merchant module
| # | Status | Item |
|---|---|---|
| M1 | ✅ FIXED | In the merchant module the map is not responding |
| M2 | ✅ FIXED | Newly created driver not showing, I have to find it |
| M3 | ⚠️ PARTIAL | Printing showing error |
| M4 | ❌ NOT_FIXED | AI reply not configured yet or having issue |
| M5 | ✅ FIXED | Location not adding when added using the pinned map |
| M6 | ❓ INCONCLUSIVE | Showing API Error |
| M7 | ✅ FIXED | Add-order customer picker: doesn't show all customers, flashes then closes |
| M8 | ✅ FIXED | If a list fits in the page, don't use the scroll wheel on it (Driver page) |
| M9 | ✅ FIXED | Adding a driver location shows different data in different places |
| M10 | ✅ FIXED | No notification on driver profile edit data being saved |
| M11 | ✅ FIXED | Configure payment method page does not exist |
| M12 | ✅ FIXED | Every action column has no column name and action buttons have gaps |
| M13 | ✅ FIXED | Not getting any notification for anything |
| M14 | ✅ FIXED | Order added from customer module doesn't show until merchant refresh |
| M15 | ❓ INCONCLUSIVE | Design overlap when multiple items selected in a list page dark view |

### Driver module
| # | Status | Item |
|---|---|---|
| D1 | ✅ FIXED | A guide would've been a help |
| D2 | ✅ FIXED | Error on dispatch chat |
| D3 | ✅ FIXED | Driver name capitalization issue |
| D4 | ✅ FIXED | Email driver sign up requires verification but phone sign up does not |
| D5 | ✅ FIXED | All driver ratings are 100 percent on new driver profiles |
| D6 | ✅ FIXED | Country code not selectable from driver profile |
| D7 | ✅ FIXED | Emergency contact vanishes upon saving; appears upon reload |
| D8 | ✅ FIXED | Does not show "Unsaved changes" notification for phone number input |
| D9 | ✅ FIXED | No error saving phone number without country code (and it doesn't save) |
| D10 | ✅ FIXED | Cannot edit driver address manually after pinning through map |
| D11 | ❓ INCONCLUSIVE | Pinned locations appear inaccurately sometimes |
| D12 | ✅ FIXED | After reloading, saved address changes erase some of the data |
| D13 | ✅ FIXED | Does not show "Unsaved data" notification for address dropdown inputs |
| D14 | ✅ FIXED | Marked driver address inputs don't save (vanish upon page reload) |
| D15 | ✅ FIXED | Marked text barely visible in dark mode |
| D16 | ✅ FIXED | "Navigate to pickup" map doesn't load |
| D17 | ✅ FIXED | After sending approval, no confirmation message |
| D18 | ✅ FIXED | Pinned-map button not working, can't gather location |

### Sign Up
| # | Status | Item |
|---|---|---|
| S1 | ⚠️ PARTIAL | Cannot sign up without an email address |
| S2 | ✅ FIXED | Cannot resend account verification email more than once |
| S3 | ❓ INCONCLUSIVE | Verification email not received with one temp-mail service but another works |
| S4 | ❓ INCONCLUSIVE | Routeit taking too much time to load |
| S5 | ❌ NOT_FIXED | Can't copy the password until the eye button reveals it |

### Profile
| # | Status | Item |
|---|---|---|
| P1 | ✅ FIXED | Profile photo zoom skews photo |
| P2 | ✅ FIXED | The time zone needs to be set based on location |

### Landing page
| # | Status | Item |
|---|---|---|
| L1 | ✅ FIXED | Clicking "Profile" on the landing page loads the dashboard, not the profile |

### Inventory
| # | Status | Item |
|---|---|---|
| I1 | ✅ FIXED | Automated SKU + SKU-prefix setup for large-volume product input |
| I2 | ✅ FIXED | Barcode input with a scanner device or image scan |

### Orders
| # | Status | Item |
|---|---|---|
| O1 | ✅ FIXED | Manual weight override removes auto weight; add a way to set it auto again |
| O2 | ✅ FIXED | Switching to the weight tab resets the dimension inputs |
| O3 | ✅ FIXED | Show the total amount of order on the payment page |
| O4 | ✅ FIXED | Mention delivery fee on the calculation |
| O5 | ✅ FIXED | Cannot assign orders to drivers from orders page list |
| O6 | ✅ FIXED | Imported orders through CSV disappear after orders page reload |
| O7 | ✅ FIXED | Order page map preview does not show fully |
| O8 | ✅ FIXED | List view shows wrong distance and ETA |
| O9 | ✅ FIXED | Product variants cannot be added on orders |
| O10 | ✅ FIXED | Move the "Show Map" button to the left of the previous button |
| O11 | ✅ FIXED | The delivery route map is way too small |
| O12 | ✅ FIXED | Delivery fee appears lower on duplicated orders |
| O13 | ✅ FIXED | Cash amount can be set to more than the order total |
| O14 | ✅ FIXED | Cash amount to be paid disappears after creating the order |
| O15 | ✅ FIXED | Include the cash amount to be paid on the summary page for COD |
| O16 | ✅ FIXED | Order total not changing if delivery type is changed |
| O17 | ✅ FIXED | ETA/distance on order list view doesn't match order details page |
| O18 | ✅ FIXED | Active order's ETA and distance info disappeared |
| O19 | ✅ FIXED | ETA is wrong in the deliveries page |
| O20 | ✅ FIXED | Order update dates are wrong |
| O21 | ✅ FIXED | Mark "On the way" not available in the deliveries page |
| O22 | ❓ INCONCLUSIVE | Clicking on the marked menu disables the scroll wheel |
| O23 | ✅ FIXED | Make driver phone numbers mandatory (only that shows on deliveries page) |
| O24 | ✅ FIXED | Country code dropdown cutoff in the driver edit page |
| O25 | ✅ FIXED | Cannot update vehicle photos |
| O26 | ✅ FIXED | Save changes button disabled after uploading driver profile picture |

### Settings
| # | Status | Item |
|---|---|---|
| ST1 | ✅ FIXED | 2 MB is too small for an image |
| ST2 | ✅ FIXED | Add function to crop company image |
| ST3 | ✅ FIXED | Company logo failed to fetch for some logos and not others |
| ST4 | ✅ FIXED | Cannot change prefix |
| ST5 | ✅ FIXED | Location should update based on pin location |
| ST6 | ✅ FIXED | "Create Location" needs phone+name but not marked mandatory / no error |
| ST7 | ✅ FIXED | Days are scrambled |
| ST8 | ✅ FIXED | Cannot edit working hours; saving broke the page permanently |
| ST9 | ✅ FIXED | "0"s are permanent in distance-based pricing |
| ST10 | ✅ FIXED | Preview calculated fee wrong for the flat rate |
| ST11 | ✅ FIXED | Need to understand the marked delivery rates (labeling/UX) |
| ST12 | ✅ FIXED | This customer banner text is wrong |
| ST13 | ✅ FIXED | The customer banner does not update |
| ST14 | ✅ FIXED | Per-dollar amount should be adjustable |

### Customer (merchant-side)
| # | Status | Item |
|---|---|---|
| C1 | ✅ FIXED | Updating address resets other unsaved profile edits |
| C2 | ✅ FIXED | Cannot find street input field, but it says street is required |
| C3 | ✅ FIXED | Customers can opt in for promotional emails without adding an email |
| C4 | ✅ FIXED | Cannot edit pinned address manually; edits break the field |
| C5 | ✅ FIXED | Import-CSV interface differs for orders vs customers page |
| C6 | ✅ FIXED | Total 33 customers but only shows 25 |
| C7 | ✅ FIXED | Cannot see a driver's review notes; only star rating visible |
| C8 | ✅ FIXED | Cannot view order-specific reviews, only driver review |
| C9 | ✅ FIXED | No notification when a new customer is created |
| C10 | ✅ FIXED | Unverified customers listed on merchant customer list (now badged/filterable) |
| C11 | ✅ FIXED | No way to notify a merchant-created customer to set a password |
| C12 | ❌ NOT_FIXED | Merchants should not be able to change customer passwords (kept as admin override) |

### Customer module (customer-facing)
| # | Status | Item |
|---|---|---|
| CM1 | ✅ FIXED | Phone doesn't need verification for customers, but email does |
| CM2 | ✅ FIXED | First-order creation marked even though I made no order |
| CM3 | ✅ FIXED | Walk-in customer orders show up as newly created customer orders |
| CM4 | ✅ FIXED | Can rate the driver multiple times |
| CM5 | 🎯 BY_DESIGN | Cannot add merchant-listed products on an order as a customer |
| CM6 | ✅ FIXED | Customers can make up products via manual product input (prices now zeroed) |
| CM7 | ✅ FIXED | Order creation keeps switching between map-view and map-hide mode |
| CM8 | ⚠️ PARTIAL | Takeaway orders look like the customer is making a delivery |
| CM9 | ✅ FIXED | Customers do not get notified for any customer or merchant action |
| CM10 | ✅ FIXED | Customer order deletion should be disabled when order is picked up |
| CM11 | ✅ FIXED | No option for customers to cancel an order before pickup |
| CM12 | ✅ FIXED | Changing the profile image causes glitches |

---

## Happy Path (2) — driver module deep pass (2026-09-05)

Source: the **"Happy Path (2)"** PDF (41 numbered items, driver module). Items 1-18 are the same
list as D1-D18 above and were **re-verified against current code**, not trusted from the 2026-07-11
static pass. Items 19-41 are new. Refs below are `HP2-n` matching the PDF's own numbering.

| Ref | Status | Item | Note |
|---|---|---|---|
| HP2-1 | FIXED | A guide would've been a help | Checklist existed; added a real first-run `GuidedTour` on the driver dashboard + "Take the tour" replay |
| HP2-2 | FIXED | Error on dispatch chat | App code was correct; cause is schema drift — added an idempotent migration that force-drops a surviving `conversations_order_id_unique` |
| HP2-3..11 | FIXED | Name case, signup parity, new-driver stats, country code, emergency contact, unsaved-phone, phone error, manual address edit | Re-verified; already correct |
| HP2-11 | INCONCLUSIVE | Pinned locations appear inaccurately sometimes | Pin coords round-trip unrounded; drift is the reverse-geocode **label** picking a nearby POI. Needs a lat/lng + expected-address pair from QA |
| HP2-12 | FIXED | Reloading erases saved address data | Root cause: `LocationSelect` mount effect snapped the country back and nulled state/city on every hydrate |
| HP2-13 | FIXED | No "Unsaved data" for address dropdowns | Same effect fired a spurious `onChange` on load, so the badge showed before any edit |
| HP2-14 | FIXED | Address inputs don't save | Data always persisted server-side; it was destroyed client-side by HP2-12 |
| HP2-15..18 | FIXED | Dark-mode text, navigate-to-pickup, approval confirmation, pinned-map button | Re-verified; already correct |
| HP2-16 | PARTIAL | Navigate to pickup — map doesn't load | Driver code sound. Unshipped providers (mapbox/here/baidu) now fall back to OpenStreetMap instead of a dead card; the screenshot's blue pane is **ocean coordinates in test data** — re-pin those addresses |
| HP2-19 | FIXED | Proof-by-image missing on delivery | Merchant order-detail "Mark delivered" now routes through the shared `MarkDeliveredModal`; bulk keeps the action behind an explicit "no photo is captured" confirmation |
| HP2-20 | FIXED | Where is the driver cut calculated? | Backend now emits `driver_share_percent`; both captions read it instead of a hardcoded "80%", plus an explainer that tips are 100% the driver's. **Open product question: no merchant-facing control to change the share exists** |
| HP2-21..27 | FIXED | Cancelled≠failed, white space, table slider, table failed rows, dispatch recipient, elapsed time, payout notifications | HP2-25 gained a "Dispatcher" role chip on the thread header |
| HP2-28 | FIXED | Payout approval locked the driver's pages | Not caused by payouts: a swallowed `/driver/me` failure let a stale unlocked session flip to locked with no reason. Lock verdict now derives only from a successful fetch; deleting the last payout account while unverified is blocked |
| HP2-29..39 | FIXED | Onboarding to-do list, "Brand" label, insurance marks, resubmit button, vehicle fields, bank verify, Active/Assigned, Orders vs Deliveries, vehicle photos | HP2-30 also fixed on merchant driver detail + the Flutter driver app |
| HP2-35 | FIXED | Can't revert to verified vehicle info | New `drivers.vehicle_approved_snapshot` + a "Restore approved details" action |
| HP2-40 | FIXED | Deleting documents keeps full access | `verified_at` master switch no longer bypasses the documents / vehicle-photo requirements |
| HP2-41 | FIXED | Drivers should set themselves online/offline | Toggle lifted into a shared hook + control, now in the layout header and Availability settings; new `drivers.manual_offline_at` stops a background heartbeat ending a break |

**Scoreboard (2026-09-05, second pass):** 41 of 41 addressed in code.

### Second pass — the three items left open on the first pass

| Ref | Status | What was actually wrong |
|---|---|---|
| HP2-20 | FIXED | The 80% share is now merchant-configurable on `tenants.dispatch_settings.driver_share_percent` (no migration — the JSON column existed), resolved through one `DriverOrderService::sharePercentFor()` so the displayed take and the ledger row cannot disagree. Making it configurable exposed a latent bug: fee components were recomputed live for ALREADY-DELIVERED orders, so a rate change would have retroactively rewritten past deliveries. Completed deliveries now read their stored ledger cents and the rate stamped on the row. Locked by `DriverShareRateImmutabilityTest`. |
| HP2-16 | FIXED | Not a map bug. `0,0` — Null Island, in the Gulf of Guinea — passed every `!== null` coordinate check in the codebase, so a failed geocode was treated as a real location: maps centred on open sea, and `haversineKm` billed distance fees for the resulting Atlantic-crossing legs. One shared validity predicate per side (`utils/coordinates.ts`, `ValidatesCoordinates`), applied at read AND write, plus an `UsableCoordinate` validation rule so it is rejected at the door. |
| HP2-11 | FIXED | Not a coordinate bug — a labelling one. The pin round-tripped exactly; the reverse geocode returned a nearby POI, so the text disagreed with the pin. Reverse lookup now asks the address layer at zoom 18 (house number / building / road over amenity / shop), the pin stays the source of truth, and a label landing >150 m away says so instead of silently substituting. |

**Worst thing found in the second pass:** in `AutoDispatchService::haversine()`, an order at `0,0` put every real driver ~5,000 km away, and a driver whose own GPS also read `0,0` measured **exactly 0 km and won the assignment outright** — two broken records looked like a perfect match. The same distance fed `resolveZoneName`, so such an order was also priced into the wrong distance zone. Two `AutoDispatchAssignTest` cases had been passing *because* the old code trusted Null Island; their fixtures now use a real origin.

**Still needs a human, not code**
- Test orders that already hold ocean coordinates need re-pinning. The app is now honest about them (they read as "no location" rather than a blue sea) but cannot invent the right address.
- ~~The driver app has no phone country-code picker~~ — built 2026-09-06 (see below).

### Driver app (`routeit_driver_app`) parity — 2026-09-05
Ported so the app and web agree: self-serve online/offline (the app could only display presence), new-driver stats showing "—" not a fabricated 100%, restore-approved-vehicle-details, profile re-read after document changes so a re-lock shows, the dispatcher role chip, an order-age badge, and the hardcoded 80% replaced by `driver_share_percent` everywhere. Fixed on the way: the dashboard "Failed" tile was counting cancelled runs, and a dismissed onboarding checklist never returned if the driver regressed.

**Full-parity pass (2026-09-06).** Product decision: the app must be the same as the web. Profile: searchable dial-code picker (name / ISO2 / dial code) with the web's missing-country-code error, and country → state → city selects + postal code, both fed from the same public `/countries` `/states` `/cities` endpoints with the web's cache discipline. The address port deliberately does not repeat the `LocationSelect` hydrate bug. Delivery detail: multi-stop run sheet (batched orders previously showed only the final stop), proof-of-delivery read-back, item pricing, delivery type. Dashboard: guided tour. Surface-by-surface audit found every other web screen already present and routed. Only deliberate omission: CSV export on order history (~½ day, low value on a phone).

---

## Happy Path (3) — 2026-09-06

Items reported after the driver deep pass. **These were found by QA in areas the
2026-09-05 pass had marked FIXED**, so they are logged with what the earlier
claim actually missed rather than as fresh regressions.

| Ref | Status | Item | Note |
|---|---|---|---|
| HP3-148 | FIXED | Verification status tooltip can be slightly cut off | The Unverified badge's tooltip was absolutely positioned inside a data-table cell, so the row's overflow clipped it. New portalled `components/common/HoverTooltip.tsx` renders at fixed coordinates off `document.body` and flips above the anchor when short of room. |
| HP3-149 | FIXED | Vehicle photos cannot be removed | **Corrects HP2-29..39, which claimed vehicle photos were done.** The backend `DELETE /drivers/{id}/documents/{docId}` and the `deleteDriverDocumentAsMerchant` client BOTH already existed — only the merchant UI never got a control, so the capability was unreachable. The driver's own `VehicleTab` had its delete all along, which is likely why the merchant gap went unnoticed. Added a remove button on `MerchantPhotoTile` behind a ConfirmDialog that spells out how it differs from Rejected. |
| HP3-150 | FIXED | Editing an order's product quantity doesn't re-adjust the COD amount; an unpaid amount is still possible | Two causes. (1) `useEditOrderPrefill` marked `codAmountDirty` for **every** stored `cod_amount` — which a COD order always has — so the live auto-sync was disabled on every edit and the collect amount stayed on the pre-edit figure. Now only an amount that actually disagrees with the order total is pinned. (2) A short amount was a deliberate warning-not-block; reversed, because nothing on an order records a partial payment, so the gap was lost revenue. |

**Lesson for future passes:** HP2-29..39 rolled eleven items into one FIXED row with no
per-item evidence. A capability whose API exists but has no UI reads as "implemented" to a
code search and as broken to a user. Verify from the surface the merchant actually touches,
and give each item its own row.

---

## Untracked tabs

The Drive API only exposes the doc's first/active tab ("Happy Path"). Any other tabs in the doc are
**not** covered by this ledger. To include them, paste their text or split each tab into its own
Google Doc, then re-run the audit and append their sections here.

## Changelog
- **2026-07-11** — Initial full audit of the "Happy Path" tab (107 items): 93 FIXED, 4 PARTIAL, 3 NOT_FIXED, 6 INCONCLUSIVE, 1 BY_DESIGN.
- **2026-07-11** — no new items
- **2026-07-11** — no new items
- **2026-09-05** — Happy Path (2) driver pass: 41 items re-audited (1-18 re-verified, 19-41 new) → 39 FIXED, 1 PARTIAL, 1 INCONCLUSIVE.
- **2026-09-05** — Second pass closed the last three (HP2-11/16/20) and synced the Flutter driver app. All 41 addressed in code.
- **2026-09-06** — Driver app brought to full parity with the web driver module (profile pickers, multi-stop run sheet, POD read-back, guided tour).
- **2026-09-06** — Happy Path (3): HP3-148/149/150 fixed. HP3-149 corrects an over-broad FIXED claim in HP2-29..39 (delete API existed, merchant UI did not). O13 closed.
