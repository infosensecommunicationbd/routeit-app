import React, { useEffect, useState } from 'react';
import StarRatingInput from '../../../../../components/common/StarRatingInput';

interface RateCustomerModalProps {
  /** Open flag. Closed = not rendered. */
  open: boolean;
  title: string;
  subtitle?: React.ReactNode;
  /** Prefill — used when editing an existing rating. */
  initialRating?: number;
  initialComment?: string;
  initialTags?: string[];
  isBusy: boolean;
  error: string | null;
  submitLabel?: string;
  onSubmit: (rating: number, comment: string, tags: string[]) => void;
  onCancel: () => void;
}

/**
 * Rating dialog the merchant uses to rate a customer for a completed order (on
 * behalf of the driver) OR to edit any existing rating. Star selector + optional
 * comment + optional comma-separated tags. Prefills from the passed initial
 * values so the same dialog covers create and edit.
 */
const RateCustomerModal: React.FC<RateCustomerModalProps> = ({
  open,
  title,
  subtitle,
  initialRating = 5,
  initialComment = '',
  initialTags = [],
  isBusy,
  error,
  submitLabel = 'Submit rating',
  onSubmit,
  onCancel,
}) => {
  const [rating, setRating] = useState(initialRating);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(initialComment);
  const [tagsText, setTagsText] = useState(initialTags.join(', '));

  // Re-seed the form each time the dialog opens so editing a different row (or
  // re-opening after a create) starts from the right prefill.
  useEffect(() => {
    if (open) {
      setRating(initialRating);
      setComment(initialComment);
      setTagsText(initialTags.join(', '));
      setHover(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const submit = () => {
    const tags = tagsText.split(',').map((t) => t.trim()).filter(Boolean);
    onSubmit(rating, comment.trim(), tags);
  };

  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/40 p-4" onClick={() => (isBusy ? null : onCancel())}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[12px] text-gray-500 dark:text-slate-400">{subtitle}</p>}

        <StarRatingInput
          className="mt-4 justify-center"
          value={rating}
          hover={hover}
          onChange={setRating}
          onHoverChange={setHover}
        />

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="Add a comment (optional)…"
          className="mt-4 w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        />

        <input
          type="text"
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
          placeholder="Tags, comma separated (optional)"
          className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        />

        {error && <p className="mt-2 text-[12px] text-rose-600 dark:text-rose-400">{error}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={isBusy}
            className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-[13px] font-semibold text-white transition hover:bg-[#1a3278] disabled:opacity-50"
          >
            {isBusy ? 'Saving…' : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RateCustomerModal;
