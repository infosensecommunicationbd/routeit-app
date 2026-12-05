import React, { Suspense, lazy, type ComponentProps, type ComponentType } from 'react';
import { useLocation } from 'react-router-dom';
import RouteFallback from './RouteFallback';

/**
 * Route-level code splitting.
 *
 * `lazyPage(() => import('./SomeView'))` gives back a component that is used
 * exactly like the view itself (same props), but whose code is only fetched
 * the first time it renders. Each one carries its own Suspense + error
 * boundary, so a page that is still loading inside a dashboard shell only
 * blanks its own content area; the sidebar and header stay where they are.
 *
 * Stale chunks: after a deploy, a tab that still holds the old index.html
 * asks for chunk files that no longer exist. When that happens the page is
 * reloaded once (so it picks up the new index.html). If the reload does not
 * fix it, a short message with a Reload button is shown instead of a loop.
 */

const RELOAD_FLAG = 'routeit:chunk-reload-at';
// A reload that was triggered in the last minute is never repeated, so a
// chunk that is genuinely missing cannot send the page into a reload loop.
const RELOAD_WINDOW_MS = 60_000;

const CHUNK_ERROR_PATTERN =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk .* failed|Unable to preload CSS/i;

export const isChunkLoadError = (error: unknown): boolean => {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return CHUNK_ERROR_PATTERN.test(text);
};

/** Reloads the page unless it already did so a moment ago. True if it reloaded. */
const reloadOnceForStaleChunk = (): boolean => {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_FLAG) ?? 0);
    if (last && Date.now() - last < RELOAD_WINDOW_MS) return false;
    window.sessionStorage.setItem(RELOAD_FLAG, String(Date.now()));
  } catch {
    // Storage is blocked: without the guard a reload could loop, so don't.
    return false;
  }
  window.location.reload();
  return true;
};

const loadWithRecovery = <T,>(importer: () => Promise<T>): Promise<T> =>
  importer().catch((error: unknown) => {
    if (isChunkLoadError(error) && reloadOnceForStaleChunk()) {
      // Keep the loading state on screen until the reload takes over.
      return new Promise<T>(() => {});
    }
    throw error;
  });

interface BoundaryProps {
  children: React.ReactNode;
  /** Changes with the URL so a failed page can be left by navigating away. */
  resetKey: string;
  /** For optional extras (a chat widget): on failure render nothing at all. */
  quiet?: boolean;
}

class ChunkErrorBoundary extends React.Component<BoundaryProps, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prev: BoundaryProps) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.quiet) return null;
    // Only chunk failures are ours. Anything else goes to the nearest
    // ordinary error boundary (RouteErrorBoundary in the layouts).
    if (!isChunkLoadError(error)) throw error;
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8" role="alert">
        <div className="max-w-sm text-center">
          <p className="text-sm font-semibold text-slate-900">This page could not be loaded.</p>
          <p className="mt-2 text-xs text-slate-500">
            Routeit may have been updated while this tab was open. Reload to get the latest version.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-[#2548AB] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1e3d8f]"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}

interface LazyBoundaryProps {
  children: React.ReactNode;
  fullScreen?: boolean;
  /** Replaces the standard loading state, e.g. for an overlay. */
  fallback?: React.ReactNode;
  quiet?: boolean;
}

export const LazyBoundary: React.FC<LazyBoundaryProps> = ({ children, fullScreen = false, fallback, quiet }) => {
  const { pathname } = useLocation();
  return (
    <ChunkErrorBoundary resetKey={pathname} quiet={quiet}>
      <Suspense fallback={fallback !== undefined ? fallback : <RouteFallback fullScreen={fullScreen} />}>{children}</Suspense>
    </ChunkErrorBoundary>
  );
};

interface LazyPageOptions {
  /** Use for a whole area or layout, where no shell is on screen yet. */
  fullScreen?: boolean;
  fallback?: React.ReactNode;
  /** Show nothing (instead of the reload message) if the chunk cannot load. */
  quiet?: boolean;
}

export function lazyPage<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  options: LazyPageOptions = {},
) {
  const Lazy = lazy(() => loadWithRecovery(importer));
  const Page = (props: ComponentProps<T>) => (
    <LazyBoundary fullScreen={options.fullScreen} fallback={options.fallback} quiet={options.quiet}>
      <Lazy {...(props as any)} />
    </LazyBoundary>
  );
  // Lets the app start fetching a chunk before it is rendered.
  Page.preload = () => {
    void importer().catch(() => {});
  };
  return Page;
}
