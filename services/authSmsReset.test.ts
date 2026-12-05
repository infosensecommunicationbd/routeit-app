import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }));

vi.mock('./http', () => ({
  fetchWithDiagnostics: (...args: unknown[]) => fetchMock(...args),
  parseApiEnvelope: async () => ({ success: true, data: { message: 'ok' } }),
}));

import { requestTenantPasswordResetSms, verifyTenantPasswordResetSms } from './auth';

// Round 3, #50/#51: the customer and driver "forgot password" phone flow
// posted to the tenant-gated SMS endpoints WITHOUT the X-Tenant-Domain
// header, so the API refused with 404 "Invalid tenant" before any
// controller ran and no reset code was ever sent. These tests pin the
// header on both steps of the flow.
describe('tenant SMS password reset', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, status: 200 });
  });

  it('sends X-Tenant-Domain when requesting the reset code', async () => {
    await requestTenantPasswordResetSms('+8801711111111', 'acme.routeit.live');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/auth/tenant/forgot-password/sms');
    expect(init.headers['X-Tenant-Domain']).toBe('acme.routeit.live');
  });

  it('sends X-Tenant-Domain when verifying the reset code', async () => {
    await verifyTenantPasswordResetSms({
      phone: '+8801711111111',
      code: '123456',
      new_password: 'NewPass123!',
      tenantDomain: 'acme.routeit.live',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/auth/tenant/forgot-password/sms/verify');
    expect(init.headers['X-Tenant-Domain']).toBe('acme.routeit.live');
    // The domain travels as a header only — never in the JSON body.
    expect(JSON.parse(init.body)).not.toHaveProperty('tenantDomain');
  });
});
