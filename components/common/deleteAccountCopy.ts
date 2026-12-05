/**
 * Single source for the delete-account explanation shown in every
 * delete-account dialog (customer, driver, merchant). The wording mirrors
 * what the API actually does — purge personal data across workspaces, keep
 * anonymised order history with the store — so keep it in sync with the
 * backend if the purge scope changes.
 */
export const DELETE_ACCOUNT_WARNING =
  'This permanently deletes your account and personal data — profile, saved addresses, payment methods, documents and devices — across every workspace. Order history stays with the store for its records, no longer linked to your account. This can\'t be undone.';
