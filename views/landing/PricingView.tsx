import React from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import PricingOverviewSection from '../../components/landing/PricingOverviewSection';
import FinalCTASection from '../../components/landing/FinalCTASection';

const PricingView: React.FC = () => {
  const navigate = (path: string) => {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    window.location.assign(normalizedPath);
  };

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title="Pricing | Routeit delivery management platform"
        description="Flexible pricing plans for delivery operations. Start with a free trial, then scale with automation, white-label branding, and advanced features."
        keywords="delivery software pricing, route optimization cost, dispatch software plans, delivery management pricing"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[15px] border border-green-100 bg-green-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#00C966]">
            Pricing
          </span>
          <h1 className="mt-4 text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
            Plans for every stage of <span className="text-brand-gradient">delivery operations</span>
          </h1>
          <p className="mt-3 text-base text-slate-500 max-w-3xl mx-auto font-medium leading-relaxed">
            Start with a free trial, then move up when you need deeper automation, your own branding, and scale controls.
          </p>
        </div>
      </div>

      <PricingOverviewSection onNavigate={navigate} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 text-center">
        <Link
          to="/pricing/compare"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#2548AB] hover:text-[#00B7D1] transition-colors"
        >
          View detailed comparison
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      </div>

      <FinalCTASection onNavigate={navigate} />
    </div>
  );
};

export default PricingView;
