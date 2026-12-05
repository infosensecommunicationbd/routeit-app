import React from 'react';
import { ViewPath, Language } from '../../types';
import { translations } from '../../translations';

interface GetStartedViewProps {
  onNavigate: (path: ViewPath) => void;
  onBack: () => void;
  currentLang?: Language;
}

const GetStartedView: React.FC<GetStartedViewProps> = ({ onNavigate, onBack, currentLang = 'en' }) => {
  const t = translations[currentLang].getStarted;
  const common = translations[currentLang].common;

  const options = [
    {
      id: 'auth-user',
      title: t.userTitle,
      description: t.userDesc,
      icon: (
        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
      cta: t.userCTA,
      hoverBg: 'group-hover:bg-blue-50',
      hoverIcon: 'group-hover:text-[#2548AB]'
    },
    {
      id: 'auth-driver',
      title: t.driverTitle,
      description: t.driverDesc,
      icon: (
        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ),
      cta: t.driverCTA,
      hoverBg: 'group-hover:bg-purple-50',
      hoverIcon: 'group-hover:text-[#9333EA]'
    },
    {
      id: 'auth-merchant',
      title: t.merchantTitle,
      description: t.merchantDesc,
      icon: (
        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      ),
      cta: t.merchantCTA,
      hoverBg: 'group-hover:bg-cyan-50',
      hoverIcon: 'group-hover:text-[#2548AB]'
    },
    {
      id: 'download',
      title: t.downloadTitle,
      description: t.downloadDesc,
      icon: (
        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
      cta: t.downloadCTA,
      hoverBg: 'group-hover:bg-green-50',
      hoverIcon: 'group-hover:text-[#00C966]'
    }
  ];

  return (
    <div className="pt-28 pb-20 min-h-screen mesh-gradient overflow-hidden flex flex-col items-center">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
        <h1 className="text-3xl lg:text-5xl font-bold text-slate-900 mb-6 tracking-tight font-['Space_Grotesk'] leading-tight">
          {t.title1} <span className="text-brand-gradient">{t.title2}</span>
        </h1>
        <p className="text-xl text-slate-500 max-w-2xl mx-auto font-medium mb-16">
          {t.description}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {options.map((opt) => (
            <div
              key={opt.id}
              onClick={() => {
                if (opt.id === 'download') {
                  window.location.assign('/download-app');
                  return;
                }
                if (opt.id === 'auth-driver') {
                  window.location.assign('/signup');
                  return;
                }
                window.location.assign('/signup');
              }}
              className="group bg-white p-10 rounded-[15px] border border-slate-100 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 cursor-pointer flex flex-col items-center text-center"
            >
              <div className={`w-20 h-20 bg-slate-50 rounded-[15px] flex items-center justify-center text-slate-300 ${opt.hoverBg} ${opt.hoverIcon} group-hover:shadow-xl transition-all duration-500 mb-8`}>
                {opt.icon}
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-4 font-['Space_Grotesk']">{opt.title}</h3>
              <p className="text-slate-500 font-medium mb-10">{opt.description}</p>
              <div className="mt-auto w-full">
                <div className="btn-ui btn-ui-lg bg-brand-gradient text-white rounded-[15px] font-bold transition-all shadow-lg active:scale-95">
                  {opt.cta}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default GetStartedView;
