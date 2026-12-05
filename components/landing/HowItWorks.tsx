
import React from 'react';

interface HowItWorksProps {
  onNavigate?: (path: string) => void;
}

const steps = [
  {
    number: '01',
    title: 'Download app',
    desc: 'Get the Routeit app from Play Store or App Store.',
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    )
  },
  {
    number: '02',
    title: 'Request service',
    desc: 'Choose your service and enter destination.',
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    )
  },
  {
    number: '03',
    title: 'Real-time tracking',
    desc: 'Watch your delivery or ride move on the map.',
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
      </svg>
    )
  },
  {
    number: '04',
    title: 'Safe arrival',
    desc: 'Pay easily and rate your experience.',
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    )
  }
];

const HowItWorks: React.FC<HowItWorksProps> = ({ onNavigate }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div className="text-center mb-16">
        <div className="inline-block px-4 py-1.5 mb-6 text-xs font-bold text-[#2548AB] uppercase tracking-widest bg-blue-50 rounded-full border border-blue-100 shadow-sm">
          Simple process
        </div>
        <h2 className="text-4xl lg:text-5xl font-bold text-slate-900 mt-4 tracking-tight">
          How <span className="text-brand-gradient">Routeit</span> works
        </h2>
        <p className="mt-6 text-slate-500 max-w-2xl mx-auto text-lg font-medium">
          Experience the future of logistics in four simple, streamlined steps designed for your convenience.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-y-10 lg:gap-x-10 relative mb-10">
        {/* Connection Line - Desktop Only */}
        <div className="hidden lg:block absolute top-12 left-[12%] right-[12%] h-1 bg-linear-to-r from-slate-100 via-blue-50 to-slate-100 -z-0" />
        
        {steps.map((step) => (
          <div key={step.number} className="flex flex-col items-center text-center group relative z-10">
            {/* Icon Container */}
            <div className="relative mb-8">
              {/* Animated Glow on Hover */}
              <div className="absolute inset-0 bg-brand-gradient opacity-0 group-hover:opacity-20 blur-2xl transition-all duration-500 rounded-full" />
              
              <div className="w-24 h-24 bg-white border-2 border-slate-100 rounded-[15px] flex items-center justify-center text-[#2548AB] shadow-[0_15px_35px_rgba(0,0,0,0.05)] relative z-20 group-hover:border-[#00B7D1] transition-all duration-500 group-hover:-translate-y-2 group-hover:shadow-[0_25px_50px_rgba(37,72,171,0.12)]">
                {step.icon}
              </div>

              {/* Step Number */}
              <div className="absolute -top-4 -right-4 w-12 h-12 bg-brand-gradient text-white rounded-[15px] flex items-center justify-center font-bold text-base shadow-[0_10px_20px_rgba(37,72,171,0.25)] border-4 border-white z-30 transform transition-transform group-hover:scale-110 group-hover:rotate-6">
                {step.number}
              </div>
            </div>

            <h3 className="text-2xl font-bold text-slate-900 mb-4 font-['Space_Grotesk'] group-hover:text-[#2548AB] transition-colors">
              {step.title}
            </h3>
            <p className="text-slate-500 font-medium leading-relaxed px-4">
              {step.desc}
            </p>
          </div>
        ))}
      </div>

      <div className="text-center">
        <button 
          onClick={() => onNavigate?.('how-it-works')}
          className="text-[#2548AB] font-bold text-lg hover:text-[#00B7D1] flex items-center gap-3 mx-auto transition-all group"
        >
          View detailed step-by-step guide
          <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default HowItWorks;
