import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrandingTab } from './BrandingTab';
import {
  fetchWhitelabel,
  uploadWhitelabelFavicon,
  type WhitelabelSettings,
} from '../../../../services/whitelabel';
import { fetchMerchantSettings, type MerchantSettingsPayload } from '../../../../services/settings';

vi.mock('../../../../services/whitelabel', () => ({
  fetchWhitelabel: vi.fn(),
  saveWhitelabel: vi.fn(),
  resetWhitelabelColors: vi.fn(),
  claimDomain: vi.fn(),
  verifyDomain: vi.fn(),
  deleteDomain: vi.fn(),
  uploadWhitelabelFavicon: vi.fn(),
  deleteWhitelabelFavicon: vi.fn(),
  uploadWhitelabelHeroImage: vi.fn(),
  deleteWhitelabelHeroImage: vi.fn(),
  isDefaultBrandColor: (value: string | null | undefined, def: string) =>
    (value ?? '').trim().toLowerCase() === def.trim().toLowerCase(),
  domainStatusMeta: () => ({ label: 'Pending', cls: '', hint: '' }),
  ROUTEIT_PRIMARY_COLOR: '#2548AB',
}));

vi.mock('../../../../services/settings', () => ({
  fetchMerchantSettings: vi.fn(),
  resolveMerchantLogoUrl: (path: string | null | undefined) => path ?? null,
}));

vi.mock('../../../../services/planFeatures', () => ({
  useSessionPlan: () => ({ name: 'Growth' }),
}));

vi.mock('../../../../components/common/ToggleSwitch', () => ({ default: () => null }));
vi.mock('../../../../components/common/ConfirmDialog', () => ({ default: () => null }));

const settingsWith = (over: Partial<WhitelabelSettings>): WhitelabelSettings => ({
  portal_name: 'Clee Two Deliveries',
  primary_color: '#2548ab',
  accent_color: '#0e6b5c',
  favicon_url: null,
  hero_image_url: null,
  email_from_name: null,
  email_from_address: null,
  hide_routeit_branding: false,
  support_email: null,
  support_url: null,
  ...over,
});

const profilePayload = {
  tenant: { id: 't1', code: 'CLEE2', name: 'Clee Two', domain: 'clee2.routeit.live', is_active: true },
  profile: { business_name: 'Clee Two', logo_url: null },
  locations: [],
  auth_settings: {},
  map_settings: { map_provider: 'openstreetmap' },
} as unknown as MerchantSettingsPayload;

const mockState = (settings: WhitelabelSettings) => {
  vi.mocked(fetchWhitelabel).mockResolvedValue({
    enabled: true,
    source: 'plan',
    settings,
    defaults: settingsWith({}),
    domains: [],
  });
  vi.mocked(fetchMerchantSettings).mockResolvedValue(profilePayload);
};

describe('BrandingTab — simplified branding', () => {
  beforeEach(() => {
    vi.mocked(fetchWhitelabel).mockReset();
    vi.mocked(fetchMerchantSettings).mockReset();
    vi.mocked(uploadWhitelabelFavicon).mockReset();
  });

  it('has no portal name field — the business name is the portal name', async () => {
    mockState(settingsWith({}));
    render(<BrandingTab />);
    await screen.findByText('Live preview');
    expect(screen.queryByText('Portal name')).toBeNull();
    expect(screen.queryByText('Favicon URL')).toBeNull();
  });

  it('offers favicon and hero image uploads', async () => {
    mockState(settingsWith({}));
    render(<BrandingTab />);
    await screen.findByText('Live preview');
    expect(screen.getByLabelText('Upload a favicon')).toBeTruthy();
    expect(screen.getByLabelText('Upload a portal hero image')).toBeTruthy();
  });

  it('previews the business name from the profile, not a form field', async () => {
    mockState(settingsWith({ portal_name: 'Some Old Override' }));
    render(<BrandingTab />);
    const matches = await screen.findAllByText('Clee Two');
    expect(matches.length).toBeGreaterThan(0);
    expect(screen.queryByText('Some Old Override')).toBeNull();
  });

  it('shows the merchant’s own © line in the preview when Routeit branding is hidden', async () => {
    mockState(settingsWith({ hide_routeit_branding: true }));
    render(<BrandingTab />);
    const line = await screen.findByText(/All rights reserved\./);
    expect(line.textContent).toContain('Clee Two');
  });

  it('uploads a favicon straight away and refreshes the settings from the response', async () => {
    mockState(settingsWith({}));
    vi.mocked(uploadWhitelabelFavicon).mockResolvedValue({
      enabled: true,
      source: 'plan',
      settings: settingsWith({ favicon_url: 'https://api.example.com/storage/tenants/t1/branding/favicon.png' }),
    });
    render(<BrandingTab />);
    const input = await screen.findByLabelText('Upload a favicon');
    const file = new File(['icon'], 'favicon.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText('Favicon updated.')).toBeTruthy();
    expect(vi.mocked(uploadWhitelabelFavicon)).toHaveBeenCalledWith(file);
  });
});
