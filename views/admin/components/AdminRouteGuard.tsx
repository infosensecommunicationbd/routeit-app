import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { adminCanAny } from '../../../services/platformAdmin';
import { findNavItemForPath } from '../navigation';
import { useIntegrationVisibility } from '../../../utils/useIntegrationVisibility';

/**
 * Mounts the matched admin page only when the signed-in admin holds a
 * permission the page needs (the same map the sidebar filters with).
 * Otherwise it renders an access-denied state and never mounts the page, so no
 * forbidden request is fired. The server still enforces every endpoint.
 */
const AdminRouteGuard: React.FC = () => {
  const { pathname } = useLocation();
  const item = findNavItemForPath(pathname);
  const { loaded, isVisible } = useIntegrationVisibility();

  // A page tied to an integration switch is not mounted while it is off, so
  // opening its URL directly shows this notice instead of the page.
  if (item?.switchKey) {
    if (!loaded) return null;
    if (!isVisible(item.switchKey)) {
      return (
        <div className="mx-auto mt-12 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">This page is switched off</h2>
          <p className="mt-2 text-sm text-slate-600">
            This page is switched off. Turn it on under Integration visibility.
          </p>
          <Link
            to="/admin/integration-visibility"
            className="mt-5 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            Open integration visibility
          </Link>
        </div>
      );
    }
  }

  if (item && !adminCanAny(item.permissions ?? [])) {
    return (
      <div className="mx-auto mt-12 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">You don't have access to this page</h2>
        <p className="mt-2 text-sm text-slate-600">
          Your admin role doesn't include this section. Ask a super admin if you need it.
        </p>
        <Link
          to="/admin"
          className="mt-5 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
        >
          Back to the admin dashboard
        </Link>
      </div>
    );
  }

  return <Outlet />;
};

export default AdminRouteGuard;
