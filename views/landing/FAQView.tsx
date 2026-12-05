import React from 'react';
import SEO from '../../components/common/SEO';
import FAQSection from '../../components/landing/FAQSection';
import FinalCTASection from '../../components/landing/FinalCTASection';

const FAQView: React.FC = () => {
  const navigate = (path: string) => {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    window.location.assign(normalizedPath);
  };

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title="FAQ | Routeit delivery management"
        description="Find answers to frequently asked questions about Routeit's delivery management platform, setup, integrations, pricing, and features."
        keywords="delivery software FAQ, route optimization questions, dispatch software help, delivery management support"
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mb-6 text-center">
        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[15px] border border-cyan-100 bg-cyan-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#00B7D1]">
          Learn
        </span>
        <h1 className="mt-4 text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
          Frequently asked <span className="text-brand-gradient">questions</span>
        </h1>
        <p className="mt-3 text-base text-slate-500 font-medium leading-relaxed">
          Quick answers on setup, integrations, dispatch workflows, driver apps, and pricing.
        </p>
      </div>

      <FAQSection onNavigate={navigate} />
      <FinalCTASection onNavigate={navigate} />
    </div>
  );
};

export default FAQView;
