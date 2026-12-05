
import React, { useState, useEffect } from 'react';
import { ViewPath } from '../../types';
import ToggleSwitch from './ToggleSwitch';

interface CookieConsentProps {
  onNavigate: (path: ViewPath) => void;
  forceShow?: boolean;
  onClose?: () => void;
}

interface CookiePreference {
  id: string;
  title: string;
  description: string;
  required: boolean;
  enabled: boolean;
}

const CookieConsent: React.FC<CookieConsentProps> = ({ onNavigate, forceShow, onClose }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreference[]>([
    {
      id: 'essential',
      title: 'Essential cookies',
      description: 'Necessary for the website to function properly.',
      required: true,
      enabled: true
    },
    {
      id: 'analytics',
      title: 'Analytics cookies',
      description: 'Help us understand visitor interactions anonymously.',
      required: false,
      enabled: true
    },
    {
      id: 'marketing',
      title: 'Marketing cookies',
      description: 'Used for relevant and engaging advertisements.',
      required: false,
      enabled: false
    }
  ]);

  useEffect(() => {
    const consent = localStorage.getItem('routeit-cookie-consent');
    if (!consent || forceShow) {
      const timer = setTimeout(() => setIsVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [forceShow]);

  const handleAcceptAll = () => {
    const updated = preferences.map(p => ({ ...p, enabled: true }));
    setPreferences(updated);
    saveConsent(updated);
  };

  const handleSavePreferences = () => {
    saveConsent(preferences);
  };

  const saveConsent = (p: CookiePreference[]) => {
    localStorage.setItem('routeit-cookie-consent', JSON.stringify(p));
    setIsVisible(false);
    setIsExpanded(false);
    if (onClose) onClose();
  };

  const togglePreference = (id: string) => {
    setPreferences(prev => prev.map(p => 
      p.id === id && !p.required ? { ...p, enabled: !p.enabled } : p
    ));
  };

  if (!isVisible && !forceShow) return null;

  const showOverlay = isVisible || forceShow;

  return (
    <>
      {/* Immersive Background Blur Backdrop */}
      <div 
        className={`fixed inset-0 bg-slate-900/30 backdrop-blur-md z-[2000] transition-opacity duration-500 ease-in-out ${showOverlay ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={() => { if(isExpanded) setIsExpanded(false); }}
      />

      {/* Main Modal - Compact, Wide, and Small Buttons */}
      <div 
        className={`fixed z-[2001] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-700 cubic-bezier(0.23, 1, 0.32, 1)
          w-[calc(100vw-48px)] sm:w-[580px] max-h-[85vh] overflow-y-auto
          bg-white rounded-[56px] shadow-[0_30px_90px_-20px_rgba(0,0,0,0.3)] border border-white/40 flex flex-col p-8 sm:p-10
          ${showOverlay ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'}
        `}
      >
        <div className="flex flex-row items-center gap-6 mb-6">
          {/* Sized down icon for compact feel */}
          <div className="w-16 h-16 bg-brand-gradient rounded-[24px] flex items-center justify-center text-white shadow-xl shrink-0 relative overflow-hidden">
             <div className="absolute inset-0 bg-linear-to-br from-white/20 to-transparent"></div>
             <svg className="w-8 h-8 relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
             </svg>
          </div>
          <div className="text-left">
            <h3 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight mb-1">Cookie preferences</h3>
            <p className="text-slate-500 text-sm font-medium leading-relaxed max-w-sm">
              We use cookies to enhance your experience and analyze traffic. By clicking "accept all", you consent to our use of cookies.
            </p>
          </div>
        </div>

        {isExpanded && (
          <div className="space-y-2 mb-6 animate-in fade-in slide-in-from-top-1 duration-300">
            {preferences.map((pref) => (
              <div key={pref.id} className="p-3.5 bg-slate-50/50 rounded-[24px] border border-slate-100/50 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">{pref.title}</h4>
                  <p className="text-xs text-slate-400 font-medium">{pref.description}</p>
                </div>
                <ToggleSwitch
                  checked={pref.enabled}
                  onChange={() => togglePreference(pref.id)}
                  tone="success"
                  disabled={pref.required}
                  label={pref.title}
                />
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <button 
            onClick={handleAcceptAll}
            className="w-full bg-brand-gradient text-white py-3.5 rounded-[22px] font-bold text-lg shadow-lg hover:scale-[1.01] active:scale-[0.99] transition-all"
          >
            Accept all
          </button>
          
          <div className="flex gap-2">
            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              className="flex-1 bg-slate-50 text-slate-700 py-3 rounded-[20px] font-bold text-xs hover:bg-slate-100 transition-all text-center"
            >
              {isExpanded ? 'Hide details' : 'Manage settings'}
            </button>
            {isExpanded && (
              <button 
                onClick={handleSavePreferences}
                className="flex-1 bg-slate-900 text-white py-3 rounded-[20px] font-bold text-xs shadow-md"
              >
                Save choices
              </button>
            )}
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-slate-50 text-center">
          <p className="text-[11px] text-slate-400 font-black uppercase tracking-[0.2em] leading-relaxed">
            By using Routeit, you agree to our <br />
            <button onClick={() => onNavigate('privacy')} className="text-[#2548AB] hover:text-[#00B7D1] transition-colors font-black mx-1">Privacy policy</button> 
            <span className="text-slate-200">&</span> 
            <button onClick={() => onNavigate('terms')} className="text-[#2548AB] hover:text-[#00B7D1] transition-colors font-black mx-1">Terms of service</button>
          </p>
        </div>
      </div>
    </>
  );
};

export default CookieConsent;
