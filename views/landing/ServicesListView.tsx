import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { servicesData } from '../../components/landing/Services';
import SEO from '../../components/common/SEO';

const ServicesListView: React.FC = () => {
  const [activeServiceId, setActiveServiceId] = useState<string>('all');
  const serviceScrollRef = useRef<HTMLDivElement>(null);

  const filteredServices =
    activeServiceId === 'all'
      ? servicesData
      : servicesData.filter((service) => service.id === activeServiceId);

  const scrollServiceChips = (direction: 'left' | 'right') => {
    const container = serviceScrollRef.current;
    if (!container) return;
    container.scrollBy({
      left: direction === 'left' ? -320 : 320,
      behavior: 'smooth',
    });
  };

  return (
    <div className="pt-24 pb-24 min-h-screen bg-white">
      <SEO
        title="Use cases | Routeit delivery management"
        description="See how ecommerce, grocery, courier, healthcare, and industrial delivery teams run dispatch and last-mile delivery with Routeit."
        keywords="delivery use cases, ecommerce delivery, courier software, grocery delivery"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex items-end justify-between gap-6 flex-wrap">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 mb-6 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
              Built for
            </div>
            <h1 className="text-3xl lg:text-5xl font-bold text-slate-900 leading-[1.02] tracking-tight font-['Space_Grotesk']">
              Delivery software tailored to each <span className="text-brand-gradient">local business model.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-slate-500 font-medium">
              Explore how Routeit supports ecommerce, retail, grocery, courier, ride, healthcare, industrial, and route optimization operations.
            </p>
          </div>
          <Link
            to="/contact-sales"
            className="btn-ui btn-ui-md rounded-[15px] bg-brand-gradient px-6 text-sm font-bold text-white shadow-lg hover:shadow-xl transition-all"
          >
            Talk to sales
          </Link>
        </div>

        <div className="mb-7 flex items-center gap-3">
          <button
            type="button"
            onClick={() => scrollServiceChips('left')}
            className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-[#00B7D1] hover:text-[#2548AB]"
            aria-label="Scroll services left"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div
            ref={serviceScrollRef}
            className="flex-1 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          >
            <div className="inline-flex min-w-max items-center gap-3 px-1">
              <button
                type="button"
                onClick={() => setActiveServiceId('all')}
                className={`btn-ui btn-ui-md flex-shrink-0 px-5 rounded-[15px] border text-sm font-bold transition-all ${
                  activeServiceId === 'all'
                    ? 'bg-slate-50 border-[#00B7D1] text-[#2548AB] shadow-md'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                All services
              </button>

              {servicesData.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => setActiveServiceId(service.id)}
                  className={`btn-ui btn-ui-md flex-shrink-0 px-5 rounded-[15px] border text-sm font-bold transition-all ${
                    activeServiceId === service.id
                      ? 'bg-slate-50 border-[#00B7D1] text-[#2548AB] shadow-md'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {service.title}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => scrollServiceChips('right')}
            className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-[#00B7D1] hover:text-[#2548AB]"
            aria-label="Scroll services right"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
          {filteredServices.map((service) => (
            <Link
              key={service.id}
              to={`/use-cases/${service.id}`}
              className="group relative block h-full rounded-[24px] border border-slate-200 bg-white p-6 sm:p-7 shadow-[0_20px_40px_-30px_rgba(15,23,42,0.45)] transition-all duration-300 hover:-translate-y-1 hover:border-[#00B7D1]/40 hover:shadow-[0_28px_50px_-26px_rgba(0,183,209,0.35)]"
            >
              <div className={`mb-5 inline-flex h-14 w-14 items-center justify-center rounded-[15px] border ${service.tone}`}>
                {service.icon}
              </div>

              <h3 className="mb-3 text-3xl font-bold leading-tight tracking-tight text-slate-900 font-['Space_Grotesk'] group-hover:text-[#2548AB] transition-colors">
                {service.title}
              </h3>
              <p className="mb-7 text-base font-medium leading-relaxed text-slate-500">
                {service.description}
              </p>

              <div className="mt-auto flex items-center justify-between">
                <span className="text-sm font-black uppercase tracking-[0.16em] text-[#00B7D1]">
                  Learn more
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-[#2548AB] transition-all group-hover:border-[#00B7D1] group-hover:bg-[#00B7D1]/10 group-hover:translate-x-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ServicesListView;
