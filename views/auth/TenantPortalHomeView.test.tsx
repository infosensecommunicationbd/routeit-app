import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TenantPortalHomeView from './TenantPortalHomeView';
import { fetchTenantAuthConfig, type TenantAuthConfig } from '../../services/tenant';

vi.mock('../../services/tenant', () => ({
  fetchTenantAuthConfig: vi.fn(),
}));

vi.mock('../../services/settings', () => ({
  resolveMerchantLogoUrl: () => null,
}));

const configWith = (branding: TenantAuthConfig['branding']): TenantAuthConfig => ({
  tenant_name: 'Claude EE Offers',
  tenant_domain: 'clee2.routeit.live',
  allow_phone_login: false,
  otp_enabled: false,
  otp_channels: [],
  logo_url: null,
  branding,
});

const brandingWith = (over: Partial<NonNullable<TenantAuthConfig['branding']>>) => ({
  portal_name: 'Clee Two Deliveries',
  primary_color: '#7c3aed',
  accent_color: '#0e6b5c',
  favicon_url: null,
  hero_image_url: null,
  hide_routeit_branding: false,
  support_email: null,
  support_url: null,
  ...over,
});

const renderHome = () =>
  render(
    <MemoryRouter>
      <TenantPortalHomeView />
    </MemoryRouter>,
  );

describe('TenantPortalHomeView white-label footer', () => {
  beforeEach(() => {
    vi.mocked(fetchTenantAuthConfig).mockReset();
  });

  it('shows "Powered by Routeit" when the merchant has not hidden it', async () => {
    vi.mocked(fetchTenantAuthConfig).mockResolvedValue(configWith(brandingWith({})));
    renderHome();
    expect(await screen.findByText('Powered by')).toBeTruthy();
    expect(screen.getByText('Routeit')).toBeTruthy();
  });

  it('drops the Routeit line and shows the merchant’s own © line when branding is hidden', async () => {
    vi.mocked(fetchTenantAuthConfig).mockResolvedValue(
      configWith(brandingWith({ hide_routeit_branding: true })),
    );
    renderHome();
    const copyright = await screen.findByText(/All rights reserved\./);
    expect(copyright.textContent).toContain('Clee Two Deliveries');
    expect(screen.queryByText('Powered by')).toBeNull();
  });

  it('presents the portal name in the header and the browser tab', async () => {
    vi.mocked(fetchTenantAuthConfig).mockResolvedValue(
      configWith(brandingWith({ hide_routeit_branding: true })),
    );
    renderHome();
    expect(await screen.findAllByText('Clee Two Deliveries')).not.toHaveLength(0);
    expect(document.title).toBe('Clee Two Deliveries');
  });

  it('links the merchant’s support page when one is set', async () => {
    vi.mocked(fetchTenantAuthConfig).mockResolvedValue(
      configWith(
        brandingWith({
          hide_routeit_branding: true,
          support_url: 'https://help.cleetwo.example.com',
        }),
      ),
    );
    renderHome();
    const link = await screen.findByText('Contact Clee Two Deliveries');
    expect(link.closest('a')?.getAttribute('href')).toBe('https://help.cleetwo.example.com');
  });

  it('shows the merchant’s hero image as the card banner when one is set', async () => {
    vi.mocked(fetchTenantAuthConfig).mockResolvedValue(
      configWith(brandingWith({ hero_image_url: 'https://cdn.example.com/hero.jpg' })),
    );
    renderHome();
    const banner = await screen.findByAltText('Clee Two Deliveries');
    expect(banner.tagName).toBe('IMG');
    expect(banner.getAttribute('src')).toBe('https://cdn.example.com/hero.jpg');
  });

  it('renders no banner image when the merchant has no hero image', async () => {
    vi.mocked(fetchTenantAuthConfig).mockResolvedValue(configWith(brandingWith({})));
    renderHome();
    await screen.findByText('Powered by');
    expect(document.querySelector('img[src*="hero"]')).toBeNull();
  });

  it('falls back to a mailto support link when only an email is set', async () => {
    vi.mocked(fetchTenantAuthConfig).mockResolvedValue(
      configWith(brandingWith({ support_email: 'support@cleetwo.example.com' })),
    );
    renderHome();
    const link = await screen.findByText(/Contact/);
    expect(link.closest('a')?.getAttribute('href')).toBe('mailto:support@cleetwo.example.com');
  });
});
