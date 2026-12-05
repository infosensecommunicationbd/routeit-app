import { describe, it, expect, beforeEach } from 'vitest';
import {
  applyTenantBranding,
  applyTenantDocumentTitle,
  isRouteitDefaultBrandColor,
  tenantPortalDisplayName,
} from './tenantBranding';
import type { TenantAuthConfig } from '../services/tenant';

const configWith = (branding: TenantAuthConfig['branding']): TenantAuthConfig => ({
  tenant_name: 'Claude EE Offers',
  tenant_domain: 'clee2.routeit.live',
  allow_phone_login: false,
  otp_enabled: false,
  otp_channels: [],
  branding,
});

const brandingWith = (over: Partial<NonNullable<TenantAuthConfig['branding']>>) => ({
  portal_name: 'Clee Two Deliveries',
  primary_color: '#2548ab',
  accent_color: '#0e6b5c',
  favicon_url: null,
  hero_image_url: null,
  hide_routeit_branding: false,
  support_email: null,
  support_url: null,
  ...over,
});

describe('isRouteitDefaultBrandColor', () => {
  it('treats the Routeit primary as default in any spelling', () => {
    expect(isRouteitDefaultBrandColor('#2548AB')).toBe(true);
    expect(isRouteitDefaultBrandColor('#2548ab')).toBe(true);
    expect(isRouteitDefaultBrandColor('2548ab')).toBe(true);
  });

  it('treats any other colour, and no colour, correctly', () => {
    expect(isRouteitDefaultBrandColor('#7c3aed')).toBe(false);
    expect(isRouteitDefaultBrandColor(null)).toBe(true);
    expect(isRouteitDefaultBrandColor(undefined)).toBe(true);
  });
});

describe('applyTenantBranding brand gradient', () => {
  beforeEach(() => {
    document.documentElement.style.removeProperty('--brand-gradient');
  });

  it('re-points the shared brand gradient at a custom brand colour', () => {
    applyTenantBranding(configWith(brandingWith({ primary_color: '#7c3aed' })));
    const gradient = document.documentElement.style.getPropertyValue('--brand-gradient');
    expect(gradient).toContain('linear-gradient');
    expect(gradient).toContain('#7c3aed');
  });

  it('leaves the platform gradient alone on the Routeit default colour', () => {
    applyTenantBranding(configWith(brandingWith({ primary_color: '#7c3aed' })));
    applyTenantBranding(configWith(brandingWith({ primary_color: '#2548AB' })));
    expect(document.documentElement.style.getPropertyValue('--brand-gradient')).toBe('');
  });

  it('clears the override when branding is absent', () => {
    applyTenantBranding(configWith(brandingWith({ primary_color: '#7c3aed' })));
    applyTenantBranding(null);
    expect(document.documentElement.style.getPropertyValue('--brand-gradient')).toBe('');
  });
});

describe('tenantPortalDisplayName / applyTenantDocumentTitle', () => {
  it('prefers the resolved portal name', () => {
    const config = configWith(brandingWith({}));
    expect(tenantPortalDisplayName(config)).toBe('Clee Two Deliveries');
  });

  it('falls back to the tenant name when there is no branding', () => {
    expect(tenantPortalDisplayName(configWith(null))).toBe('Claude EE Offers');
    expect(tenantPortalDisplayName(null)).toBeNull();
  });

  it('sets the browser tab title to the tenant name', () => {
    applyTenantDocumentTitle(configWith(brandingWith({})));
    expect(document.title).toBe('Clee Two Deliveries');
  });

  it('leaves the title alone when nothing has loaded', () => {
    document.title = 'Routeit | Delivery Dispatch, Tracking, and Route Optimization';
    applyTenantDocumentTitle(null);
    expect(document.title).toBe('Routeit | Delivery Dispatch, Tracking, and Route Optimization');
  });
});
