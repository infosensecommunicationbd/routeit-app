import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fetchMock, envelopeMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  envelopeMock: vi.fn(),
}));

vi.mock('./http', () => ({
  fetchWithDiagnostics: (...args: unknown[]) => fetchMock(...args),
  parseApiEnvelope: (...args: unknown[]) => envelopeMock(...args),
}));

import {
  AuthError,
  completeForcedPasswordChange,
  forcedPasswordChangeRedirect,
  FORCED_PASSWORD_CHANGE_ROUTE,
} from './auth';

// Temporary-password completion, web side: when login returns the
// must-change state, the challenge token it carries can ONLY call
// PUT /auth/password. These tests pin the exchange's request shape (the
// challenge credential and tenant domain travel explicitly — there is no
// stored session yet to source them from) and the portal guard's
// redirect matrix.
describe('completeForcedPasswordChange', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    envelopeMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, status: 200 });
    envelopeMock.mockResolvedValue({
      success: true,
      data: {
        token: 'full-session-token',
        user: { id: 7, name: 'Driver One', must_change_password: false },
        role: 'driver',
        tenant: { id: 't1', name: 'Acme', domain: 'acme.routeit.live' },
      },
    });
  });

  it('PUTs to /auth/password with the challenge token as the bearer credential', async () => {
    const payload = await completeForcedPasswordChange(
      'challenge-token-123',
      {
        current_password: 'Temp1234',
        password: 'MyOwnPass1!',
        password_confirmation: 'MyOwnPass1!',
      },
      'acme.routeit.live',
    );

    expect(payload.token).toBe('full-session-token');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/auth/password');
    expect(init.method).toBe('PUT');
    expect(init.headers.Authorization).toBe('Bearer challenge-token-123');
    expect(init.headers['X-Tenant-Domain']).toBe('acme.routeit.live');
    expect(JSON.parse(init.body)).toEqual({
      current_password: 'Temp1234',
      password: 'MyOwnPass1!',
      password_confirmation: 'MyOwnPass1!',
    });
  });

  it('surfaces API failures as a typed AuthError carrying the error code', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403 });
    envelopeMock.mockResolvedValue({
      success: false,
      message: 'Your temporary password has expired.',
      error_code: 'temp_password_expired',
      data: {},
    });

    await expect(
      completeForcedPasswordChange(
        'challenge-token-123',
        { current_password: 'Temp1234', password: 'MyOwnPass1!', password_confirmation: 'MyOwnPass1!' },
        'acme.routeit.live',
      ),
    ).rejects.toMatchObject({ name: 'AuthError', code: 'temp_password_expired' });
    await expect(
      completeForcedPasswordChange(
        'challenge-token-123',
        { current_password: 'Temp1234', password: 'MyOwnPass1!', password_confirmation: 'MyOwnPass1!' },
        'acme.routeit.live',
      ),
    ).rejects.toBeInstanceOf(AuthError);
  });
});

describe('forcedPasswordChangeRedirect (driver portal guard)', () => {
  const tempUser = { id: 7, name: 'Driver One', must_change_password: true };
  const settledUser = { id: 7, name: 'Driver One', must_change_password: false };

  it('confines a temporary-password holder to the Security settings tab', () => {
    expect(forcedPasswordChangeRedirect(tempUser, '/driver/dashboard')).toBe(FORCED_PASSWORD_CHANGE_ROUTE);
    expect(forcedPasswordChangeRedirect(tempUser, '/driver/dashboard/deliveries')).toBe(FORCED_PASSWORD_CHANGE_ROUTE);
    expect(forcedPasswordChangeRedirect(tempUser, '/driver/dashboard/earnings')).toBe(FORCED_PASSWORD_CHANGE_ROUTE);
    expect(FORCED_PASSWORD_CHANGE_ROUTE).toBe('/driver/dashboard/settings?tab=security');
  });

  it('lets the settings area itself render (it hosts the change form)', () => {
    expect(forcedPasswordChangeRedirect(tempUser, '/driver/dashboard/settings')).toBeNull();
  });

  it('imposes nothing once the password has been changed', () => {
    expect(forcedPasswordChangeRedirect(settledUser, '/driver/dashboard')).toBeNull();
    expect(forcedPasswordChangeRedirect(settledUser, '/driver/dashboard/deliveries')).toBeNull();
  });

  it('imposes nothing without a session user', () => {
    expect(forcedPasswordChangeRedirect(null, '/driver/dashboard')).toBeNull();
    expect(forcedPasswordChangeRedirect(undefined, '/driver/dashboard')).toBeNull();
  });
});
