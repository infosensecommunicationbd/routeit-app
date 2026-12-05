import React, { useMemo } from 'react';
import type { PermissionCatalogEntry } from '../../../../../services/team';
import { groupCatalog } from '../helpers';

interface PermissionGridProps {
  catalog: PermissionCatalogEntry[];
  granted: string[];
}

const PermissionGrid: React.FC<PermissionGridProps> = ({ catalog, granted }) => {
  const grantedSet = useMemo(() => new Set(granted), [granted]);
  const groups = useMemo(() => groupCatalog(catalog), [catalog]);

  if (catalog.length === 0) {
    return (
      <div className="px-6 py-4 text-[11px] text-gray-400">No permission catalog loaded.</div>
    );
  }

  return (
    <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 bg-gray-50/40 dark:bg-slate-900/40">
      {groups.map(([group, perms]) => {
        const grantedCount = perms.filter((p) => grantedSet.has(p.name)).length;
        return (
          <div key={group}>
            <div className="flex items-center justify-between mb-2.5 pb-1.5 border-b border-gray-200/70 dark:border-slate-700/70">
              <p className="text-[10px] uppercase tracking-wider font-bold text-gray-600 dark:text-slate-200">{group}</p>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                grantedCount === perms.length ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200' :
                grantedCount === 0 ? 'bg-gray-100 text-gray-400 dark:bg-slate-800 dark:text-slate-400' :
                'bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200'
              }`}>
                {grantedCount}/{perms.length}
              </span>
            </div>
            <ul className="space-y-1.5">
              {perms.map((p) => {
                const ok = grantedSet.has(p.name);
                return (
                  <li key={p.name} className="flex items-start gap-2 text-[11.5px]">
                    <span className={`mt-0.5 w-4 h-4 inline-flex items-center justify-center rounded-full shrink-0 ${
                      ok
                        ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/25 dark:text-emerald-200'
                        : 'bg-gray-200/70 text-gray-400 dark:bg-slate-700/80 dark:text-slate-400'
                    }`}>
                      {ok ? (
                        <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                      ) : (
                        <svg className="w-2 h-2" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      )}
                    </span>
                    <span className={ok
                      ? 'text-gray-700 dark:text-slate-100'
                      : 'text-gray-400 line-through dark:text-slate-500'}>
                      {p.description}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
};

export default PermissionGrid;
