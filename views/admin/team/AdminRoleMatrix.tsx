import React, { useMemo, useState } from 'react';
import type { AdminPermissionDefinition, AdminRoleDefinition } from '../../../services/platformAdmin';

/**
 * Read-only grid of which role grants which permission.
 *
 * Roles are fixed in code for now, so this documents the model rather than
 * editing it. It earns its place anyway: "what does finance actually get"
 * is the first question asked when assigning a role, and answering it from
 * the source is not an option for the person doing the assigning.
 */
const AdminRoleMatrix: React.FC<{
  roles: AdminRoleDefinition[];
  permissions: AdminPermissionDefinition[];
}> = ({ roles, permissions }) => {
  const [expanded, setExpanded] = useState(false);

  const grouped = useMemo(() => {
    const map = new Map<string, AdminPermissionDefinition[]>();
    for (const permission of permissions) {
      const list = map.get(permission.group) ?? [];
      list.push(permission);
      map.set(permission.group, list);
    }
    return Array.from(map.entries());
  }, [permissions]);

  const granted = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const role of roles) map.set(role.name, new Set(role.permissions));
    return map;
  }, [roles]);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-slate-50"
      >
        <div>
          <h3 className="text-sm font-bold text-slate-900">What each role can do</h3>
          <p className="mt-0.5 text-[12px] text-slate-500">
            {roles.length} roles across {permissions.length} permissions.
          </p>
        </div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {expanded ? 'Hide' : 'Show'}
        </span>
      </button>

      {expanded && (
        <div className="overflow-x-auto border-t border-slate-200">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Permission
                </th>
                {roles.map((role) => (
                  <th
                    key={role.name}
                    scope="col"
                    className="px-3 py-3 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500"
                  >
                    {role.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grouped.map(([group, items]) => (
                <React.Fragment key={group}>
                  <tr className="bg-slate-50/60">
                    <td
                      colSpan={roles.length + 1}
                      className="px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"
                    >
                      {group}
                    </td>
                  </tr>
                  {items.map((permission) => (
                    <tr key={permission.name} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-2.5">
                        <div className="text-[13px] font-medium text-slate-800">{permission.description}</div>
                        <div className="font-mono text-[11px] text-slate-400">{permission.name}</div>
                      </td>
                      {roles.map((role) => {
                        const has = granted.get(role.name)?.has(permission.name) ?? false;
                        return (
                          <td key={role.name} className="px-3 py-2.5 text-center">
                            <span
                              aria-label={has ? 'Granted' : 'Not granted'}
                              className={
                                has
                                  ? 'inline-block h-2.5 w-2.5 rounded-full bg-emerald-500'
                                  : 'inline-block h-2.5 w-2.5 rounded-full bg-slate-200'
                              }
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default AdminRoleMatrix;
