import React from 'react';

export type McpAccess = 'read' | 'write';

interface Props {
  access: McpAccess;
  disabled?: boolean;
  /** Asked for, not applied: the card confirms before allowing changes. */
  onChoose: (next: McpAccess) => void;
}

const OPTIONS: Array<{ value: McpAccess; title: string; detail: string }> = [
  {
    value: 'read',
    title: 'Read only',
    detail: 'Assistants can look things up: orders, drivers, customers, refunds, payouts and figures. Nothing can be changed.',
  },
  {
    value: 'write',
    title: 'Read and change',
    detail:
      'Assistants can also place, edit and cancel orders, assign drivers, move orders forward, add and edit customers, send messages and change alert settings.',
  },
];

/**
 * What a connected AI assistant may do: read only, or read and change.
 *
 * Separate from the on/off switch on purpose. Turning MCP on lets an
 * assistant see the business; that should not by itself let it cancel an
 * order. A connection starts read only.
 */
const McpAccessMode: React.FC<Props> = ({ access, disabled = false, onChoose }) => (
  <div>
    <p className="text-[11px] font-semibold text-gray-700 tracking-wide mb-1.5">What assistants may do</p>
    <div role="radiogroup" aria-label="What assistants may do" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {OPTIONS.map((option) => {
        const selected = access === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled || selected}
            onClick={() => onChoose(option.value)}
            className={`rounded-lg border p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/30 disabled:cursor-default ${
              selected ? 'border-[#2548AB] bg-blue-50/40 ring-1 ring-[#2548AB]/20' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50/50'
            }`}
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-[#2548AB]' : 'border-gray-300'}`}
              >
                {selected && <span className="h-1.5 w-1.5 rounded-full bg-[#2548AB]" />}
              </span>
              <span className="text-[12px] font-semibold text-gray-900">{option.title}</span>
            </span>
            <span className="mt-1 block text-[11px] leading-relaxed text-gray-500">{option.detail}</span>
          </button>
        );
      })}
    </div>
    <p className="mt-1.5 text-[10px] leading-relaxed text-gray-400">
      Refunds, payouts, deleting, staff and credentials are never available to an assistant. Those stay in Routeit.
    </p>
  </div>
);

export default McpAccessMode;
