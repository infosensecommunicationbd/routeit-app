import React, { useMemo, useState } from 'react';
import { getAuthSession } from '../../../../../services/auth';
import { updateDriverPreferences } from '../../../../../services/driverApp';
import { useDarkMode } from '../../../../../utils/dashboardDarkMode';
import DarkModeToggle from '../../../../../components/common/DarkModeToggle';
import ToggleRow from './ToggleRow';

const AppearanceTab: React.FC = () => {
  // Share the driver module's scoped dark-mode state so this settings row and
  // the driver header toggle stay in sync. (Previously this row wrote its own
  // `routeit_driver_dark_mode` key and toggled the wrong DOM class, so it drifted
  // out of sync with the header.)
  const userId = useMemo(() => getAuthSession()?.user?.id ?? null, []);
  const { isDarkMode, toggleDarkMode } = useDarkMode({ module: 'driver', userId });

  // Back the "Low data mode" row with real state so the toggle visibly flips.
  // Seeded from the persisted localStorage key (the settings hook mirrors the
  // server value into it on load); previously the row read localStorage inline
  // with no state, so toggling never re-rendered the switch.
  const [lowData, setLowData] = useState<boolean>(() => {
    try { return localStorage.getItem('routeit_driver_low_data') === '1'; } catch { return false; }
  });

  const handleToggleDark = () => {
    const next = !isDarkMode;
    toggleDarkMode();
    void updateDriverPreferences({ dark_mode: next }).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-[14px] font-bold text-gray-900">Appearance & data</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">Tune visuals and bandwidth usage.</p>
        </div>
        <div className="p-6 space-y-4">
          {/* Dark mode uses the single shared DarkModeToggle so it matches the
              header toggle exactly and shares the same scoped preference. */}
          <div className="flex items-start justify-between gap-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-gray-900">Dark mode</p>
              <p className="text-[11px] text-gray-500 mt-0.5">Switch the driver app to a low-light palette.</p>
            </div>
            <DarkModeToggle isDarkMode={isDarkMode} onToggle={handleToggleDark} />
          </div>
          <ToggleRow
            title="Low data mode"
            description="Skip auto-loading photos and use lower-resolution maps when on mobile data."
            value={lowData}
            onChange={(v) => {
              setLowData(v);
              try { localStorage.setItem('routeit_driver_low_data', v ? '1' : '0'); } catch { /* ignore */ }
              void updateDriverPreferences({ low_data_mode: v }).catch(() => {});
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default AppearanceTab;
