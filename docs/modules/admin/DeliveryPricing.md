# Admin delivery pricing

> Module: `admin` · Route `/admin/delivery-pricing` · Documented from current code

## Route(s)
- `/admin/delivery-pricing` — admin apex (the `/admin/*` tree), platform-admin only.

## Purpose
Platform-admin screen for setting the **default delivery pricing** every merchant inherits. Whatever the platform sets here is the baseline rate or tier a merchant gets until they set their own value in their delivery-fee settings — a merchant's own setting always wins, and where they haven't set one the platform default applies.

This is where the platform tunes the out-of-the-box delivery economics so a new merchant has sensible rates on day one without configuring anything, while still being free to override any of it later.

## Layout & on-screen sections
The page uses the same delivery-pricing editor merchants see under Settings → Delivery rates, so the controls and their meaning match one-to-one. The platform admin can set:

- **Per-type rates** — a base rate for each delivery type.
- **Distance pricing** — distance-based pricing (e.g. a per-distance rate and any included distance).
- **Zones** — zone-based pricing for configured delivery areas.
- **Weight and size tiers** — the tiers that price an order by its package weight or size.
- **Surcharges** — any add-on charges layered on top of the base rate.

A live preview reflects the chosen defaults as they're edited, the same way the merchant editor previews a fee.

## Empty, loading & error states
- **Loading** — the editor waits for the current defaults to load before it can be edited.
- **Saving** — a confirmation appears once the defaults are saved; merchants pick up the new defaults wherever they haven't set their own value.

## Notes
- **Inheritance, not lock-in.** These are defaults, not fixed prices. A merchant can override any rate or tier from their own delivery-fee settings; the platform default only fills in the gaps they leave.
- All visible strings follow sentence case per project convention.
