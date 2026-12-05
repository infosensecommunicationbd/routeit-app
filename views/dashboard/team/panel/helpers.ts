import type { PermissionCatalogEntry } from '../../../../services/team';
import { ROLE_BADGE_PALETTE } from './constants';

export function colorFor(roleName: string): string {
  // Stable colour from the role name, same role always gets the same shade
  // across the table and the role card.
  let h = 0;
  for (let i = 0; i < roleName.length; i += 1) h = (h * 31 + roleName.charCodeAt(i)) >>> 0;
  return ROLE_BADGE_PALETTE[h % ROLE_BADGE_PALETTE.length];
}

export function groupCatalog(catalog: PermissionCatalogEntry[]): Array<[string, PermissionCatalogEntry[]]> {
  const map = new Map<string, PermissionCatalogEntry[]>();
  for (const p of catalog) {
    const arr = map.get(p.group) ?? [];
    arr.push(p);
    map.set(p.group, arr);
  }
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
}
