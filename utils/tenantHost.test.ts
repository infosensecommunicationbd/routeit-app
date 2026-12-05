import { describe, expect, it } from 'vitest';
import {
  getTenantDomainFromHost,
  getTenantSlug,
  isTenantSubdomainHost,
} from './tenantHost';

describe('getTenantDomainFromHost', () => {
  it('returns the full host for a tenant subdomain', () => {
    expect(getTenantDomainFromHost('clee2.routeit.live')).toBe('clee2.routeit.live');
  });

  it('is case-insensitive', () => {
    expect(getTenantDomainFromHost('CLEE2.RouteIt.LIVE')).toBe('clee2.routeit.live');
  });

  it.each(['routeit.live', 'www.routeit.live', 'localhost', '127.0.0.1', ''])(
    'returns null for the reserved host %j',
    (host) => {
      expect(getTenantDomainFromHost(host)).toBeNull();
    },
  );

  it.each(['routeit-main.vercel.app', 'routeit-staging.vercel.app', 'routeit-two.vercel.app'])(
    'returns null for the platform preview host %j',
    (host) => {
      expect(getTenantDomainFromHost(host)).toBeNull();
    },
  );

  it('returns a merchant custom domain as its own tenant address', () => {
    expect(getTenantDomainFromHost('orders.theirbrand.com')).toBe('orders.theirbrand.com');
    expect(getTenantDomainFromHost('Portal.Acme.com')).toBe('portal.acme.com');
  });

  it('maps a local subdomain onto the root domain', () => {
    expect(getTenantDomainFromHost('my-shop.localhost')).toBe('my-shop.routeit.live');
  });
});

describe('tenant helpers', () => {
  it('isTenantSubdomainHost agrees with the domain lookup', () => {
    expect(isTenantSubdomainHost('clee.routeit.live')).toBe(true);
    expect(isTenantSubdomainHost('orders.theirbrand.com')).toBe(true);
    expect(isTenantSubdomainHost('routeit.live')).toBe(false);
  });

  it('getTenantSlug strips the root domain', () => {
    expect(getTenantSlug('clee2.routeit.live')).toBe('clee2');
  });

  it('getTenantSlug returns a custom domain whole', () => {
    expect(getTenantSlug('orders.theirbrand.com')).toBe('orders.theirbrand.com');
  });

  it('getTenantSlug falls back to "merchant" off-tenant', () => {
    expect(getTenantSlug('routeit.live')).toBe('merchant');
  });
});
