import React from 'react';

export interface BulkBarAction {
  label: string;
  onClick: () => void;
  /** `danger` renders the rose destructive style (archive/delete). */
  variant?: 'default' | 'danger';
  disabled?: boolean;
  title?: string;
}

/**
 * Selection action bar shown above a table while rows are checked — the blue
 * "N selected" strip used by the dashboard list pages. Renders nothing when
 * the selection is empty. Styling mirrors the Customers page's bulk bar so
 * every list page reads the same.
 */
const BulkBar: React.FC<{
  count: number;
  /** Singular noun for the count label ("product", "category"). */
  noun: string;
  actions: BulkBarAction[];
  /** Disables every action while a bulk mutation runs. */
  busy?: boolean;
  onClear: () => void;
  /** Extra custom controls (e.g. a change-category menu) rendered between
   *  the built-in actions and the clear button. */
  children?: React.ReactNode;
}> = ({ count, noun, actions, busy = false, onClear, children }) => {
  if (count === 0) return null;

  return (
    <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-3 flex items-center gap-3 flex-wrap shadow-lg">
      <span className="text-[12px] font-semibold">{count} {noun}{count !== 1 ? 's' : ''} selected</span>
      <div className="hidden sm:block w-px h-5 bg-white/20" />

      {actions.map((action) => (
        <button
          key={action.label}
          onClick={action.onClick}
          disabled={busy || action.disabled}
          title={action.title}
          className={`px-3 py-1 text-[11px] font-medium rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
            action.variant === 'danger'
              ? 'bg-rose-500/80 hover:bg-rose-500'
              : 'bg-white/15 hover:bg-white/25'
          }`}
        >
          {action.label}
        </button>
      ))}

      {children}

      <div className="flex-1" />
      <button
        onClick={onClear}
        disabled={busy}
        className="rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-40"
      >
        Clear selection
      </button>
    </div>
  );
};

export default BulkBar;
