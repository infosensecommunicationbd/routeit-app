import React from 'react';

const EditingBadge: React.FC = () => (
  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 tracking-wider dark:bg-amber-900 dark:text-amber-200">
    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
    EDITING
  </span>
);

export default EditingBadge;
