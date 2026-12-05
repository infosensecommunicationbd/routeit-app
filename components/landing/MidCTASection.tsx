import React from 'react';

interface MidCTASectionProps {
  onNavigate: (path: string) => void;
}

const MidCTASection: React.FC<MidCTASectionProps> = ({ onNavigate }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="bg-linear-to-r from-green-50 via-emerald-50 to-cyan-50 rounded-[24px] px-8 py-10 lg:px-16 lg:py-12 flex flex-col lg:flex-row items-center justify-between gap-6">
        <h2 className="text-2xl lg:text-3xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight">
          Ready to modernize your delivery operation?
        </h2>
        <div className="flex gap-4">
          <button
            onClick={() => onNavigate('/features')}
            className="btn-ui btn-ui-md group relative px-8 bg-brand-gradient text-white rounded-[15px] font-bold transition-all shadow-lg hover:shadow-xl overflow-hidden active:scale-95"
          >
            <span className="relative z-10">Learn more</span>
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
          </button>
        </div>
      </div>
    </div>
  );
};

export default MidCTASection;
