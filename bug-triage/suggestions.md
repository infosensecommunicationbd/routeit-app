# Bug-triage suggestions

Actionable improvements proposed for the Routeit bug backlog. The daily triage cron
appends `## [OPEN]` blocks here; the `/triage-review` command walks them so you can
approve/skip/reject each, then it flips them to `[DONE]` after shipping.

Entry format:
```
## [OPEN] <YYYYMMDD>-<n> — <short title>
- Source: <ledger ref, or doc section + item text>
- Type: suggestion
- What: <what it is and why it wasn't auto-fixed>
- Recommendation: <recommended approach>
- Files: <file refs>
- Added: <UTC date>
```

---

## [OPEN] 20260711-1 — Copy password without revealing it
- Source: ledger S5 (Sign Up) — "Can't copy the password until the eye button reveals it"
- Type: suggestion
- What: The password field only has a show/hide eye toggle. Browsers block copy from a masked `type="password"`, so users must reveal the value to copy it. Not a defect per se — it needs a new control.
- Recommendation: Add a copy-to-clipboard button beside the eye toggle in `AuthPasswordInput` that copies the underlying value via `navigator.clipboard.writeText` without revealing it; show a brief "Copied" confirmation. Sentence-case, `aria-label="Copy password"`.
- Files: views/auth/components/AuthPasswordInput.tsx (~:74)
- Added: 2026-07-11

## [OPEN] 20260711-2 — Cap COD amount at the order total
- Source: ledger O13 (Orders) — "Cash amount can be set to more than the order total"
- Type: suggestion
- What: A COD amount above the order total only shows an amber warning; there's no hard cap, so it can still be submitted. Left for review because "block vs allow overpayment (tips/change)" is partly a product choice.
- Recommendation: Block submit (or clamp on blur) when `codAmount > orderTotalDue`, keeping the existing warning as the message. Confirm with product whether overpayment should ever be allowed before hard-blocking.
- Files: views/dashboard/orders/advancedCreate/components/OptionsStep.tsx:313; advancedCreate/hooks/useOrderSubmit.ts (~:158-177)
- Added: 2026-07-11

## [OPEN] 20260711-3 — Customer-voiced copy for takeaway/delivery chooser
- Source: ledger CM8 (Customer module) — "Takeaway orders look like the customer is making a delivery"
- Type: suggestion
- What: The customer create-order modal reuses the merchant's `FulfillmentModeChooser` copy ("Deliver to the customer", "assign a driver to deliver"), which reads as arranging a delivery rather than placing an order. Needs a customer-voiced copy pass (wording judgment).
- Recommendation: Add customer-voiced labels/subtitles when the chooser renders in the customer modal (e.g. "Get it delivered" / "Pick it up yourself") via a prop or variant, without changing the merchant copy. Sentence-case.
- Files: views/dashboard/orders/components/FulfillmentModeChooser.tsx:44-74; views/tenant/customer/dialogs/CustomerCreateOrderModal.tsx:1164
- Added: 2026-07-11

## [OPEN] 20260711-4 — Print popup can be browser-blocked (save-then-print)
- Source: ledger M3 (Merchant module) — "Printing showing error"
- Type: suggestion
- What: Save-then-print flows open the print popup *after* an `await`, losing user-gesture activation, so browsers can block it ("Print window was blocked"). Errors are handled gracefully, but the block still occurs.
- Recommendation: Open the print window synchronously on the click (before the await) and write content once the async save resolves; or print before saving. Keep the friendly blocked-popup toast as the fallback.
- Files: views/dashboard/scanner/components/invoice/printing.ts:235; scanner/components/shippingLabel/printing.ts:116; scanner/.../CreateInvoice.tsx:283; orders/main/useOrderActions.ts:421
- Added: 2026-07-11
