import React, { useMemo } from 'react';
import type { PermissionCatalogEntry } from '../../../../../services/team';
import { groupCatalog } from '../helpers';

interface PermissionEditorProps {
  catalog: PermissionCatalogEntry[];
  granted: Set<string>;
  onToggle: (perm: string) => void;
  onToggleGroup: (group: string, currentlyAll: boolean) => void;
}

const PermissionEditor: React.FC<PermissionEditorProps> = ({ catalog, granted, onToggle, onToggleGroup }) => {
  const groups = useMemo(() => groupCatalog(catalog), [catalog]);

  if (catalog.length === 0) {
    return <div className="text-[11px] text-gray-400">No permission catalog available.</div>;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {groups.map(([group, perms]) => {
        const groupAll = perms.every((p) => granted.has(p.name));
        const groupSome = !groupAll && perms.some((p) => granted.has(p.name));
        const groupActionLabel = groupAll ? 'Clear' : groupSome ? 'Select rest' : 'Select all';
        return (
          <div key={group} className="rounded-lg border border-gray-200 p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-600">{group}</p>
              <button
                type="button"
                onClick={() => onToggleGroup(group, groupAll)}
                className="text-[10px] font-semibold text-[#2548AB] hover:text-[#1e3d8f]"
              >
                {groupActionLabel}
              </button>
            </div>
            <ul className="space-y-1.5">
              {perms.map((p) => {
                const checked = granted.has(p.name);
                return (
                  <li key={p.name}>
                    <label className="flex items-start gap-2 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggle(p.name)}
                        className="mt-0.5 w-3.5 h-3.5 text-[#2548AB] border-gray-300 rounded focus:ring-[#2548AB]/30"
                      />
                      <span className={checked ? 'text-gray-800' : 'text-gray-500'}>{p.description}</span>
                    </label>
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

export default PermissionEditor;
