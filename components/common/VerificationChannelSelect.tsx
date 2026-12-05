import React from 'react';

export type VerificationChannel = 'whatsapp' | 'telegram';

const CHANNEL_LABELS: Record<VerificationChannel, string> = {
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
};

interface Props {
  /** Channels available for this tenant, in priority order. */
  channels: VerificationChannel[];
  /** Currently selected channel. */
  value: VerificationChannel | undefined;
  onChange: (channel: VerificationChannel) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Segmented picker for the verification delivery channel (WhatsApp / Telegram).
 * Renders nothing when only one (or no) channel is available — the caller then
 * just uses the single channel (or lets the backend auto-select). Shown above
 * the "send code" action so the user picks where the code arrives.
 */
export const VerificationChannelSelect: React.FC<Props> = ({ channels, value, onChange, disabled, className }) => {
  if (channels.length < 2) return null;

  return (
    <div className={className}>
      <p className="mb-1.5 text-xs font-medium text-gray-600">Send code via</p>
      <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5" role="group" aria-label="Verification channel">
        {channels.map((channel) => {
          const active = value === channel;
          return (
            <button
              key={channel}
              type="button"
              disabled={disabled}
              onClick={() => onChange(channel)}
              aria-pressed={active}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                active ? 'bg-white text-[#2548AB] shadow-sm' : 'text-gray-500 hover:text-gray-700'
              } disabled:opacity-50`}
            >
              {CHANNEL_LABELS[channel]}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default VerificationChannelSelect;
