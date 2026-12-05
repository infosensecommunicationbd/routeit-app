import React, { useState } from 'react';
import type { ColDef } from '../../../../../components/common/DataTable';
import type { DeliveryReviewRecord } from '../../../../../services/driverApp';
import { normalizeOrderNumber } from '../../../../../services/orders';
import { formatMerchantDate } from '../../../../../utils/date';
import ReviewStars from './ReviewStars';

const Avatar: React.FC<{ name: string | null }> = ({ name }) => {
  const display = (name ?? '').trim();
  const initial = display ? display.charAt(0).toUpperCase() : '?';
  return (
    <div className="w-6 h-6 rounded-full bg-[#2548AB]/10 text-[#2548AB] dark:bg-[#2548AB]/20 dark:text-blue-300 flex items-center justify-center text-[10px] font-semibold flex-shrink-0">
      {initial}
    </div>
  );
};

const CommentCell: React.FC<{ comment: string | null; tags: string[] }> = ({ comment, tags }) => {
  const [expanded, setExpanded] = useState(false);
  const text = (comment ?? '').trim();
  if (!text && tags.length === 0) {
    return <span className="text-[12px] text-gray-400 dark:text-slate-500">No comment</span>;
  }
  const isLong = text.length > 90;
  const display = expanded || !isLong ? text : text.slice(0, 90) + '…';
  return (
    <div className="py-1">
      {text && (
        <p
          className="text-[12px] text-gray-700 dark:text-slate-200 whitespace-normal leading-snug"
          title={isLong && !expanded ? text : undefined}
        >
          {display}
          {isLong && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
              className="ml-1 text-[11px] font-semibold text-[#2548AB] dark:text-blue-400 hover:underline"
            >
              {expanded ? 'Less' : 'More'}
            </button>
          )}
        </p>
      )}
      {tags.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {tags.map((tag) => (
            <span
              key={tag}
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-gray-50 text-gray-700 border border-gray-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

/** Column set for the reviews DataTable — date (default desc), customer,
 *  rating, comment + tags, order reference. All but the comment sort. */
export function buildReviewColumns(tz: string): ColDef<DeliveryReviewRecord>[] {
  return [
    {
      field: 'created_at',
      headerName: 'Date',
      minWidth: 100,
      sort: 'desc',
      valueGetter: ({ data }) => data.created_at ? new Date(data.created_at).getTime() : 0,
      cellRenderer: ({ data }) => (
        <span className="text-[12px] text-gray-700 dark:text-slate-200 whitespace-nowrap">
          {data.created_at ? formatMerchantDate(data.created_at, tz) : '-'}
        </span>
      ),
      comparator: (a, b) => (Number(a) || 0) - (Number(b) || 0),
    },
    {
      field: 'customer_name',
      headerName: 'Customer',
      minWidth: 160,
      flex: 1,
      truncate: true,
      valueGetter: ({ data }) => data.customer_name ?? '',
      cellRenderer: ({ data }) => (
        <div className="flex items-center gap-2 min-w-0">
          <Avatar name={data.customer_name} />
          <span className="text-[12px] font-semibold text-gray-900 dark:text-slate-100 truncate">
            {data.customer_name ?? '-'}
          </span>
        </div>
      ),
    },
    {
      field: 'rating',
      headerName: 'Rating',
      minWidth: 120,
      cellRenderer: ({ data }) => <ReviewStars rating={data.rating} />,
      comparator: (a, b) => (Number(a) || 0) - (Number(b) || 0),
    },
    {
      field: 'comment',
      headerName: 'Comment',
      minWidth: 260,
      flex: 2,
      sortable: false,
      valueGetter: ({ data }) => [data.comment ?? '', ...data.tags].join(' ').trim(),
      cellRenderer: ({ data }) => <CommentCell comment={data.comment} tags={data.tags} />,
    },
    {
      field: 'order_number',
      headerName: 'Order ID',
      minWidth: 120,
      valueGetter: ({ data }) => normalizeOrderNumber(data.order_number) || `#${data.order_id}`,
      cellRenderer: ({ data }) => (
        <span className="text-[12px] font-mono text-gray-600 dark:text-slate-300">
          {normalizeOrderNumber(data.order_number) || `#${data.order_id}`}
        </span>
      ),
    },
  ];
}
