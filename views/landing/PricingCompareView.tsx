import React from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import PricingComparisonTable from '../../components/landing/PricingComparisonTable';
import PricingOffersBanner from '../../components/landing/PricingOffersBanner';
import { usePublishedPricing } from '../../components/landing/useMarketingContent';
import FinalCTASection from '../../components/landing/FinalCTASection';

const PricingCompareView: React.FC = () => {
  const { offers } = usePublishedPricing();
  const navigate = (path: string) => {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    window.location.assign(normalizedPath);
  };

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title="Compare plans | Routeit pricing"
        description="Side-by-side comparison of Starter, Growth, and Enterprise. Filter features by use case - ecommerce, qcommerce, courier, food, healthcare, or route optimization."
        keywords="Routeit pricing comparison, delivery software plans, dispatch pricing compare, route optimization plans"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <nav aria-label="Breadcrumb" className="text-xs font-semibold text-slate-400 mb-4">
          <ol className="flex items-center gap-2">
            <li><Link to="/pricing" className="hover:text-[#00B7D1] transition-colors">Pricing</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-slate-600">Compare plans</li>
          </ol>
        </nav>
        <div className="text-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[15px] border border-green-100 bg-green-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#00C966]">
            Compare plans
          </span>
          <h1 className="mt-4 text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
            Every feature, <span className="text-brand-gradient">side by side</span>
          </h1>
          <p className="mt-3 text-base text-slate-500 max-w-3xl mx-auto font-medium leading-relaxed">
            See what's included in each plan across limits, dispatch, routing, white-label branding, and support. Filter by use case to highlight the features most relevant to your operation.
          </p>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8">
        <PricingOffersBanner offers={offers} />
      </div>

      <PricingComparisonTable onNavigate={navigate} />

      <FinalCTASection onNavigate={navigate} />
    </div>
  );
};

export default PricingCompareView;
