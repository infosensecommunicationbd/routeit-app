import React from 'react';

/** Amber 1-5 star strip — the same glyph the customer review modal draws. */
const ReviewStars: React.FC<{ rating: number; size?: 'sm' | 'md' }> = ({ rating, size = 'sm' }) => {
  const sz = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <div className="flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          aria-hidden="true"
          className={`${sz} ${n <= rating ? 'text-amber-400' : 'text-gray-200 dark:text-slate-700'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z" />
        </svg>
      ))}
    </div>
  );
};

export default ReviewStars;
