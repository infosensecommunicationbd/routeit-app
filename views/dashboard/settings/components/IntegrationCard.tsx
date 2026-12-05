import React from 'react';
import { IntegrationIcon } from './Icons';
import { formatMerchantDateTime, parseServerDate } from '../../../../utils/date';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import ConnectionStatusBadge from '../../../../components/common/ConnectionStatusBadge';
import CollapseChevron from '../../../../components/common/CollapseChevron';

export interface IntegrationField {
  key: string;
  label: string;
  type: 'text' | 'password' | 'url';
  placeholder?: string;
  /** One line under the field saying what it is for. */
  hint?: string;
}

interface Props {
  slug: string;
  name: string;
  description: string;
  enabled: boolean;
  config: Record<string, string>;
  fields: IntegrationField[];
  lastSyncedAt?: string | null;
  isSaving: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  onEnabledChange: (next: boolean) => void;
  onConfigChange: (field: string, value: string) => void;
  onSave: () => void;
  /** Plain-words setup help shown above the fields. */
  help?: string[];
  /** True when the server holds saved details for this integration. */
  hasSavedDetails?: boolean;
  /** Removes everything saved for this integration. Offered only when something is saved. */
  onDisconnect?: () => void;
}

/**
 * One connectable service, progressive-disclosure style: the collapsed card
 * shows only icon, name, a connection status, and a connect/manage affordance.
 * The credentials are revealed only when the merchant expands it — so the grid
 * reads as a clean set of services rather than a wall of API-key inputs.
 */
const IntegrationCard: React.FC<Props> = ({
  slug,
  name,
  description,
  enabled,
  config,
  fields,
  lastSyncedAt,
  isSaving,
  expanded,
  onToggleExpand,
  onEnabledChange,
  onConfigChange,
  onSave,
  help,
  hasSavedDetails = false,
  onDisconnect,
}) => {
  const [confirmingRemoval, setConfirmingRemoval] = React.useState(false);

  return (
    <div
      className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all ${
        enabled ? 'border-gray-200' : 'border-dashed border-gray-300'
      }`}
    >
      {/* Collapsed header — the whole row toggles the credential panel */}
      <button
        type="button"
        onClick={onToggleExpand}
        aria-expanded={expanded}
        // Where the setup guide puts the focus, e.g. `integration-stripe`.
        data-setup-anchor={`integration-${slug}`}
        className="w-full flex items-center gap-3 p-5 text-left hover:bg-gray-50/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/30"
      >
        <IntegrationIcon type={slug} name={name} />
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold text-gray-900">{name}</p>
          <p className="text-[11px] text-gray-500 mt-0.5 truncate">{description}</p>
        </div>
        <ConnectionStatusBadge connected={enabled} />
        <CollapseChevron open={expanded} />
      </button>

      {/* Revealed on expand */}
      {expanded && (
        <div className="px-5 pb-5 border-t border-gray-100">
          <div className="flex items-center justify-between py-4">
            <span className="text-[12px] font-medium text-gray-700">Enable {name}</span>
            <ToggleSwitch checked={enabled} onChange={onEnabledChange} label={`Enable ${name}`} />
          </div>

          {help && help.length > 0 && (
            <div className="mb-4 space-y-1.5 rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2.5">
              {help.map((line) => (
                <p key={line} className="text-[11px] leading-relaxed text-gray-700">{line}</p>
              ))}
            </div>
          )}

          {fields.length > 0 && (
            <div className="space-y-2.5">
              {fields.map((field) => (
                <div key={field.key}>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1 tracking-wide">{field.label}</label>
                  <input
                    type={field.type === 'password' ? 'password' : field.type === 'url' ? 'url' : 'text'}
                    value={config[field.key] ?? ''}
                    onChange={(e) => onConfigChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    // Keys and addresses are shown exactly as typed or as the
                    // provider writes them, never re-cased.
                    data-no-sentence-case="true"
                    autoComplete="off"
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all"
                  />
                  {field.hint && <p className="mt-1 text-[10px] leading-tight text-gray-500">{field.hint}</p>}
                </div>
              ))}
              <p className="text-[10px] text-gray-400 leading-tight">Secrets are stored encrypted. Saved values appear masked as <span className="font-mono">***last4</span>; leave them as-is to keep the existing credential.</p>
            </div>
          )}

          {lastSyncedAt && (
            <p className="text-[11px] text-gray-500 mt-3">Last synced: {formatMerchantDateTime(parseServerDate(lastSyncedAt))}</p>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="mt-4 w-full py-2 text-[12px] font-medium rounded-lg bg-[#2548AB] text-white hover:bg-[#1a3278] shadow-sm transition-colors disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : 'Save'}
          </button>

          {onDisconnect && hasSavedDetails && (
            confirmingRemoval ? (
              <div className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5">
                <p className="text-[11px] font-medium text-red-700">
                  Remove everything saved for {name}? You can connect it again later by entering the details again.
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setConfirmingRemoval(false); onDisconnect(); }}
                    disabled={isSaving}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingRemoval(false)}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Keep
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingRemoval(true)}
                className="mt-3 w-full text-center text-[11px] font-medium text-gray-500 hover:text-red-600"
              >
                Remove saved details
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
};

export default IntegrationCard;
