import React, { useState } from 'react';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import { DriverShareField } from './DriverShareField';

/* ------------------------------------------------------------------ */
/*  SVG Icon Components                                                */
/* ------------------------------------------------------------------ */

const LocationIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
    <circle cx="12" cy="9" r="2.5" />
  </svg>
);

const StarBadgeIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.77 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z" />
  </svg>
);

const RefreshIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 4v6h6" />
    <path d="M3.51 15a9 9 0 100-6.36L1 10" />
  </svg>
);

const MapPinIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 1118 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const ShieldCheckIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

/* ------------------------------------------------------------------ */
/*  Helper                                                              */
/* ------------------------------------------------------------------ */

const getRuleIcon = (key: string) => {
  switch (key) {
    case 'autoAssignNearest': return <LocationIcon className="w-5 h-5 text-blue-600" />;
    case 'prioritizeHighestRated': return <StarBadgeIcon className="w-5 h-5 text-amber-500" />;
    case 'roundRobin': return <RefreshIcon className="w-5 h-5 text-violet-600" />;
    case 'respectZoneRestrictions': return <MapPinIcon className="w-5 h-5 text-emerald-600" />;
    default: return null;
  }
};

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export interface AssignmentRules {
  autoAssignNearest: boolean;
  prioritizeHighestRated: boolean;
  roundRobin: boolean;
  respectZoneRestrictions: boolean;
  /**
   * Driver's cut of the delivery fee, as a whole percentage. Optional so a
   * caller that only holds the four boolean toggles can still open the modal —
   * the pay section is then hidden rather than rendering a made-up rate.
   */
  driverSharePercent?: number;
  /**
   * Whether a driver must enter the customer's delivery code to complete an
   * order. Optional for the same reason as the share: a caller that does not
   * hold it gets no switch rather than one showing a guessed state.
   */
  requireDeliveryCode?: boolean;
}

/** One switch row: icon, label, description and the toggle itself. */
const RuleRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  desc: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ icon, label, desc, checked, onChange }) => (
  <div
    className={`flex items-start gap-3 p-3 rounded-lg transition-colors cursor-pointer ${
      checked ? 'bg-blue-50/60' : 'hover:bg-gray-50'
    }`}
    onClick={() => onChange(!checked)}
  >
    <div className={`w-8 h-8 flex-shrink-0 rounded-lg flex items-center justify-center mt-0.5 ${
      checked ? 'bg-white shadow-sm border border-gray-100' : 'bg-gray-100'
    }`}>
      {icon}
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-[11px] font-semibold text-gray-900">{label}</p>
      <p className="text-[11px] text-gray-500 mt-0.5">{desc}</p>
    </div>
    <ToggleSwitch checked={checked} onChange={onChange} label={label} className="mt-1" />
  </div>
);

interface AssignmentRulesModalProps {
  rules: AssignmentRules;
  onSave: (rules: AssignmentRules) => void;
  onClose: () => void;
}

export const AssignmentRulesModal: React.FC<AssignmentRulesModalProps> = ({ rules, onSave, onClose }) => {
  const [localRules, setLocalRules] = useState<AssignmentRules>({ ...rules });

  const ruleDefinitions = [
    { key: 'autoAssignNearest' as const, label: 'Auto-assign nearest driver', desc: 'Assign the closest available driver to new deliveries' },
    { key: 'prioritizeHighestRated' as const, label: 'Prioritize highest-rated', desc: 'Give priority to drivers with higher ratings' },
    { key: 'roundRobin' as const, label: 'Round-robin assignment', desc: 'Distribute deliveries evenly among drivers' },
    { key: 'respectZoneRestrictions' as const, label: 'Respect zone restrictions', desc: 'Only assign drivers within their designated zones' },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl animate-modal" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-[12px] font-bold text-gray-900">Auto-assign rules</h2>
            <p className="text-xs text-gray-500">Configure how deliveries are automatically assigned</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg hover:bg-gray-100">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-4 space-y-1">
          {ruleDefinitions.map((rule) => (
            <RuleRow
              key={rule.key}
              icon={getRuleIcon(rule.key)}
              label={rule.label}
              desc={rule.desc}
              checked={!!localRules[rule.key]}
              onChange={(v) => setLocalRules(prev => ({ ...prev, [rule.key]: v }))}
            />
          ))}

          {/* Driver pay sits with the dispatch rules because it's the other
              tenant-wide setting that changes what an assignment is worth. */}
          {typeof localRules.driverSharePercent === 'number' && (
            <div className="pt-2">
              <p className="text-[11px] font-semibold text-gray-400 tracking-wider uppercase px-1 pb-1">Driver pay</p>
              <DriverShareField
                value={localRules.driverSharePercent}
                onChange={(percent) => setLocalRules((prev) => ({ ...prev, driverSharePercent: percent }))}
              />
            </div>
          )}

          {/* Not a ranking rule, but it is decided here because it changes
              what completing an assignment takes. */}
          {typeof localRules.requireDeliveryCode === 'boolean' && (
            <div className="pt-2">
              <p className="text-[11px] font-semibold text-gray-400 tracking-wider uppercase px-1 pb-1">Proof of delivery</p>
              <RuleRow
                icon={<ShieldCheckIcon className="w-5 h-5 text-[#2548AB]" />}
                label="Require a delivery code"
                desc="Customers get a 6-digit code when their order sets off, and the driver must enter it to complete the delivery. Applies to new orders."
                checked={localRules.requireDeliveryCode}
                onChange={(v) => setLocalRules((prev) => ({ ...prev, requireDeliveryCode: v }))}
              />
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-gray-100 flex items-center gap-2">
          <button onClick={onClose} className="flex-1 py-1.5 text-[11px] font-medium border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button onClick={() => { onSave(localRules); onClose(); }} className="flex-1 py-1.5 text-[11px] font-medium bg-[#2548AB] text-white rounded-lg hover:bg-[#1e3d8f] transition-colors shadow-sm">
            Save rules
          </button>
        </div>
      </div>
    </div>
  );
};
