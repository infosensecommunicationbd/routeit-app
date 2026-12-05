import { useCallback, useEffect, useState } from 'react';

export type DarkModeModule = 'customer' | 'merchant' | 'driver' | 'admin';

/** Pre-scope global key. Kept ONLY as a one-time migration source so users who
 *  already enabled dark mode keep their setting on the first load after this
 *  ships. Never written to anymore. */
const LEGACY_DARK_MODE_STORAGE_KEY = 'routeit_dashboard_dark_mode';
export const DASHBOARD_DARK_MODE_EVENT = 'routeit-dashboard-dark-mode-updated';
const DASHBOARD_DARK_MODE_ROOT_CLASS = 'routeit-auth-dark';

export interface DarkModeScope {
  module: DarkModeModule;
  userId: string | number | null | undefined;
}

/** Per-module, per-user storage key so each module remembers its own dark-mode
 *  preference independently — toggling Customer no longer flips Merchant/Driver
 *  on the same browser. */
export const darkModeStorageKey = (
  module: DarkModeModule,
  userId: string | number | null | undefined,
): string => `routeit_dark_mode__${module}__${userId ?? 'anon'}`;

/** Read a scope's stored preference. If the scoped key is absent (first load
 *  after this ships) inherit the legacy global value and write it through, so
 *  the migration is transparent and only happens once per scope. */
export const readScopedDarkMode = (
  module: DarkModeModule,
  userId: string | number | null | undefined,
): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const key = darkModeStorageKey(module, userId);
    const stored = localStorage.getItem(key);
    if (stored !== null) return stored === 'true';
    const legacy = localStorage.getItem(LEGACY_DARK_MODE_STORAGE_KEY);
    const enabled = legacy === 'true';
    if (legacy !== null) {
      try { localStorage.setItem(key, String(enabled)); } catch { /* ignore */ }
    }
    return enabled;
  } catch {
    return false;
  }
};

/** Apply dark mode to the DOM. Global on purpose — only one module is ever
 *  mounted on a page, so toggling the root + shell classes only affects the
 *  currently-visible module. */
export const applyDarkModeToDom = (enabled: boolean) => {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle(DASHBOARD_DARK_MODE_ROOT_CLASS, enabled);
  document.body?.classList.toggle(DASHBOARD_DARK_MODE_ROOT_CLASS, enabled);
  const shells = document.querySelectorAll('.dashboard-shell, .admin-shell');
  shells.forEach((shell) => {
    if (enabled) {
      shell.classList.add('dark-mode');
    } else {
      shell.classList.remove('dark-mode');
    }
  });
};

/** Persist a scope's preference, apply it to the DOM, and broadcast a
 *  scope-tagged event so same-module tabs/components stay in sync while other
 *  modules ignore it. */
export const persistScopedDarkMode = (
  module: DarkModeModule,
  userId: string | number | null | undefined,
  enabled: boolean,
) => {
  if (typeof window === 'undefined') return;
  const key = darkModeStorageKey(module, userId);
  try { localStorage.setItem(key, String(enabled)); } catch { /* ignore */ }
  applyDarkModeToDom(enabled);
  window.dispatchEvent(
    new CustomEvent(DASHBOARD_DARK_MODE_EVENT, {
      detail: { enabled, module, userId: userId ?? null, key },
    }),
  );
};

/**
 * Single source of truth for a module's dark-mode state. Reads the scoped
 * stored value on mount (with legacy migration), applies it to the DOM, and
 * keeps in sync across same-module tabs/components via the custom event and the
 * `storage` event — both filtered to this scope's key, so other modules stay
 * independent. Returns the current value and a toggle that persists it.
 */
export function useDarkMode({ module, userId }: DarkModeScope): {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
} {
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => readScopedDarkMode(module, userId));

  // Re-read when the scope identity changes (userId resolves later / account switch).
  useEffect(() => {
    setIsDarkMode(readScopedDarkMode(module, userId));
  }, [module, userId]);

  // Apply to the DOM whenever this scope's value changes.
  useEffect(() => {
    applyDarkModeToDom(isDarkMode);
  }, [isDarkMode]);

  // Same-module sync: in-tab custom event + cross-tab storage, both keyed to scope.
  useEffect(() => {
    const myKey = darkModeStorageKey(module, userId);
    const onEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ enabled?: boolean; key?: string }>).detail;
      if (!detail || detail.key !== myKey) return;
      if (typeof detail.enabled === 'boolean') setIsDarkMode(detail.enabled);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === myKey) setIsDarkMode(readScopedDarkMode(module, userId));
    };
    window.addEventListener(DASHBOARD_DARK_MODE_EVENT, onEvent as EventListener);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(DASHBOARD_DARK_MODE_EVENT, onEvent as EventListener);
      window.removeEventListener('storage', onStorage);
    };
  }, [module, userId]);

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode((prev) => {
      const next = !prev;
      persistScopedDarkMode(module, userId, next);
      return next;
    });
  }, [module, userId]);

  return { isDarkMode, toggleDarkMode };
}
