/**
 * Role names arrive as backend keys (`dispatcher`, `warehouse_manager`) and
 * custom roles are free text, so there is no fixed label map to look them up
 * in. Presented in sentence case, matching the rest of the UI.
 */
export function humanizeRole(role: string): string {
  const spaced = role.replace(/[_-]+/g, ' ').trim();
  if (!spaced) return 'Team member';
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}
