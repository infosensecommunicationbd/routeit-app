import React from 'react';
import { normalizeOrderNumber } from '../../../../../services/orders';
import {
  StarRating,
  formatDate,
} from '../../components/CustomerColumns';
import type { FeedbackTabProps } from '../types';

const FeedbackTab: React.FC<FeedbackTabProps> = ({ feedback, isLoading, avgRating, feedbackLink, feedbackLinkCopied, onCopyFeedbackLink }) => {
  if (isLoading) return <p className="text-[12px] text-gray-400 italic">Loading feedback…</p>;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg p-4 border border-gray-200 dark:bg-slate-900/40 dark:border-slate-700">
        <div className="flex items-center gap-5">
          <div className="text-center">
            <p className="text-[24px] font-bold text-gray-900">{avgRating > 0 ? avgRating.toFixed(1) : '0.0'}</p>
            <StarRating rating={avgRating} size="w-3 h-3" />
            <p className="text-[10px] text-gray-500 mt-0.5">{feedback.length} {feedback.length === 1 ? 'review' : 'reviews'}</p>
          </div>
          <div className="flex-1 space-y-1">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = feedback.filter((f) => f.rating === star).length;
              const pct = feedback.length > 0 ? (count / feedback.length) * 100 : 0;
              return (
                <div key={star} className="flex items-center gap-1.5">
                  <span className="text-[11px] text-gray-500 w-2 text-right">{star}</span>
                  <svg className="w-2.5 h-2.5 text-amber-400" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                  <div className="flex-1 bg-amber-100 rounded-full h-1 overflow-hidden">
                    <div className="bg-amber-400 h-full rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-[11px] text-gray-500 w-4 text-right">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Open the real customer-facing review page in a new tab, with a small
          copy button beside it (per the "open + tiny copy button" request).
          The link points at the customer's delivered orders, where the "Rate"
          action starts the driver/order review. */}
      <div className="flex items-stretch gap-2">
        <a
          href={feedbackLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 py-2.5 text-[12px] font-medium text-[#2548AB] bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
          Open review page
        </a>
        <button
          type="button"
          onClick={onCopyFeedbackLink}
          title="Copy review link"
          aria-label="Copy review link"
          className={`shrink-0 w-10 rounded-lg border flex items-center justify-center transition-colors ${
            feedbackLinkCopied ? 'text-emerald-600 bg-emerald-50 border-emerald-200' : 'text-gray-500 bg-white border-gray-200 hover:bg-gray-50 hover:text-gray-700'
          }`}
        >
          {feedbackLinkCopied ? (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
          )}
        </button>
      </div>

      {feedback.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-[12px] text-gray-500 font-medium">No reviews yet</p>
          <p className="text-[11px] text-gray-400 mt-0.5">Reviews this customer leaves for their drivers after delivery appear here</p>
        </div>
      ) : (
        <div className="space-y-2">
          {feedback.map((fb) => (
            <div key={fb.id} className="bg-white rounded-lg border border-gray-100 p-3 dark:bg-slate-900/40 dark:border-slate-700">
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StarRating rating={fb.rating} size="w-3 h-3" />
                    {/* Which driver the customer reviewed — the whole point of
                        this tab (customer → driver). */}
                    {fb.driver_name && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-600 dark:text-slate-300">
                        <svg className="w-2.5 h-2.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 13l1.5-4a2 2 0 011.9-1.4h11.2a2 2 0 011.9 1.4L21 13v4a1 1 0 01-1 1h-1.5M5.5 18H4a1 1 0 01-1-1v-4M3 13h18" /></svg>
                        {fb.driver_name}
                      </span>
                    )}
                  </div>
                  {fb.order_number && <span className="text-[11px] font-mono text-gray-400 mt-0.5 block">{normalizeOrderNumber(fb.order_number)}</span>}
                </div>
                <span className="text-[11px] text-gray-500 bg-gray-50 px-1.5 py-0.5 rounded shrink-0 dark:bg-slate-800">{formatDate(new Date(fb.created_at))}</span>
              </div>
              {fb.comment && <p className="text-[12px] text-gray-700 leading-relaxed dark:text-slate-200">{fb.comment}</p>}
              {fb.tags.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {fb.tags.map((tag) => (
                    <span key={tag} className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-slate-800 dark:text-slate-300">{tag}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default FeedbackTab;
