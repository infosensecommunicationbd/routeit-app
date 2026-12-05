import { useEffect, useSyncExternalStore } from 'react';
import {
  getIntegrationVisibility,
  isIntegrationVisible,
  loadIntegrationVisibility,
  subscribeIntegrationVisibility,
} from '../services/integrationVisibility';

/**
 * Reads the platform's integration switches. `isVisible(key)` is false while
 * loading and when the request failed, so callers hide by default.
 */
export function useIntegrationVisibility(): {
  loaded: boolean;
  isVisible: (key: string) => boolean;
} {
  const state = useSyncExternalStore(subscribeIntegrationVisibility, getIntegrationVisibility, getIntegrationVisibility);

  useEffect(() => {
    void loadIntegrationVisibility();
  }, []);

  return {
    loaded: state.loaded,
    isVisible: (key: string) => isIntegrationVisible(state.switches, key),
  };
}
