import React from 'react';
import { formatInMerchantTz } from '../../../../utils/date';

/*
 * A date for a narrow list column, on two short lines: "Nov 2" over a muted
 * "2026". On one line, "Nov 2, 2026" was the widest thing in the Joined
 * column, and on a laptop-width table the pinned actions column slid over it
 * and hid the year ("Nov 2,"). The full date stays in the tooltip.
 *
 * `label` replaces the first line (the Last order column leads with "3d ago"
 * and shows the day underneath); `emptyLabel` is shown when there is no date.
 */

interface StackedDateCellProps {
  date: Date | null;
  label?: string;
  emptyLabel?: string;
}

const fullDate = (date: Date) => formatInMerchantTz(date, { month: 'short', day: 'numeric', year: 'numeric' });

const StackedDateCell: React.FC<StackedDateCellProps> = ({ date, label, emptyLabel = '—' }) => {
  if (!date || Number.isNaN(date.getTime())) {
    return <span className="text-xs text-gray-400">{emptyLabel}</span>;
  }
  const day = formatInMerchantTz(date, { month: 'short', day: 'numeric' });
  return (
    <span className="flex flex-col leading-tight" title={fullDate(date)}>
      <span className="text-xs text-gray-500">{label ?? day}</span>
      <span className="text-[10px] text-gray-400">
        {label ? day : formatInMerchantTz(date, { year: 'numeric' })}
      </span>
    </span>
  );
};

export default StackedDateCell;
