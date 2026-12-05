# Bug-triage decisions needed

Items that need a product/UX call before any code changes. The daily triage cron
appends `## [OPEN]` blocks here; the `/triage-review` command walks them so you can
pick an option (your answer IS the decision), then it executes and flips them to
`[DONE]`.

Entry format:
```
## [OPEN] <YYYYMMDD>-<n> — <short title>
- Source: <ledger ref, or doc section + item text>
- Type: decision
- What: <what it is and why it needs a decision>
- Recommendation: <recommended option>
- Options: (A) … [recommended]; (B) …; (C) …
- Files: <file refs>
- Added: <UTC date>
```

---

## [OPEN] 20260711-D1 — Should merchants be able to set customer passwords?
- Source: ledger C12 (Customer merchant-side) — "Merchants should not be able to change customer passwords"
- Type: decision
- What: Merchants can directly set a customer's password (on create and edit), retained intentionally as an "admin override". QA asked to remove it; a merchant-triggered reset-email flow (C11) already exists as the alternative. Needs your call.
- Recommendation: Remove the direct password-set UI + API and rely on the reset-email flow for account handoff.
- Options: (A) Remove direct password-set, keep only reset-email [recommended]; (B) Keep the admin override as-is; (C) Keep it but gate behind a confirmation + audit-log entry.
- Files: routeit-api Customers/Http/Controllers/CustomerController.php:187-190; views/dashboard/customers/editPage/components/PasswordResetSection.tsx:50-69; editPage/useCustomerEdit.ts:164-179
- Added: 2026-07-11

## [OPEN] 20260711-D2 — How should the AI reply be powered (Gemini key exposure)?
- Source: ledger M4 (Merchant module) — "AI reply not configured yet or having issue"
- Type: decision
- What: The AI reply feature is a real Gemini integration but is gated on a client-side `VITE_GEMINI_API_KEY`; when unset it shows "AI chat is not configured yet." Enabling it as-is means shipping a Gemini key in the client bundle — a security concern. Needs a decision on how to power it.
- Recommendation: Proxy Gemini through the backend (routeit-api) so the key stays server-side, instead of a client-exposed `VITE_` key.
- Options: (A) Add a backend proxy endpoint, keep the key server-side [recommended]; (B) Provision `VITE_GEMINI_API_KEY` client-side (accept the exposure) for now; (C) Hide/disable the AI reply UI until a backend proxy exists.
- Files: services/gemini.ts:21-50; views/dashboard/support/SupportView.tsx:244-259
- Added: 2026-07-11
