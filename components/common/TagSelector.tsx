import React, { useState } from 'react';
import { TAG_CHIPS, isPresetTag } from './tagCatalog';

interface TagSelectorProps {
  /** Selected chip values — preset chip values (handling + reporting) and any
   *  custom tags, as one flat list. */
  selected: string[];
  onChange: (next: string[]) => void;
  /** Optional class for the custom-tag text input, so callers can match their
   *  surrounding form styling. */
  inputClass?: string;
  /** Max custom/total tags. Preset chips don't count toward it. */
  maxTags?: number;
}

/**
 * Chip-based tag picker shared by the customer profile (add/edit) and mirroring
 * the Add-order wizard's Tags row (same {@link TAG_CHIPS} vocabulary). Toggling
 * a preset chip adds/removes its value; custom tags are added via the input and
 * shown as removable chips. Operates on one flat string[] — the order wizard
 * keeps handling/reporting in separate slices, but a customer's *default* tags
 * are a single list that prefill splits at order time.
 */
export const TagSelector: React.FC<TagSelectorProps> = ({
  selected,
  onChange,
  inputClass,
  maxTags = 20,
}) => {
  const [customInput, setCustomInput] = useState('');

  const toggle = (value: string) => {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  };

  const addCustom = () => {
    const next = customInput.trim();
    if (next && !selected.includes(next) && selected.length < maxTags) {
      onChange([...selected, next]);
    }
    setCustomInput('');
  };

  const customTags = selected.filter((t) => !isPresetTag(t));
  const defaultInputClass =
    'flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {TAG_CHIPS.map((chip) => {
          const isActive = selected.includes(chip.value);
          return (
            <button
              key={chip.value}
              type="button"
              onClick={() => toggle(chip.value)}
              className={`rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-all ${
                isActive
                  ? 'border-[#2548AB]/30 bg-[#2548AB]/5 text-[#2548AB] dark:border-blue-300/70 dark:bg-blue-500/30 dark:text-white'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
        {customTags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2548AB]/30 bg-[#2548AB]/5 px-3 py-1.5 text-[13px] font-medium text-[#2548AB] dark:border-blue-300/70 dark:bg-blue-500/30 dark:text-white"
          >
            {tag}
            <button
              type="button"
              onClick={() => toggle(tag)}
              aria-label={`Remove ${tag}`}
              className="ml-0.5 rounded-full text-[#2548AB]/70 transition hover:text-[#2548AB]"
            >
              <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addCustom();
            }
          }}
          placeholder="Add a custom tag and press Enter"
          className={inputClass ?? defaultInputClass}
        />
        <button
          type="button"
          onClick={addCustom}
          disabled={!customInput.trim() || selected.includes(customInput.trim()) || selected.length >= maxTags}
          className="shrink-0 rounded-lg border border-gray-200 bg-white px-3 py-2 text-[13px] font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          Add
        </button>
      </div>
    </div>
  );
};

export default TagSelector;
