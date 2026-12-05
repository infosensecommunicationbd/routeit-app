export type DashboardThemeId = 'ocean' | 'emerald' | 'sunset' | 'rose' | 'slate';

export interface DashboardTheme {
  id: DashboardThemeId;
  name: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  accentRgb: string; // space-separated RGB values for CSS rgba usage
}

export const DASHBOARD_THEME_STORAGE_KEY = 'routeit_dashboard_theme';
export const DASHBOARD_THEME_EVENT = 'routeit-dashboard-theme-updated';

export const DASHBOARD_THEME_PRESETS: DashboardTheme[] = [
  {
    id: 'ocean',
    name: 'Ocean Blue',
    accent: '#2548AB',
    accentStrong: '#1a3278',
    accentSoft: '#dbe7ff',
    accentRgb: '37 72 171',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    accent: '#0f9d77',
    accentStrong: '#0b6d53',
    accentSoft: '#d8f8ee',
    accentRgb: '15 157 119',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    accent: '#d97706',
    accentStrong: '#b45309',
    accentSoft: '#ffedd5',
    accentRgb: '217 119 6',
  },
  {
    id: 'rose',
    name: 'Rose',
    accent: '#be185d',
    accentStrong: '#9d174d',
    accentSoft: '#ffe4ef',
    accentRgb: '190 24 93',
  },
  {
    id: 'slate',
    name: 'Slate',
    accent: '#334155',
    accentStrong: '#1e293b',
    accentSoft: '#e2e8f0',
    accentRgb: '51 65 85',
  },
];

export const DEFAULT_DASHBOARD_THEME_ID: DashboardThemeId = 'ocean';

export const getDashboardThemeById = (id: string | null | undefined): DashboardTheme => {
  if (!id) {
    return DASHBOARD_THEME_PRESETS[0];
  }

  return DASHBOARD_THEME_PRESETS.find((theme) => theme.id === id) || DASHBOARD_THEME_PRESETS[0];
};

export const readStoredDashboardThemeId = (): DashboardThemeId => {
  if (typeof window === 'undefined') {
    return DEFAULT_DASHBOARD_THEME_ID;
  }

  const storedId = localStorage.getItem(DASHBOARD_THEME_STORAGE_KEY);
  return getDashboardThemeById(storedId).id;
};

const applyThemeVarsToElement = (element: HTMLElement, theme: DashboardTheme) => {
  element.style.setProperty('--dash-accent', theme.accent);
  element.style.setProperty('--dash-accent-strong', theme.accentStrong);
  element.style.setProperty('--dash-accent-soft', theme.accentSoft);
  element.style.setProperty('--dash-accent-rgb', theme.accentRgb);
};

export const applyDashboardThemeToDom = (id: DashboardThemeId | string | null | undefined) => {
  if (typeof document === 'undefined') {
    return;
  }

  const theme = getDashboardThemeById(id);
  const dashboardShells = Array.from(document.querySelectorAll<HTMLElement>('.dashboard-shell'));

  if (dashboardShells.length) {
    dashboardShells.forEach((shell) => applyThemeVarsToElement(shell, theme));
    return;
  }

  applyThemeVarsToElement(document.documentElement, theme);
};

export const persistDashboardThemeId = (id: DashboardThemeId) => {
  if (typeof window === 'undefined') {
    return;
  }

  localStorage.setItem(DASHBOARD_THEME_STORAGE_KEY, id);
  applyDashboardThemeToDom(id);
  window.dispatchEvent(new CustomEvent(DASHBOARD_THEME_EVENT, { detail: { themeId: id } }));
};

/* ---- White-label: a theme built from a single merchant colour ---- */

const parseHex = (hex: string): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const toHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('');

/**
 * Derive the full accent set from one hex colour, the way the presets above
 * are hand-tuned: a darker "strong" for hover, a near-white "soft" tint for
 * chips, and the raw RGB for translucent fills. Returns null for anything
 * that is not a 6-digit hex so a bad value falls through to the preset.
 */
export const themeFromBrandColor = (hex: string): DashboardTheme | null => {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb;
  return {
    id: 'ocean',
    name: 'Brand',
    accent: toHex(r, g, b),
    accentStrong: toHex(r * 0.72, g * 0.72, b * 0.72),
    accentSoft: toHex(255 - (255 - r) * 0.16, 255 - (255 - g) * 0.16, 255 - (255 - b) * 0.16),
    accentRgb: `${r} ${g} ${b}`,
  };
};
