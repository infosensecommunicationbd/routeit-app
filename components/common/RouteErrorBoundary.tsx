import React from 'react';

interface State {
  error: Error | null;
}

interface Props {
  children: React.ReactNode;
}

const Fallback: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <div className="flex items-center justify-center p-8">
    <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50">
        <svg className="h-5 w-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
      </div>
      <p className="text-sm font-semibold text-slate-900">Something went wrong loading this page.</p>
      <p className="mt-2 text-xs text-slate-500">{message}</p>
      <div className="mt-4 flex justify-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Try again
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1e3d8f]"
        >
          Reload page
        </button>
      </div>
    </div>
  </div>
);

/**
 * Catches render-time errors in any child route so a single crashing view
 * doesn't blank out the whole dashboard (sidebar + header included).
 * Used inside layout components around <Outlet />.
 *
 * The class indirection is required because React error boundaries can
 * only be implemented as class components; the visible UI lives in the
 * Fallback function component above.
 */
export class RouteErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string }): void {
    if (typeof console !== 'undefined') {
      console.error('Route render error:', error, info?.componentStack);
    }
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  render(): React.ReactNode {
    if (this.state.error) {
      return <Fallback message={this.state.error.message || 'An unexpected error occurred.'} onRetry={this.reset} />;
    }
    return this.props.children;
  }
}

export default RouteErrorBoundary;
