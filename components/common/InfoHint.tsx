import React, { useState } from 'react';

export const InfoHint: React.FC<{ text: string }> = ({ text }) => {
  const [open, setOpen] = useState(false);
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={text}
        onClick={(event) => { event.stopPropagation(); setOpen((prev) => !prev); }}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-slate-500 transition hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 16v-4m0-4h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <span className={`pointer-events-none absolute left-1/2 top-[calc(100%+6px)] z-20 w-52 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-2 text-[10px] font-medium leading-4 text-white shadow-xl group-hover:block ${open ? 'block' : 'hidden'}`}>
        {text}
        <span className="absolute -top-1 left-1/2 -translate-x-1/2 h-2 w-2 rotate-45 bg-slate-900" />
      </span>
    </span>
  );
};

export const InfoTooltip: React.FC<{ text: string }> = ({ text }) => <InfoHint text={text} />;

export default InfoHint;
