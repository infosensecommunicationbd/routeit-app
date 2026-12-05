import React, { useState } from 'react';
import { LANGUAGE_OPTIONS } from '../constants';
import { updateDriverPreferences } from '../../../../../services/driverApp';

interface Props {
  locale: string;
  setLocale: (code: 'en' | 'km') => void;
  t: (key: string) => string;
  onSaved: (message: string) => void;
}

const LanguageTab: React.FC<Props> = ({ locale, setLocale, t, onSaved }) => {
  // A save FAILURE must NOT be routed through onSaved — the page-level feedback
  // banner is always styled as a green "success" notice, so a failure there
  // looked like it succeeded. Keep failures in a local rose banner instead.
  const [error, setError] = useState<string | null>(null);

  return (
  <div className="space-y-6">
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="text-[14px] font-bold text-gray-900">{t('driver.settings.language')}</h3>
        <p className="text-[11px] text-gray-500 mt-1">{t('driver.settings.languageHint')}</p>
        {/* Khmer here is written by hand. Screens not translated yet stay in English. */}
        {locale !== 'en' && (
          <p className="text-[11px] text-gray-500 mt-1">Screens that are not translated yet stay in English.</p>
        )}
      </div>
      <div className="p-6 space-y-2">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
            {error}
          </div>
        )}
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = locale === opt.code;
          return (
            <button
              key={opt.code}
              onClick={() => {
                // Update the device locale immediately (optimistic), then persist
                // to the drivers.language column so the choice round-trips to
                // other web clients + the mobile app — previously this only wrote
                // localStorage yet still flashed "saved".
                setLocale(opt.code);
                setError(null);
                updateDriverPreferences({ language: opt.code })
                  .then(() => onSaved('Language'))
                  .catch(() => setError('Could not save language. Please try again.'));
              }}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg border transition-all ${
                active ? 'border-[#2548AB] bg-[#2548AB]/5' : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <div className="text-left">
                <p className={`text-[13px] font-semibold ${active ? 'text-[#2548AB]' : 'text-gray-900'}`}>{opt.native}</p>
                <p className="text-[11px] text-gray-500">{opt.label}</p>
              </div>
              {active && (
                <svg className="w-5 h-5 text-[#2548AB]" fill="none" stroke="currentColor" strokeWidth={2.25} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </div>
  </div>
  );
};

export default LanguageTab;
