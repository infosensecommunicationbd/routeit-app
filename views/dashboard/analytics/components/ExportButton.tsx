import React, { useEffect, useRef, useState } from 'react';

export const ExportButton: React.FC<{ onExport: (format: string) => void }> = ({ onExport }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors shadow-sm">
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
        Export
      </button>
      {open && (
        <div className="absolute top-full right-0 mt-1 z-50 bg-white rounded-xl border border-gray-200 shadow-xl py-1 w-40">
          {[{ label: 'CSV', format: 'csv' }].map((opt) => (
            <button key={opt.format} onClick={() => { onExport(opt.format); setOpen(false); }} className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 transition-colors text-left font-medium">
              Export as {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
