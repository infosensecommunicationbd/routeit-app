import React from 'react';
import type { DriverCompanyBrand } from '../../hooks/useDriverCompanyBrand';

/*
 * The verification shell's only chrome: whose fleet the driver is joining,
 * who is signed in, and the way out. Deliberately no search, bell, duty
 * toggle or nav — none of those exist for a driver who can't work yet.
 */

interface Props {
  companyBrand: DriverCompanyBrand;
  isCompanyLogoBroken: boolean;
  onLogoError: () => void;
  driverName: string;
  driverContact: string;
  onSignOut: () => void;
}

const VerificationHeader: React.FC<Props> = ({
  companyBrand,
  isCompanyLogoBroken,
  onLogoError,
  driverName,
  driverContact,
  onSignOut,
}) => {
  const hasLogo = !!(companyBrand.logoUrl && !isCompanyLogoBroken);
  const companyName = companyBrand.companyName || 'Your merchant';

  return (
    <header className="border-b border-gray-200/90 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {hasLogo ? (
            <img
              src={companyBrand.logoUrl}
              alt={`${companyName} logo`}
              onError={onLogoError}
              className="h-9 w-9 shrink-0 rounded-lg object-contain ring-1 ring-gray-200"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2548AB] text-sm font-bold text-white">
              {companyName.trim().charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-gray-900" data-no-sentence-case="true">{companyName}</p>
            <p className="text-[11px] text-gray-500">Driver verification</p>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-3">
          <div className="hidden min-w-0 text-right sm:block">
            <p className="truncate text-[12px] font-semibold text-gray-900" data-no-sentence-case="true">{driverName}</p>
            <p className="truncate text-[11px] text-gray-500">{driverContact}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="shrink-0 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2548AB]"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
};

export default VerificationHeader;
