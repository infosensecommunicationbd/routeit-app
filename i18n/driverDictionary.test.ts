import { describe, expect, it } from 'vitest';
import { en as baseEn, km as baseKm } from './driverDictionary';
import { en as layoutEn, km as layoutKm } from './driver/layout';
import { en as homeEn, km as homeKm } from './driver/home';
import { en as deliveriesEn, km as deliveriesKm } from './driver/deliveries';
import { DRIVER_STATUS_LABELS } from '../views/tenant/driver/deliveries/statusLabels';
import { translate } from '../services/i18n';

const areas: Array<[string, Record<string, string>, Record<string, string>]> = [
  ['driverDictionary', baseEn, baseKm],
  ['layout', layoutEn, layoutKm],
  ['home', homeEn, homeKm],
  ['deliveries', deliveriesEn, deliveriesKm],
];

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('driver dictionary', () => {
  it.each(areas)('%s: every English key has a Khmer entry and the reverse', (_name, en, km) => {
    const enKeys = Object.keys(en).sort();
    const kmKeys = Object.keys(km).sort();
    expect(kmKeys.filter((k) => !(k in en))).toEqual([]);
    expect(enKeys.filter((k) => !(k in km))).toEqual([]);
  });

  it.each(areas)('%s: Khmer keeps the same {placeholders} as English', (_name, en, km) => {
    for (const key of Object.keys(en)) {
      expect({ key, p: placeholders(km[key] ?? '') }).toEqual({ key, p: placeholders(en[key]) });
    }
  });

  it.each(areas)('%s: no key is empty and Khmer text is real Khmer script', (_name, en, km) => {
    for (const key of Object.keys(en)) {
      expect(en[key].trim(), key).not.toBe('');
      expect(km[key].trim(), key).not.toBe('');
      // A "?" or the replacement character means the file was saved wrongly.
      expect(km[key], key).not.toMatch(/\uFFFD|\?{2,}/);
      expect(km[key], key).toMatch(/[\u1780-\u17FF]/);
    }
  });

  it('no key is defined in two areas with different text', () => {
    const seen = new Map<string, string>();
    for (const [, en, km] of areas) {
      for (const lang of [en, km]) {
        for (const [key, value] of Object.entries(lang)) {
          const id = `${lang === en ? 'en' : 'km'}:${key}`;
          if (seen.has(id)) expect(seen.get(id), id).toBe(value);
          seen.set(id, value);
        }
      }
    }
  });

  it('order-status words equal the English labels the portal always showed', () => {
    for (const [status, label] of Object.entries(DRIVER_STATUS_LABELS)) {
      expect(deliveriesEn[`driver.orderStatus.${status}`], status).toBe(label);
    }
  });

  // (A key like `driver.offer.reason.other` is a reason called "other", not a plural form,
  // so only `.one` is checked for a partner.)
  it('every .one plural has its .other', () => {
    for (const [, en] of areas) {
      for (const key of Object.keys(en)) {
        if (key.endsWith('.one')) expect(en[`${key.slice(0, -4)}.other`], key).toBeDefined();
      }
    }
  });

  it('translates into Khmer and falls back to English for an unknown key', () => {
    expect(translate('driver.nav.deliveries', 'km')).toBe(baseKm['driver.nav.deliveries']);
    expect(translate('driver.no.such.key', 'km')).toBe('driver.no.such.key');
  });
});
