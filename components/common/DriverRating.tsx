import React from 'react';

/**
 * Driver star-rating chip — an amber star followed by the driver's average
 * rating to one decimal place.
 *
 * Single source of truth for how a driver rating is shown, so every surface
 * that displays it (the Drivers table, the Orders driver column, …) stays
 * visually identical and reads the same backend `rating` field. Callers decide
 * whether to render it for unrated drivers by gating on the value themselves.
 */
const DriverRating: React.FC<{
  rating: number | null | undefined;
  className?: string;
}> = ({ rating, className = '' }) => {
  const value = Number(rating) || 0;
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <svg className="w-3 h-3 text-amber-400" viewBox="0 0 20 20" fill="currentColor">
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
      </svg>
      <span className="text-[11px] font-bold text-gray-900 dark:text-slate-100">{value.toFixed(1)}</span>
    </span>
  );
};

export default DriverRating;
