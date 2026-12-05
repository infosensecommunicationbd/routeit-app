import React from 'react';
import { Link } from 'react-router-dom';

interface TenantWorkspaceLinkProps {
  tenantName: string;
  logoUrl?: string;
  className?: string;
}

const TenantWorkspaceLink: React.FC<TenantWorkspaceLinkProps> = ({ tenantName, logoUrl, className = '' }) => {
  return (
    // Skipped by the sentence-case pass: the merchant's name is theirs to
    // capitalise ("Sochenda LLC"), here and in the label below.
    <Link
      to="/"
      data-no-sentence-case="true"
      className={`group inline-flex w-fit items-center gap-3 rounded-[16px] border border-slate-200 bg-white/90 px-3 py-2 transition hover:border-[#2548AB]/25 hover:bg-slate-50 ${className}`.trim()}
      aria-label={`Go to ${tenantName} portal home`}
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={tenantName}
          className="h-12 w-12 rounded-[14px] border border-slate-200 bg-white object-cover shadow-sm"
        />
      ) : (
        <div className="flex h-12 w-12 items-center justify-center rounded-[14px] border border-slate-200 bg-slate-100 text-2xl font-black text-slate-400 shadow-sm">
          {tenantName.charAt(0)}
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-lg font-bold text-slate-900 transition group-hover:text-[#2548AB]">{tenantName}</p>
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 transition group-hover:text-slate-500">
          Portal home
        </p>
      </div>
    </Link>
  );
};

export default TenantWorkspaceLink;
