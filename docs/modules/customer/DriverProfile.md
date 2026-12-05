# Customer driver profile

> Module: `customer` · Source: [views/tenant/customer/CustomerDriverProfileView.tsx](../../../views/tenant/customer/CustomerDriverProfileView.tsx) · Route `/customer/dashboard/drivers/:driverId` · Documented from current code

## Route(s)
- `/customer/dashboard/drivers/:driverId` — tenant customer dashboard (tenant subdomain). Guarded by `ActorGuard` with `allowedActors={['tenant_customer']}` and `loginPath="/customer/login"`, nested inside `CustomerDashboardLayout`. Registered in [App.tsx](../../../App.tsx) right after the `orders/:orderNumber` route. There is no sidebar entry — the page is reached only by tapping the driver shown on one of the customer's own orders.

## Purpose
A read-only profile a customer sees when they tap their delivery driver — so they know who is handling their delivery and what that driver is like. It shows the driver's photo, name, star rating + a ratings breakdown, headline stats (rating, completed deliveries, on-time rate, acceptance rate), recent customer reviews with their quick-tags, "member since", and the vehicle. Only privacy-safe fields are shown: a driver's personal contact channels, earnings, internal flags, and live location are never surfaced here, and reviewer names are shortened to a first name + initial.

## Layout & on-screen sections
Top to bottom, centered in a single readable column:

- **Header** — back arrow (returns to wherever the customer came from) and a "Driver profile" title.
- **Hero card** — large avatar, driver name, an inline star row with the average rating and review count (or a "New driver" hint when there are no ratings yet), a vehicle badge (icon + friendly label + plate), and a "Member since {month year}" line.
- **Stat tiles** — a four-up grid: Rating, Deliveries, On-time, Acceptance.
- **Ratings** — a headline average with a 5→1 star distribution bar chart; shows "No ratings yet" until the driver has been reviewed.
- **What customers said** — a list of recent reviews, each with its star score, the (shortened) reviewer name, date, the comment, and any quick-tag chips ("On time", "Friendly driver"…). Shows an encouraging empty line until the first written review lands.
- **Vehicle** — the driver's vehicle type, make/model/year/color, and plate when on file.
- A closing reassurance line that contact details stay private.

## Components used
Page-local helpers are inline (star row, stat tile, tag chip). Shared / cross-module:
- [ProfileAvatar](../../../components/common/ProfileAvatar.tsx) — driver avatar with initials fallback.
- `getVehicleIcon` / `getVehicleLabel` from [DriverHelpers](../../../views/dashboard/drivers/components/DriverHelpers.tsx) — vehicle iconography, shared with the merchant driver views so the vehicle reads identically.
- `resolveDriverAvatarUrl` from [services/drivers.ts](../../../services/drivers.ts) — resolves the relative `/storage/...` avatar path to the API host (same helper the order mappers use).

## Data & API
Consumed through [services/orders.ts](../../../services/orders.ts) (token-authorized).
- **Load profile** — `fetchCustomerDriverProfile(driverId)` → `GET /customer/drivers/{driverId}` → `CustomerDriverProfile` (`{ driver, reviews }`). Re-runs on mount and whenever `refreshKey` bumps (the retry button).
- The endpoint is **scoped server-side**: a customer may only view a driver they actually had an order with (matched by the same email/phone ownership check the order list uses). Unrelated drivers / cross-tenant ids are rejected, so the roster cannot be enumerated.
- The backend hand-picks customer-safe fields from the driver record + the delivery-review aggregates (`summaryForDriver`, `listForDriver`) and reduces reviewer names to "First L." before returning — no contact info, earnings, flags, tickets, home address, or live GPS leave the server.

## State & interactions
- **State:** `profile` (loaded payload), `loading`, `error`, `refreshKey` (forces a re-fetch from the error retry).
- **Driver id** comes from the order's driver subset (`driverInfo.id`), now threaded through `apiOrderToLocal` (list/cards) and `extractDriverInfo` (detail), and is the route param.
- **Entry points (all surfaces where the driver name+photo appear):** the My-orders table Driver cell and card grid ([DriverCell](../../../views/tenant/customer/orders/components/DriverCell.tsx)), the order-detail Driver card ([CustomerOrderDetailsView](../../../views/tenant/customer/CustomerOrderDetailsView.tsx)), and the post-delivery review modal ([CustomerOrderReviewModal](../../../views/tenant/customer/dialogs/CustomerOrderReviewModal.tsx)). Each becomes a clickable target when a driver is assigned; in the table the click `stopPropagation`s so it doesn't also open the order row, and the review modal closes itself before navigating. Unassigned orders ("Assigning…") stay inert.

## Empty, loading & error states
- **Loading** — a centered spinner with "Loading driver…".
- **Error / unavailable** — a "Couldn't load this driver" card with **Go back** + **Try again** (covers a failed fetch and a driver the customer isn't allowed to view).
- **No ratings** — the Ratings card shows "No ratings yet"; the reviews list shows an encouraging "be the first to rate" line.
- **Sparse vehicle / dates** — missing vehicle details collapse to "No details on file"; a missing join date shows "—".

## File map
```
views/tenant/customer/
  CustomerDriverProfileView.tsx     # this page (container + all sections)
  orderData.ts                      # CustomerOrder + re-exported CustomerDriverInfo (now carries driver id)
  orders/helpers.ts                 # apiOrderToLocal — maps driver id into driverInfo
  orders/components/DriverCell.tsx   # clickable driver cell (table + cards)
  orderDetails/
    types.ts                        # CustomerDriverInfo (now has id)
    helpers.ts                      # extractDriverInfo — maps driver id
  dialogs/CustomerOrderReviewModal.tsx # clickable driver recap → profile
services/orders.ts                  # CustomerDriverProfile type + fetchCustomerDriverProfile
```

## Notes
- **Wired to the real driver:** the profile reads the same backend driver record and review aggregates the merchant driver views use, so the rating, deliveries, on-time, and vehicle match what the merchant sees — minus the sensitive fields. Nothing here is mock.
- **Avatar provider consistency:** the avatar uses the same relative-`/storage` + `resolveDriverAvatarUrl` convention as every other avatar in the app (merchant roster, POD photos, order driver cell) — no parallel image source.
- **Privacy first:** the endpoint is the narrowest customer-safe slice — ownership-scoped, contact/earnings/flags/location stripped, reviewer names shortened. Keep new fields on this profile to that same bar.
