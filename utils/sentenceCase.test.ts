import { describe, expect, it } from 'vitest';
import { toSentenceCase } from './sentenceCase';

describe('toSentenceCase', () => {
  it.each([
    ['Add Order', 'Add order'],
    ['SIGN IN', 'Sign in'],
    ['Saved. Now Add A Driver', 'Saved. Now add a driver'],
    ['  Two-Factor Authentication', '  Two-factor authentication'],
    ['12 orders', '12 orders'],
  ])('sentence-cases %j', (input, expected) => {
    expect(toSentenceCase(input)).toBe(expected);
  });

  it('does not capitalize text that continues a sentence', () => {
    expect(toSentenceCase(' Plans Only', true)).toBe(' plans only');
    expect(toSentenceCase(' left. Upgrade Now', true)).toBe(' left. Upgrade now');
  });

  it('keeps acronyms, brands, places and calendar words', () => {
    expect(toSentenceCase('Send An Sms Or Use The Api')).toBe('Send an SMS or use the API');
    expect(toSentenceCase('Sku Prefix')).toBe('SKU prefix');
    expect(toSentenceCase('PNG, JPG or SVG. Max 5MB.')).toBe('PNG, JPG or SVG. Max 5MB.');
    expect(toSentenceCase('Managed By Routeit On Google Maps')).toBe('Managed by Routeit on Google Maps');
    expect(toSentenceCase('Best For North America')).toBe('Best for North America');
    expect(toSentenceCase('Due Monday, Nov 30')).toBe('Due Monday, Nov 30');
    expect(toSentenceCase('You May Cancel')).toBe('You may cancel');
    expect(toSentenceCase('Renews May 2027')).toBe('Renews May 2027');
    expect(toSentenceCase('US$39.00 Per Month')).toBe('US$39.00 per month');
  });

  it('keeps plural acronyms', () => {
    expect(toSentenceCase('Order IDs And SLAs')).toBe('Order IDs and SLAs');
    expect(toSentenceCase('Arrival ETAs')).toBe('Arrival ETAs');
  });

  it('leaves web addresses exactly as written', () => {
    expect(toSentenceCase('https://hafr.routeit.live/customer/login')).toBe('https://hafr.routeit.live/customer/login');
    expect(toSentenceCase('hafr.routeit.live/driver/login')).toBe('hafr.routeit.live/driver/login');
    expect(toSentenceCase('Open http://127.0.0.1:8095/api/platform/Auth?x=AbC To Continue'))
      .toBe('Open http://127.0.0.1:8095/api/platform/Auth?x=AbC to continue');
    expect(toSentenceCase('Visit routeit.live. Then Sign In')).toBe('Visit routeit.live. Then sign in');
  });

  it('lowercases emails and carries the sentence on after them', () => {
    expect(toSentenceCase('Dana.QA@HarborFresh.test')).toBe('dana.qa@harborfresh.test');
    expect(toSentenceCase('Write To Support@Routeit.live For Help')).toBe('Write to support@routeit.live for help');
  });

  it('leaves codes exactly as written', () => {
    expect(toSentenceCase('Order #LOC-0004 Was Delivered')).toBe('Order #LOC-0004 was delivered');
    expect(toSentenceCase('#hafr-hfm-0001')).toBe('#hafr-hfm-0001');
    expect(toSentenceCase('Tenant 01M8YRJH59KAX0GTFKFV1B9DGK Not Found')).toBe('Tenant 01M8YRJH59KAX0GTFKFV1B9DGK not found');
    expect(toSentenceCase('Colour #2548AB')).toBe('Colour #2548AB');
    expect(toSentenceCase('Enable 2fa For B2b Accounts')).toBe('Enable 2FA for B2B accounts');
    expect(toSentenceCase('instant_payout')).toBe('instant_payout');
    expect(toSentenceCase('Ticket SUP-1002 Was Updated')).toBe('Ticket SUP-1002 was updated');
    expect(toSentenceCase('Trailing 30 Days, UTC.')).toBe('Trailing 30 days, UTC.');
  });

  it('shows the example after "e.g." as written', () => {
    expect(toSentenceCase('e.g. Jane Doe')).toBe('E.g. Jane Doe');
    expect(toSentenceCase('E.g. 350 5th Ave, New York')).toBe('E.g. 350 5th Ave, New York');
    expect(toSentenceCase('A Short Name, e.g. Acme Foods')).toBe('A short name, e.g. Acme Foods');
  });

  it('does not start a sentence after an abbreviation', () => {
    expect(toSentenceCase('Fees, Tips, etc. Are Included')).toBe('Fees, tips, etc. are included');
    expect(toSentenceCase('Flat Fee, i.e. One Price')).toBe('Flat fee, i.e. one price');
  });

  it('keeps the capital that opens a quoted label', () => {
    expect(toSentenceCase("Click 'Add product' to create your first one."))
      .toBe("Click 'Add product' to create your first one.");
    expect(toSentenceCase('Press “Save draft” To Keep It')).toBe('Press “Save draft” to keep it');
    expect(toSentenceCase("The Driver's Vehicle Isn't Verified")).toBe("The driver's vehicle isn't verified");
    expect(toSentenceCase('0 Results For “VQ Staff”')).toBe('0 results for “VQ Staff”');
  });

  it('keeps the pronoun "I" capital', () => {
    expect(toSentenceCase('Can I Manage Multiple Locations?')).toBe('Can I manage multiple locations?');
    expect(toSentenceCase("What If I'm Late")).toBe("What if I'm late");
    expect(toSentenceCase('A Flat Fee, i.e. One Price')).toBe('A flat fee, i.e. one price');
  });

  it('capitalizes the label after an add marker', () => {
    expect(toSentenceCase('+ Add New Category…')).toBe('+ Add new category…');
    expect(toSentenceCase('+ add variant')).toBe('+ Add variant');
  });

  it('returns text without letters untouched', () => {
    expect(toSentenceCase('12:30 — 14:00')).toBe('12:30 — 14:00');
    expect(toSentenceCase('')).toBe('');
  });
});
