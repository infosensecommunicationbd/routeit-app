import React, { useState } from 'react';
import { ALL_TAGS } from '../constants';
// Tooltip + its copy now live in components/common so the read-only customer
// Tags section quotes the identical panel. Rendered output here is unchanged.
import { TagTooltip, NOTIFY_CUSTOMER_TOOLTIP } from '../../../../components/common/TagTooltip';

export const TagChips: React.FC<{ tags: string[] }> = ({ tags }) => {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1 mt-0.5">
      {tags.map(t => {
        const chip = <span key={t} className="px-1.5 py-0.5 text-[11px] font-medium bg-violet-50 text-violet-600 rounded border border-violet-200">{t}</span>;
        return t === 'Notify customer'
          ? <TagTooltip key={t} text={NOTIFY_CUSTOMER_TOOLTIP}>{chip}</TagTooltip>
          : chip;
      })}
    </div>
  );
};

export const TagEditor: React.FC<{
  tags: string[];
  onChange: (tags: string[]) => void;
  /** Read-only chips shown alongside the editable tags — the parcel handling
   *  flags (Fragile, Temperature sensitive, …) the merchant picked in the same
   *  wizard "Tags" strip. They live on the order's `handling` field (not
   *  `tags`), so the Tags section here shows them for parity but doesn't let
   *  them be removed inline (that happens in the edit wizard). */
  readOnlyTags?: string[];
}> = ({ tags, onChange, readOnlyTags = [] }) => {
  const [adding, setAdding] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const available = ALL_TAGS.filter(t => !tags.includes(t));
  // De-dupe: never repeat a handling label already present as a tag.
  const extraReadOnly = readOnlyTags.filter((t) => !tags.includes(t));

  const addTag = (raw: string) => {
    const next = raw.trim();
    if (!next) return;
    if (tags.includes(next)) return;
    onChange([...tags, next]);
  };

  const commitCustom = () => {
    const value = customInput.trim();
    if (!value) return;
    addTag(value);
    setCustomInput('');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-medium text-gray-500">Tags</span>
        {!adding ? (
          <button onClick={() => setAdding(true)} className="text-[11px] font-medium text-[#2548AB] hover:text-[#1a3278]">+ Add tag</button>
        ) : (
          <button onClick={() => { setAdding(false); setCustomInput(''); }} className="text-[11px] font-medium text-gray-500 hover:text-gray-700">Done</button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tags.map(t => {
          const chip = (
            <span key={t} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-violet-50 text-violet-600 rounded-lg border border-violet-200">
              {t}
              <button onClick={() => onChange(tags.filter(x => x !== t))} className="ml-0.5 text-violet-400 hover:text-red-500">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </span>
          );
          return t === 'Notify customer'
            ? <TagTooltip key={t} text={NOTIFY_CUSTOMER_TOOLTIP}>{chip}</TagTooltip>
            : chip;
        })}
        {/* Handling flags from the same wizard Tags strip — read-only here (amber
            to distinguish them from the editable reporting tags). */}
        {extraReadOnly.map((t) => (
          <span key={`ro-${t}`} title="Parcel handling — edit in the order wizard" className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-amber-50 text-amber-700 rounded-lg border border-amber-200">
            {t}
          </span>
        ))}
        {tags.length === 0 && extraReadOnly.length === 0 && !adding && <span className="text-[11px] text-gray-300">No tags</span>}
      </div>
      {adding && (
        <div className="mt-2 space-y-2">
          {available.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {available.map(t => (
                <button
                  key={t}
                  onClick={() => addTag(t)}
                  className="px-2 py-1 text-[11px] font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-violet-50 hover:text-violet-600 hover:border-violet-200 transition-all"
                >
                  + {t}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); commitCustom(); }
                if (e.key === 'Escape') { setCustomInput(''); }
              }}
              placeholder="Custom tag, press Enter to add"
              className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded-lg border border-gray-200 bg-white text-gray-700 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all"
            />
            <button
              onClick={commitCustom}
              disabled={!customInput.trim()}
              className="px-2 py-1 text-[11px] font-medium rounded-lg border border-[#2548AB]/20 bg-[#2548AB] text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#1e3d8f] transition-all"
            >
              Add
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
