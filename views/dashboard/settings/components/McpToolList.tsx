import React from 'react';

interface Tool {
  name: string;
  description: string;
  /** True for a tool that changes something. Absent on an older API = false. */
  changes?: boolean;
}

interface Props {
  tools: Tool[];
  /** Whether the store lets assistants change things. */
  canChange: boolean;
  refreshing: boolean;
  refreshDisabled: boolean;
  onRefresh: () => void;
}

const Chips: React.FC<{ tools: Tool[]; muted?: boolean }> = ({ tools, muted = false }) => (
  <div className="flex flex-wrap gap-1.5">
    {tools.map((tool) => (
      <span
        key={tool.name}
        title={tool.description}
        data-no-sentence-case="true"
        className={`text-[10px] font-mono border rounded-full px-2 py-0.5 ${
          muted ? 'bg-white border-dashed border-gray-200 text-gray-400' : 'bg-gray-50 border-gray-200 text-gray-600'
        }`}
      >
        {tool.name}
      </span>
    ))}
  </div>
);

/**
 * The tools a connected assistant has, in two groups: the ones that look
 * things up and the ones that change something. The second group is shown
 * even when changes are not allowed, greyed out, so the store can see what
 * "read and change" would add before choosing it.
 */
const McpToolList: React.FC<Props> = ({ tools, canChange, refreshing, refreshDisabled, onRefresh }) => {
  const reading = tools.filter((tool) => !tool.changes);
  const changing = tools.filter((tool) => tool.changes);

  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-[11px] font-semibold text-gray-700 tracking-wide">Look things up ({reading.length})</p>
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshDisabled}
            className="text-[11px] font-medium text-[#2548AB] hover:underline disabled:opacity-50"
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
        <Chips tools={reading} />
      </div>

      {changing.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold text-gray-700 tracking-wide mb-1.5">
            Change things ({changing.length})
            {!canChange && <span className="ml-1.5 font-normal text-gray-400">Not available while assistants are read only</span>}
          </p>
          <Chips tools={changing} muted={!canChange} />
        </div>
      )}

      <p className="text-[10px] text-gray-400">New tools added to the platform appear here and in your AI assistant automatically.</p>
    </div>
  );
};

export default McpToolList;
