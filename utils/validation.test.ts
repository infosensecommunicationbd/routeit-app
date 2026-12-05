import { describe, expect, it } from 'vitest';
import { isValidEmail, normalizeWebsiteUrl } from './validation';

describe('isValidEmail', () => {
  it.each([
    'driver@example.com',
    'user@example.com',
    'a@b.co',
  ])('accepts %j', (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each([
    '',
    'not-an-email',
    'missing@tld',
    'spaces in@address.com',
    '@no-local.com',
    'two@@at.com',
  ])('rejects %j', (email) => {
    expect(isValidEmail(email)).toBe(false);
  });
});

describe('normalizeWebsiteUrl', () => {
  it.each([
    ['example.com', 'https://example.com'],
    ['www.example.com/help', 'https://www.example.com/help'],
    ['  example.com  ', 'https://example.com'],
  ])('adds https:// to %j', (input, expected) => {
    expect(normalizeWebsiteUrl(input)).toBe(expected);
  });

  it.each([
    'https://example.com',
    'http://example.com',
    '//example.com',
    '',
    '   ',
  ])('leaves %j untouched', (input) => {
    expect(normalizeWebsiteUrl(input)).toBe(input.trim());
  });
});
