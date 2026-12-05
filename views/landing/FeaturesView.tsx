import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import { featureCatalog } from '../../data/featureCatalog';

const featureBundles = [
  {
    title: 'Dispatch control layer',
    description: 'Coordinate assignment, routing, and driver execution from one operations core.',
    ids: ['automated-dispatch', 'route-optimization', 'driver-app'],
  },
  {
    title: 'Customer experience layer',
    description: 'Keep customers informed with live visibility and proactive delivery communication.',
    ids: ['real-time-tracking', 'customer-tracking', 'sms-email-updates'],
  },
  {
    title: 'Quality & intelligence layer',
    description: 'Protect service quality with verifiable proof, AI insights, and structured exceptions.',
    ids: ['proof-of-delivery', 'ai-insights', 'refund-management'],
  },
];

const FeaturesView: React.FC = () => {
  const [activeFeatureId, setActiveFeatureId] = useState<string>('all');
  const featureScrollRef = useRef<HTMLDivElement>(null);

  const filteredFeatures =
    activeFeatureId === 'all'
      ? featureCatalog
      : featureCatalog.filter((feature) => feature.id === activeFeatureId);

  const scrollFeatureChips = (direction: 'left' | 'right') => {
    const container = featureScrollRef.current;
    if (!container) return;
    container.scrollBy({
      left: direction === 'left' ? -320 : 320,
      behavior: 'smooth',
    });
  };

  return (
    <div className="pt-24 pb-16 min-h-screen mesh-gradient">
      <SEO
        title="Features | Routeit delivery platform"
        description="Explore Routeit's comprehensive delivery management features: automated dispatch, route optimization, real-time tracking, proof of delivery, and AI-powered insights."
        keywords="delivery features, dispatch automation, route optimization, driver tracking, proof of delivery, delivery analytics"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <section className="text-center mb-8">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[15px] border border-blue-100 bg-blue-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#2548AB]">
            Features
          </span>
          <h1 className="mt-4 text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
            Full delivery operations stack in
            <span className="text-brand-gradient"> one platform</span>
          </h1>
          <p className="mt-3 text-base text-slate-500 max-w-4xl mx-auto font-medium leading-relaxed">
            Explore every Routeit feature in detail. Each module is built to work together so dispatchers, drivers,
            support teams, and managers can run faster with fewer operational gaps.
          </p>
        </section>

        <section className="mb-7 flex items-center gap-3">
          <button
            type="button"
            onClick={() => scrollFeatureChips('left')}
            className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-[#00B7D1] hover:text-[#2548AB]"
            aria-label="Scroll feature chips left"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div
            ref={featureScrollRef}
            className="flex-1 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          >
            <div className="inline-flex min-w-max items-center gap-3 px-1">
              <button
                type="button"
                onClick={() => setActiveFeatureId('all')}
                className={`btn-ui btn-ui-md flex-shrink-0 px-5 rounded-[15px] border text-sm font-bold transition-all ${
                  activeFeatureId === 'all'
                    ? 'bg-slate-50 border-[#00B7D1] text-[#2548AB] shadow-md'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                All features
              </button>

              {featureCatalog.map((feature) => (
                <button
                  key={feature.id}
                  type="button"
                  onClick={() => setActiveFeatureId(feature.id)}
                  className={`btn-ui btn-ui-md flex-shrink-0 px-5 rounded-[15px] border text-sm font-bold transition-all ${
                    activeFeatureId === feature.id
                      ? 'bg-slate-50 border-[#00B7D1] text-[#2548AB] shadow-md'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {feature.title}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => scrollFeatureChips('right')}
            className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-[#00B7D1] hover:text-[#2548AB]"
            aria-label="Scroll feature chips right"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 mb-12">
          {filteredFeatures.map((feature) => (
            <Link
              key={feature.id}
              to={`/features/${feature.id}`}
              className="group rounded-[24px] border border-slate-100 bg-white p-6 shadow-sm hover:shadow-[0_30px_60px_-35px_rgba(15,23,42,0.45)] hover:-translate-y-1 transition-all"
            >
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 bg-slate-50 text-slate-400 rounded-[12px] flex items-center justify-center group-hover:bg-white group-hover:text-[#00C966] group-hover:shadow-[0_10px_20px_rgba(0,201,102,0.12)] transition-all duration-300 flex-shrink-0">
                  {feature.icon}
                </div>
                <div>
                  <p className="text-xl font-bold text-slate-900 group-hover:text-[#2548AB] transition-colors font-['Space_Grotesk']">
                    {feature.title}
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-500 leading-relaxed">{feature.summary}</p>
                </div>
              </div>
              <ul className="mt-5 space-y-2">
                {feature.outcomes.slice(0, 3).map((outcome) => (
                  <li key={outcome} className="flex items-center gap-2 text-sm text-slate-600 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00B7D1]"></span>
                    {outcome}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-[0.14em] text-[#00B7D1]">View details</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-[#2548AB] transition-all group-hover:border-[#00B7D1] group-hover:bg-[#00B7D1]/10 group-hover:translate-x-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </span>
              </div>
            </Link>
          ))}
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-12">
          {featureBundles.map((bundle) => (
            <div key={bundle.title} className="rounded-[24px] border border-slate-100 bg-white p-6 shadow-sm">
              <h2 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk']">{bundle.title}</h2>
              <p className="mt-3 text-sm text-slate-500 font-medium leading-relaxed">{bundle.description}</p>
              <div className="mt-5 space-y-2">
                {bundle.ids.map((id) => {
                  const feature = featureCatalog.find((item) => item.id === id);
                  if (!feature) return null;
                  return (
                    <Link
                      key={feature.id}
                      to={`/features/${feature.id}`}
                      className="flex items-center justify-between rounded-[12px] px-3 py-2 border border-transparent hover:border-slate-100 hover:bg-slate-50 transition-all"
                    >
                      <span className="text-sm font-semibold text-slate-700">{feature.title}</span>
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-[24px] border border-slate-100 bg-white p-8 lg:p-10 shadow-sm">
          <div className="lg:flex items-center justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#00B7D1]">Implementation</p>
              <h3 className="mt-3 text-3xl lg:text-4xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight">
                Need help selecting the right feature rollout plan?
              </h3>
              <p className="mt-3 text-slate-500 font-medium leading-relaxed">
                Our team can map your current delivery workflow to the right Routeit modules and design a phased launch
                for faster adoption with minimal operational disruption.
              </p>
            </div>
            <div className="mt-6 lg:mt-0 flex flex-col sm:flex-row gap-3">
              <Link to="/contact-sales" className="btn-ui btn-ui-md px-7 rounded-[15px] bg-brand-gradient text-white font-bold shadow-lg">
                Talk to sales
              </Link>
              <Link to="/signup" className="btn-ui btn-ui-md px-7 rounded-[15px] border border-slate-200 text-slate-700 font-bold hover:bg-slate-50 transition-colors">
                Get started
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default FeaturesView;
