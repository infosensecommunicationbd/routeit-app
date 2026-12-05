import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { ACTOR_HOMES, getAuthSession, type ActorType } from '../../services/auth';

interface ActorGuardProps {
  /** Actor types permitted to render the wrapped routes. */
  allowedActors: ActorType[];
  /** Where to send the user when there's no session at all. */
  loginPath: string;
}

/**
 * Route-level actor gate. Wraps a `<Route>` group so a logged-in user
 * with the wrong `actorType` for that portal is sent to their own
 * portal's home (see ACTOR_HOMES) with the session intact; only a
 * visitor with no session at all goes to this portal's login form.
 *
 * Uses `<Navigate>` (synchronous, render-phase) rather than a
 * `useEffect`-driven `navigate()` so the protected layout is never
 * mounted on the wrong-actor path — eliminating the one-frame leak
 * that an effect-based check would still allow.
 *
 * The `key` on `<Outlet>` forces a full subtree remount on actor
 * change so layout caches (sidebar state, notification dropdown,
 * brand logo) never carry across portals when the same browser
 * switches actors.
 */
export const ActorGuard: React.FC<ActorGuardProps> = ({ allowedActors, loginPath }) => {
  const session = getAuthSession();

  if (!session) {
    return <Navigate to={loginPath} replace />;
  }

  const actor = session.actorType as ActorType;
  if (!allowedActors.includes(actor)) {
    // A signed-in user on the wrong portal is sent to THEIR OWN home and the
    // session is left alone. clearAuthSession() POSTs /auth/logout, so the old
    // force-logout turned a mistyped URL (a driver opening /dashboard) into a
    // sign-out on the server. Switching accounts is still one deliberate
    // "Sign out" away; the keyed <Outlet> below keeps layout state from
    // carrying across portals.
    return <Navigate to={ACTOR_HOMES[actor] ?? loginPath} replace />;
  }

  return <Outlet key={`${session.user?.id ?? 'anon'}:${actor}`} />;
};

export default ActorGuard;
