import React from 'react';
import type { DegradedInfo } from '../../../services/platformMetrics';

/**
 * Says out loud when estate-wide figures are incomplete.
 *
 * Cross-merchant numbers are assembled by visiting each merchant's database in
 * turn, and one that is unreachable is skipped so the rest of the page still
 * works. That is the right trade — but a total quietly missing three merchants
 * looks exactly like a total that is correct, which is how a dashboard starts
 * lying. This is the difference between the two.
 */
const DegradedNotice: React.FC<{ degraded: DegradedInfo | undefined }> = ({ degraded }) => {
  if (!degraded || degraded.tenants_failed === 0) return null;

  const { tenants_failed: failed, tenant_ids: ids } = degraded;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <p className="text-[13px] font-semibold text-amber-900">
        {failed} merchant{failed === 1 ? '' : 's'} could not be reached — these figures exclude{' '}
        {failed === 1 ? 'it' : 'them'}.
      </p>
      {ids.length > 0 && (
        <p className="mt-1 font-mono text-[11px] text-amber-700">{ids.slice(0, 8).join(', ')}
          {ids.length > 8 ? ` +${ids.length - 8} more` : ''}
        </p>
      )}
      <p className="mt-1 text-[11px] text-amber-700">
        System health lists the reason for each.
      </p>
    </div>
  );
};

export default DegradedNotice;
