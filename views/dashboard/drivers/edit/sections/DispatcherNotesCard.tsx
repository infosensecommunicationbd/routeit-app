import React from 'react';
import { INPUT_CLS } from './constants';

export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 50;

interface DispatcherNotesCardProps {
  dispatcherNotes: string;
  tags: string[];
  newTag: string;
  onDispatcherNotesChange: (v: string) => void;
  onNewTagChange: (v: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
}

const DispatcherNotesCard: React.FC<DispatcherNotesCardProps> = ({
  dispatcherNotes,
  tags,
  newTag,
  onDispatcherNotesChange,
  onNewTagChange,
  onAddTag,
  onRemoveTag,
}) => {
  const trimmed = newTag.trim();
  const atTagLimit = tags.length >= MAX_TAGS;
  const canAdd = !!trimmed && trimmed.length <= MAX_TAG_LENGTH && !tags.includes(trimmed) && !atTagLimit;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h2 className="text-[13px] font-semibold text-gray-900">Dispatcher notes &amp; tags</h2>
        <p className="text-[11px] text-gray-500 mt-0.5">Internal only — never shown to the driver.</p>
      </div>
      <div className="p-5 space-y-4">
        <div>
          <label className="block text-[11px] font-semibold text-gray-700 mb-1.5">Dispatcher notes</label>
          <textarea
            value={dispatcherNotes}
            onChange={(e) => onDispatcherNotesChange(e.target.value)}
            rows={4}
            placeholder="Add private notes about this driver for your dispatch team…"
            className={`${INPUT_CLS} resize-y`}
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-700 mb-1.5">Tags</label>
          {tags.length === 0 ? (
            <p className="text-[12px] text-gray-400 italic mb-2">No tags yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2 mb-2">
              {tags.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1.5 text-[11px] bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg font-medium border border-blue-100">
                  {tag}
                  <button type="button" onClick={() => onRemoveTag(tag)} className="ml-0.5 text-blue-400 hover:text-red-500 transition-colors">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <input
              value={newTag}
              onChange={(e) => onNewTagChange(e.target.value.slice(0, MAX_TAG_LENGTH))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onAddTag();
                }
              }}
              maxLength={MAX_TAG_LENGTH}
              disabled={atTagLimit}
              placeholder={atTagLimit ? `Tag limit reached (${MAX_TAGS})` : 'Add a tag (e.g. weekend, VIP)'}
              className={`${INPUT_CLS} disabled:bg-gray-50 disabled:text-gray-400`}
            />
            <button
              type="button"
              onClick={onAddTag}
              disabled={!canAdd}
              className="shrink-0 px-3 py-2 text-[11px] font-semibold bg-[#2548AB] text-white rounded-lg hover:bg-[#1e3d8f] transition-colors disabled:opacity-50"
            >
              Add
            </button>
          </div>
          <p className="text-[10px] text-gray-400 mt-1.5">{tags.length}/{MAX_TAGS} tags · up to {MAX_TAG_LENGTH} characters each.</p>
        </div>
      </div>
    </div>
  );
};

export default DispatcherNotesCard;
