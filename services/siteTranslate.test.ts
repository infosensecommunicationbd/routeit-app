import { afterEach, describe, expect, it } from 'vitest';
import {
  SITE_LANGUAGES,
  SITE_LANGUAGE_CODES,
  isRtlLanguage,
  isSiteLanguage,
} from './siteTranslateLanguages';
import {
  googtransClearCookies,
  googtransValue,
  parseSavedSiteLanguage,
  resolveSiteLanguage,
  siteScopeForPath,
} from './siteTranslateScope';
import { SITE_TRANSLATE_ATTRIBUTE, isGoogleTranslationActive } from './siteTranslateState';
import { installTranslateGuard } from './siteTranslateGuard';

describe('language list', () => {
  it('offers the six menu languages, in order, each written in itself', () => {
    expect(SITE_LANGUAGES.map((language) => language.code)).toEqual(['en', 'es', 'fr', 'zh-CN', 'hi', 'ar']);
    expect(SITE_LANGUAGES.map((language) => language.native)).toEqual([
      'English',
      'Español',
      'Français',
      '中文 (简体)',
      'हिन्दी',
      'العربية',
    ]);
    expect(new Set(SITE_LANGUAGE_CODES).size).toBe(SITE_LANGUAGE_CODES.length);
  });

  it('recognises only offered languages', () => {
    expect(isSiteLanguage('ar')).toBe(true);
    expect(isSiteLanguage('zh-CN')).toBe(true);
    expect(isSiteLanguage('it')).toBe(false);
    expect(isSiteLanguage('de')).toBe(false);
    expect(isSiteLanguage(null)).toBe(false);
  });

  it('does not offer Khmer through Google: the driver portal has its own, written by hand', () => {
    expect(isSiteLanguage('km')).toBe(false);
    expect(SITE_LANGUAGE_CODES).not.toContain('km');
  });

  it('knows which language reads right to left', () => {
    expect(isRtlLanguage('ar')).toBe(true);
    expect(isRtlLanguage('fr')).toBe(false);
  });
});

describe('saved choice and cookie', () => {
  it('falls back to English for anything not offered', () => {
    expect(parseSavedSiteLanguage('fr')).toBe('fr');
    expect(parseSavedSiteLanguage('xx')).toBe('en');
    // A choice saved before the list changed is no longer offered.
    expect(parseSavedSiteLanguage('it')).toBe('en');
    expect(parseSavedSiteLanguage('km')).toBe('en');
    expect(parseSavedSiteLanguage(null)).toBe('en');
  });

  it('writes the Google cookie value as page language then target', () => {
    expect(googtransValue('ar')).toBe('/en/ar');
    expect(googtransValue('zh-CN')).toBe('/en/zh-CN');
  });

  it('clears the cookie on the host and its parent domains', () => {
    const cookies = googtransClearCookies('shop.routeit.live');
    expect(cookies.every((cookie) => cookie.startsWith('googtrans=;'))).toBe(true);
    expect(cookies.some((cookie) => cookie.endsWith('domain=.routeit.live'))).toBe(true);
    expect(googtransClearCookies('localhost')).toHaveLength(2);
  });
});

describe('scope rule', () => {
  it('classifies pages', () => {
    expect(siteScopeForPath('/')).toBe('public');
    expect(siteScopeForPath('/pricing')).toBe('public');
    expect(siteScopeForPath('/track/abc')).toBe('public');
    expect(siteScopeForPath('/help-center/support')).toBe('public');
    expect(siteScopeForPath('/driver/dashboard/earnings')).toBe('none');
    expect(siteScopeForPath('/driver/verify')).toBe('none');
    expect(siteScopeForPath('/driver/login')).toBe('none');
    expect(siteScopeForPath('/dashboard/orders')).toBe('none');
    expect(siteScopeForPath('/customer/dashboard')).toBe('none');
    expect(siteScopeForPath('/admin/merchants')).toBe('none');
    expect(siteScopeForPath('/dashboards-are-fun')).toBe('public');
  });

  it('applies the saved choice to public pages only', () => {
    expect(resolveSiteLanguage('/pricing', 'fr')).toBe('fr');
    expect(resolveSiteLanguage('/track/abc', 'ar')).toBe('ar');
    expect(resolveSiteLanguage('/dashboard', 'fr')).toBe('en');
    expect(resolveSiteLanguage('/customer/dashboard/orders', 'fr')).toBe('en');
    expect(resolveSiteLanguage('/login', 'fr')).toBe('en');
  });

  it('never machine-translates the driver portal, whatever is saved', () => {
    expect(resolveSiteLanguage('/driver/dashboard', 'fr')).toBe('en');
    expect(resolveSiteLanguage('/driver/dashboard/deliveries', 'ar')).toBe('en');
  });
});

describe('translation state', () => {
  afterEach(() => document.documentElement.removeAttribute(SITE_TRANSLATE_ATTRIBUTE));

  it('is active when the service marks the page or Google adds its class', () => {
    expect(isGoogleTranslationActive()).toBe(false);
    document.documentElement.setAttribute(SITE_TRANSLATE_ATTRIBUTE, 'fr');
    expect(isGoogleTranslationActive()).toBe(true);
    document.documentElement.removeAttribute(SITE_TRANSLATE_ATTRIBUTE);
    document.documentElement.classList.add('translated-ltr');
    expect(isGoogleTranslationActive()).toBe(true);
    document.documentElement.classList.remove('translated-ltr');
  });
});

describe('React guard', () => {
  it('tolerates a node whose parent changed', () => {
    installTranslateGuard();
    const parent = document.createElement('div');
    const stranger = document.createElement('span');
    expect(parent.removeChild(stranger)).toBe(stranger);
    const reference = document.createElement('i');
    const added = document.createElement('b');
    expect(parent.insertBefore(added, reference)).toBe(added);
    expect(added.parentNode).toBeNull();
    // Normal use still works.
    const child = parent.appendChild(document.createElement('p'));
    expect(parent.removeChild(child)).toBe(child);
    expect(child.parentNode).toBeNull();
  });
});
