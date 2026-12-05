import { describe, expect, it } from 'vitest';
import { AUTH_ERROR_CODES, describeAuthError } from './authValidation';

// Temporary-password completion: the two new login failure modes the API
// can return for merchant-created accounts. The copy is user-locked — the
// driver must be told to go back to their merchant, since neither state
// can be resolved from the login page itself.
describe('temporary password error copy', () => {
  it('exposes the new codes with the backend snake_case values', () => {
    expect(AUTH_ERROR_CODES.PASSWORD_NOT_SET).toBe('password_not_set');
    expect(AUTH_ERROR_CODES.TEMP_PASSWORD_EXPIRED).toBe('temp_password_expired');
  });

  it('tells a never-activated account to ask the merchant for a temporary password', () => {
    expect(describeAuthError(AUTH_ERROR_CODES.PASSWORD_NOT_SET)).toBe(
      "This account hasn't been activated yet. Ask your merchant for a temporary password.",
    );
  });

  it('tells an expired temporary password holder to ask for a re-issue', () => {
    expect(describeAuthError(AUTH_ERROR_CODES.TEMP_PASSWORD_EXPIRED)).toBe(
      'Your temporary password has expired. Ask your merchant to re-issue one.',
    );
  });

  it('prefers the new copy over a server-provided fallback message', () => {
    expect(describeAuthError('temp_password_expired', 'Some server message')).toBe(
      'Your temporary password has expired. Ask your merchant to re-issue one.',
    );
    expect(describeAuthError('password_not_set', 'Some server message')).toBe(
      "This account hasn't been activated yet. Ask your merchant for a temporary password.",
    );
  });
});
