/**
 * Whether a brand colour can carry white text, and the shade that can when it
 * cannot.
 *
 * White labels sit on the merchant's primary colour everywhere it is used
 * (buttons, wizard steps, the email header), so a pale brand is APPLIED in the
 * nearest darker shade of the same hue. The server does the applying — see
 * `BrandColor` in the API's Tenancy/Support — and this is the same rule,
 * step for step, so the branding form can show a merchant what their colour
 * will become while they are still choosing it. Keep the two in step.
 */

/** WCAG 2.1 SC 1.4.11 — contrast an interface component needs. */
export const MIN_CONTRAST_WITH_WHITE = 3;

type Rgb = [number, number, number];

const parseHex = (hex: string): Rgb | null => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const formatHex = ([r, g, b]: Rgb): string =>
  '#' + [r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('');

/** WCAG relative luminance (0 = black, 1 = white). */
const luminance = (rgb: Rgb): number => {
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrastOf = (rgb: Rgb): number => 1.05 / (luminance(rgb) + 0.05);

const toHsl = ([red, green, blue]: Rgb): [number, number, number] => {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return [0, 0, lightness];

  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue: number;
  if (max === r) hue = 60 * (((g - b) / delta) % 6);
  else if (max === g) hue = 60 * ((b - r) / delta + 2);
  else hue = 60 * ((r - g) / delta + 4);

  return [hue < 0 ? hue + 360 : hue, saturation, lightness];
};

const fromHsl = (hue: number, saturation: number, lightness: number): Rgb => {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const sector = hue / 60;
  const second = chroma * (1 - Math.abs((sector % 2) - 1));
  const match = lightness - chroma / 2;

  let rgb: [number, number, number];
  if (sector < 1) rgb = [chroma, second, 0];
  else if (sector < 2) rgb = [second, chroma, 0];
  else if (sector < 3) rgb = [0, chroma, second];
  else if (sector < 4) rgb = [0, second, chroma];
  else if (sector < 5) rgb = [second, 0, chroma];
  else rgb = [chroma, 0, second];

  const channel = (value: number) => Math.max(0, Math.min(255, Math.round((value + match) * 255)));
  return [channel(rgb[0]), channel(rgb[1]), channel(rgb[2])];
};

/** Contrast ratio between white and `hex` (1 to 21), or null if not `#rrggbb`. */
export const contrastWithWhite = (hex: string): number | null => {
  const rgb = parseHex(hex);
  return rgb ? contrastOf(rgb) : null;
};

/**
 * The nearest shade of `hex` that white text can sit on: `hex` itself
 * (lowercased) when it already passes, otherwise the same hue and saturation
 * darkened only as far as it takes. Null for anything that is not `#rrggbb`.
 */
export const legibleUnderWhite = (hex: string): string | null => {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  if (contrastOf(rgb) >= MIN_CONTRAST_WITH_WHITE) return formatHex(rgb);

  const [hue, saturation, lightness] = toHsl(rgb);

  // Contrast with white only rises as the colour darkens, so bisect between
  // black (always passes) and the colour itself (known to fail).
  let passing = 0;
  let failing = lightness;
  for (let i = 0; i < 24; i += 1) {
    const middle = (passing + failing) / 2;
    if (contrastOf(fromHsl(hue, saturation, middle)) >= MIN_CONTRAST_WITH_WHITE) passing = middle;
    else failing = middle;
  }

  // Rounding to 8-bit channels can land a hair under the line; step down
  // until the colour that is actually shown passes.
  let result = fromHsl(hue, saturation, passing);
  while (passing > 0 && contrastOf(result) < MIN_CONTRAST_WITH_WHITE) {
    passing = Math.max(0, passing - 0.002);
    result = fromHsl(hue, saturation, passing);
  }

  return formatHex(result);
};
