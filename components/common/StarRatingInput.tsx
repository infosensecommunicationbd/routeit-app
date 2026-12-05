import React from 'react';

/** Star-count → helper label shown above/beside the picker. Index 0 is the
 *  unrated prompt. Shared by every rating dialog (customer→driver,
 *  driver→customer, merchant on-behalf) so the vocabulary never drifts. */
export const RATING_LABELS = ['Tap a star to rate', 'Very poor', 'Poor', 'Okay', 'Good', 'Excellent'];

/** Preset chips offered when rating a CUSTOMER's reputation. Used verbatim by
 *  the driver's post-delivery dialog and the merchant's on-behalf dialog so a
 *  customer's ratings read the same regardless of who left them. (The
 *  customer→driver review has its own driver-centric tag set.) */
export const CUSTOMER_RATING_TAGS = [
  'Easy to reach',
  'Clear instructions',
  'Polite',
  'Accurate address',
  'Ready on arrival',
  'Hard to reach',
  'Unclear address',
] as const;

const ClickableStar: React.FC<{
  index: number;
  active: boolean;
  onClick: (index: number) => void;
  onHover: (index: number) => void;
}> = ({ index, active, onClick, onHover }) => (
  <button
    type="button"
    onClick={() => onClick(index)}
    onMouseEnter={() => onHover(index)}
    onMouseLeave={() => onHover(0)}
    aria-label={`Rate ${index} star${index === 1 ? '' : 's'}`}
    className="rounded-md p-1 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-amber-300"
  >
    <svg
      className={`h-8 w-8 transition-colors ${active ? 'text-amber-400' : 'text-gray-200 dark:text-slate-700'}`}
      fill="currentColor"
      viewBox="0 0 20 20"
    >
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z" />
    </svg>
  </button>
);

/**
 * The tappable 1–5 star row every rating dialog renders. Hover state is
 * parent-owned so callers can echo the hovered value in their helper label
 * (`RATING_LABELS[hover || value]`). Single source for the star glyph, size,
 * amber palette, and hover/focus behavior.
 */
const StarRatingInput: React.FC<{
  value: number;
  hover: number;
  onChange: (n: number) => void;
  onHoverChange: (n: number) => void;
  className?: string;
}> = ({ value, hover, onChange, onHoverChange, className = '' }) => {
  const display = hover || value;
  return (
    <div
      className={`flex items-center gap-1 ${className}`}
      onMouseLeave={() => onHoverChange(0)}
      role="radiogroup"
      aria-label="Rating"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <ClickableStar key={n} index={n} active={n <= display} onClick={onChange} onHover={onHoverChange} />
      ))}
    </div>
  );
};

export default StarRatingInput;
