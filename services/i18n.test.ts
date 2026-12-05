import { describe, expect, it } from 'vitest';
import { interpolate, registerDictionary, translate } from './i18n';

registerDictionary('en', { 'test.hello': 'Hello {name}, you have {count} orders', 'test.only.en': 'English only' });
registerDictionary('km', { 'test.hello': '{count} ការបញ្ជាទិញសម្រាប់ {name}' });

describe('interpolate', () => {
  it('fills every placeholder, including repeats', () => {
    expect(interpolate('{a} and {a} and {b}', { a: 'x', b: 2 })).toBe('x and x and 2');
  });

  it('leaves unknown placeholders and plain text alone', () => {
    expect(interpolate('Hi {name}', {})).toBe('Hi {name}');
    expect(interpolate('No placeholders')).toBe('No placeholders');
  });

  it('does not treat values as templates', () => {
    expect(interpolate('Hi {name}', { name: '{count}' })).toBe('Hi {count}');
  });
});

describe('translate', () => {
  it('lets each language place the value where its word order needs it', () => {
    expect(translate('test.hello', 'en', { name: 'Sok', count: 3 })).toBe('Hello Sok, you have 3 orders');
    expect(translate('test.hello', 'km', { name: 'Sok', count: 3 })).toBe('3 ការបញ្ជាទិញសម្រាប់ Sok');
  });

  it('falls back to English, then to the key itself', () => {
    expect(translate('test.only.en', 'km')).toBe('English only');
    expect(translate('test.missing', 'km')).toBe('test.missing');
  });
});
