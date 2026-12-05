/**
 * The company facts shown on the public legal pages. Every value here is
 * already stated elsewhere in the product (the platform invoice issuer
 * defaults in the API's `BillingIdentityService`, the previous terms of
 * service, and `data/supportContact.ts`). Change a fact here only.
 */
export const LEGAL_COMPANY_NAME = 'Routeit';
export const LEGAL_TRADE_NAME = 'Routeit';
export const LEGAL_ADDRESS = '123 Example Street, Suite 100, Anytown, CA 00000, United States';
export const LEGAL_PHONE_DISPLAY = '+1 (555) 000-0000';
export const LEGAL_PHONE_HREF = 'tel:+15550000000';

/** "Last updated" date shown on every legal document edited on this pass. */
export const LEGAL_LAST_UPDATED = '4 December 2026';

/** Period already promised on the public deletion page. */
export const DELETION_RESPONSE_DAYS = 30;

/**
 * Open decisions, rendered verbatim in square brackets so they can never be
 * mistaken for final wording. Each one is listed in the launch report.
 */
export const PLACEHOLDERS = {
  arbitration: '[arbitration provider, venue and rules to be confirmed]',
  liabilityCap: '[liability cap wording to be confirmed]',
  subscriptionRefunds: '[subscription refund policy to be confirmed]',
  retention: '[retention periods to be confirmed]',
} as const;
