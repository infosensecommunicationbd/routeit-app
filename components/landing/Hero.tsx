
import React, { useState, useEffect, useRef } from 'react';
import { Language } from '../../types';
import { DIRECTORY_SWITCH, listedIntegrationNames } from '../../data/publicIntegrations';
import { useIntegrationVisibility } from '../../utils/useIntegrationVisibility';

interface HeroProps {
  currentLang: Language;
  onNavigate: (path: string) => void;
}

const businessTypes = [
  { id: 'ecommerce-retail', label: 'Ecommerce & retail', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" /></svg> },
  { id: 'qcommerce-groceries', label: 'Qcommerce & groceries', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 15h18M3 11h18a1 1 0 011 1v4a1 1 0 01-1 1H3a1 1 0 01-1-1v-4a1 1 0 011-1zM8 11V7a4 4 0 118 0v4" /></svg> },
  { id: 'courier', label: 'Courier', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><rect x="1" y="3" width="15" height="13" rx="2" /><path d="M16 8h4l3 3v5h-7V8z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg> },
  { id: 'ride', label: 'Ride', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 13l2-5a2 2 0 011.87-1.26h10.26A2 2 0 0119 8l2 5" /><path d="M5 13h14v4a2 2 0 01-2 2h-1a2 2 0 01-2-2v-1H10v1a2 2 0 01-2 2H7a2 2 0 01-2-2v-4z" /><circle cx="7.5" cy="14.5" r="1.5" /><circle cx="16.5" cy="14.5" r="1.5" /></svg> },
  { id: 'healthcare-life-science', label: 'Healthcare & life science', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M12 21s-7-4.35-7-10a4 4 0 017-2.65A4 4 0 0119 11c0 5.65-7 10-7 10z" /><path d="M12 8v6M9 11h6" /></svg> },
  { id: 'industrial-transportation', label: 'Industrial transportation', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M1 7h13v9H1z" /><path d="M14 10h4l3 3v3h-7z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg> },
  { id: 'route-optimization', label: 'Route optimization', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg> },
];

const operationContent: Record<string, {
  summary: string;
  kpiLabel: string;
  kpiValue: string;
  bestFor: string[];
  integrations: string[];
}> = {
  'ecommerce-retail': {
    summary: 'Execute seamless same-day and scheduled fulfillment across your entire retail footprint, supported by centralized oversight for total operational transparency.',
    kpiLabel: 'Designed for',
    kpiValue: 'Same-day and scheduled delivery',
    bestFor: ['Multi-branch fulfillment controls', 'Scheduled and same-day orchestration', 'Operational transparency by location'],
    integrations: ['Shopify POS', 'Wix', 'Oracle'],
  },
  'qcommerce-groceries': {
    summary: 'Synchronize culinary handoffs, fleet dispatching, and automated customer engagement within a single, unified workflow. Our route-intelligent dispatch engine is engineered to safeguard product integrity and ensure precision timing within even the most rigorous delivery windows.',
    kpiLabel: 'Designed for',
    kpiValue: 'Tight delivery windows',
    bestFor: ['Product integrity safeguards', 'Tight-window delivery timing', 'Unified handoff-to-delivery workflow'],
    integrations: ['Toast', 'Square', 'Deliverect'],
  },
  courier: {
    summary: 'Orchestrate diverse fleet operations with precision, utilizing zonal load balancing to maintain rigorous SLA compliance across high-volume territories.',
    kpiLabel: 'Designed for',
    kpiValue: 'Balanced driver workloads',
    bestFor: ['Zonal load balancing', 'SLA-first dispatch controls', 'High-volume territory orchestration'],
    integrations: ['Lyft', 'GrubHub', 'API webhooks'],
  },
  ride: {
    summary: 'We bring the precision of modern ride-hailing to the logistics sector by implementing an on-demand orchestration model. By leveraging real-time geospatial data, our system mirrors the efficiency of a taxi network instantly pairing orders with the most optimal nearby courier to eliminate dwell time and ensure immediate transit.',
    kpiLabel: 'Designed for',
    kpiValue: 'Fast order-to-driver pairing',
    bestFor: ['On-demand order pairing', 'Real-time geospatial matching', 'Immediate transit activation'],
    integrations: ['Lyft', 'Custom API', 'Webhook events'],
  },
  'healthcare-life-science': {
    summary: 'Our real-time delivery infrastructure safeguards clinical integrity through precise, chain-of-custody tracking and time-critical orchestration of sensitive medical assets.',
    kpiLabel: 'Designed for',
    kpiValue: 'Chain-of-custody visibility',
    bestFor: ['Time-critical medical dispatch', 'Chain-of-custody safeguards', 'Clinical integrity monitoring'],
    integrations: ['Secure API', 'Custom workflows', 'Live GPS'],
  },
  'industrial-transportation': {
    summary: 'Our real-time delivery platform eliminates project delays by synchronizing material transit with on-site labor schedules, utilizing geofencing and live GPS tracking to ensure high-value equipment and perishables like ready-mix concrete arrive exactly when needed to maintain peak operational momentum.',
    kpiLabel: 'Designed for',
    kpiValue: 'Deliveries timed to the job site',
    bestFor: ['Material-to-labor synchronization', 'Geofenced delivery timing', 'High-value asset monitoring'],
    integrations: ['Oracle', 'Custom API', 'Live GPS'],
  },
  'route-optimization': {
    summary: 'Deploy intelligent, multi-stop routing that dynamically recalibrates for real-time traffic, logistical constraints, and shifting commercial priorities.',
    kpiLabel: 'Designed for',
    kpiValue: 'Shorter multi-stop routes',
    bestFor: ['Dynamic route recalibration', 'Constraint-aware sequencing', 'Commercial-priority optimization'],
    integrations: ['Custom API', 'Deliverect', 'Zuppler'],
  },
};

const detailRouteMap: Record<string, string> = {
  'ecommerce-retail': '/use-cases/ecommerce-retail',
  'qcommerce-groceries': '/use-cases/qcommerce-groceries',
  courier: '/use-cases/courier',
  ride: '/use-cases/ride',
  'healthcare-life-science': '/use-cases/healthcare-life-science',
  'industrial-transportation': '/use-cases/industrial-transportation',
  'route-optimization': '/use-cases/route-optimization',
};

const Hero: React.FC<HeroProps> = ({ currentLang, onNavigate }) => {
  const [activeType, setActiveType] = useState('ecommerce-retail');
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const operationTypeScrollRef = useRef<HTMLDivElement>(null);
  const activeOperation = operationContent[activeType];
  // The named services in operationContent have no code behind them yet; they
  // show only while the "public integrations directory" switch is on.
  const directoryOn = useIntegrationVisibility().isVisible(DIRECTORY_SWITCH);
  const heroIntegrations = listedIntegrationNames(activeOperation.integrations, directoryOn);

  const scrollOperationTypes = (direction: 'left' | 'right') => {
    const container = operationTypeScrollRef.current;
    if (!container) return;
    container.scrollBy({
      left: direction === 'left' ? -360 : 360,
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({
        x: (e.clientX / window.innerWidth - 0.5) * 20,
        y: (e.clientY / window.innerHeight - 0.5) * 20,
      });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <div className="relative pt-24 pb-8 lg:pt-32 lg:pb-16 overflow-hidden mesh-gradient">
      <div className="absolute top-20 right-10 w-[500px] h-[500px] bg-blue-100/30 rounded-full blur-[120px] animate-pulse pointer-events-none" style={{ transform: `translate(${mousePos.x * -0.3}px, ${mousePos.y * -0.3}px)` }} />
      <div className="absolute bottom-20 left-10 w-[400px] h-[400px] bg-green-100/30 rounded-full blur-[120px] pointer-events-none" style={{ transform: `translate(${mousePos.x * 0.6}px, ${mousePos.y * 0.6}px)` }} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="lg:flex items-start justify-between gap-10">
          <div className="lg:max-w-2xl z-10">
            <h1 className="text-5xl lg:text-[4.5rem] font-bold text-slate-900 leading-[1.06] mb-6 tracking-tight">
              <span className="relative inline-block text-brand-gradient">Smart delivery</span><br />
              <span>One platform.</span><br />
              <span>Total control.</span>
            </h1>

            <p className="text-lg text-slate-500 mb-8 leading-relaxed max-w-lg font-medium">
              Optimize last-mile logistics and cultivate long-term customer retention by leveraging Routeit enterprise-grade, AI-driven delivery orchestration platform.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 mb-4">
              <button
                onClick={() => onNavigate('/signup')}
                className="btn-ui btn-ui-lg group relative px-10 bg-brand-gradient text-white rounded-[15px] font-black transition-all shadow-[0_25px_50px_-12px_rgba(37,72,171,0.35)] hover:shadow-[0_30px_60px_-12px_rgba(0,183,209,0.45)] overflow-hidden active:scale-95 text-base"
              >
                <span className="relative z-10">Get started</span>
                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
              </button>
              <button
                onClick={() => onNavigate('/contact-sales')}
                className="btn-ui btn-ui-lg px-10 bg-white border border-slate-200 text-slate-800 rounded-[15px] font-black hover:border-[#00B7D1] hover:text-[#00B7D1] transition-all group shadow-[0_15px_30px_-10px_rgba(0,0,0,0.05)] active:scale-95 text-base"
              >
                Talk to sales
                <svg className="w-5 h-5 group-hover:translate-x-1.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </button>
            </div>
          </div>

          <div className="hidden lg:block lg:w-[44%] perspective-2000">
            <div className="relative preserve-3d" style={{ transform: `rotateX(${mousePos.y * 0.12}deg) rotateY(${mousePos.x * -0.12}deg)` }}>
              <div className="relative z-10 aspect-square w-full rounded-[40px] overflow-hidden shadow-[0_70px_110px_-45px_rgba(37,72,171,0.35)] border-[10px] border-white/80 bg-slate-900">
                <video
                  src="/assets/Videos/Loop%20video.webm"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover scale-105"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/55 via-slate-900/10 to-transparent" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(0,183,209,0.2),transparent_35%),radial-gradient(circle_at_80%_80%,rgba(0,201,102,0.2),transparent_35%)]" />
              </div>

              {/* Floating cards in front of the frame */}
              <div className="absolute z-30 right-2 -top-3 rounded-[15px] border border-white/20 bg-white/95 px-4 py-3 shadow-lg animate-float">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[#00C966]">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>
                  </span>
                  <span className="text-xs font-black text-slate-700">Operational AI</span>
                </div>
                <p className="text-xs text-slate-600"><span className="font-bold">125</span> deliveries completed, <span className="font-bold text-[#00C966]">96%</span></p>
                <p className="text-xs text-slate-600">on-time rate.</p>
              </div>

              <div className="absolute z-30 left-4 right-4 -bottom-5 rounded-[20px] border border-white/15 bg-slate-900/80 p-4 backdrop-blur-md animate-float" style={{ animationDelay: '1.5s' }}>
                <div className="flex items-center gap-2 mb-3">
                  <svg className="w-4 h-4 text-cyan-300" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-cyan-300">AI dispatch decision</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-brand-gradient flex items-center justify-center text-white text-xs font-bold">JL</div>
                    <p data-no-sentence-case="true" className="text-sm font-bold text-white">Jacob L.</p>
                  </div>
                  <span className="h-5 w-5 rounded-full bg-[#00C966] flex items-center justify-center">
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                  </span>
                </div>
              </div>

              <div className="absolute z-30 -left-6 top-20 rounded-[15px] border border-white/70 bg-white/95 px-3 py-2 shadow-lg animate-float" style={{ animationDelay: '0.8s' }}>
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">Auto assign</p>
                <p className="text-xs font-bold text-slate-900">2.3 seconds on average</p>
              </div>

              <div className="absolute z-30 -right-5 top-1/2 -translate-y-1/2 rounded-[15px] border border-white/70 bg-white/95 px-3 py-2 shadow-lg animate-float" style={{ animationDelay: '2.1s' }}>
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">ETA update</p>
                <p className="text-xs font-bold text-[#2548AB]">Route adjusted +4 min</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 text-center">
          <p className="text-2xl lg:text-4xl font-black text-slate-900 mb-8 tracking-tight font-['Space_Grotesk']">Choose your operation type</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => scrollOperationTypes('left')}
              className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-[#00B7D1] hover:text-[#2548AB]"
              aria-label="Scroll operation types left"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <div
              ref={operationTypeScrollRef}
              className="flex-1 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
            >
              <div className="inline-flex min-w-max items-center gap-3 px-1">
                {businessTypes.map((type) => (
                  <button
                    key={type.id}
                    onClick={() => setActiveType(type.id)}
                    className={`btn-ui btn-ui-md flex-shrink-0 px-5 rounded-[15px] border text-sm font-bold transition-all ${
                      activeType === type.id
                        ? 'bg-slate-50 border-[#00B7D1] text-[#2548AB] shadow-md'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className={activeType === type.id ? 'text-[#00B7D1]' : 'text-slate-400'}>{type.icon}</span>
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => scrollOperationTypes('right')}
              className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-[#00B7D1] hover:text-[#2548AB]"
              aria-label="Scroll operation types right"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        <div className="mt-8 max-w-5xl mx-auto reveal active">
          <div className="rounded-[24px] border border-slate-200 bg-white shadow-[0_30px_60px_-35px_rgba(15,23,42,0.45)] p-5 lg:p-6 transition-all hover:shadow-[0_35px_70px_-30px_rgba(15,23,42,0.5)]">
            <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 mb-3 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
                  Built for {businessTypes.find((t) => t.id === activeType)?.label}
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2 font-['Space_Grotesk'] tracking-tight">
                  Routeit for {businessTypes.find((t) => t.id === activeType)?.label}
                </h3>
                <p className="text-slate-500 font-medium leading-relaxed mb-4 text-sm">
                  {activeOperation.summary}
                </p>
                <div className="inline-flex items-center gap-3 px-3 py-2 rounded-[15px] bg-green-50 border border-green-100">
                  <span className="text-[11px] font-black uppercase tracking-[0.14em] text-[#00C966]">{activeOperation.kpiLabel}</span>
                  <span className="text-sm font-black text-slate-900">{activeOperation.kpiValue}</span>
                </div>

                <div className="mt-5">
                  <button
                    onClick={() => onNavigate(detailRouteMap[activeType] ?? `/use-cases/${activeType}`)}
                    className="btn-ui btn-ui-md group px-6 bg-brand-gradient text-white rounded-[15px] font-black shadow-[0_15px_30px_-10px_rgba(37,72,171,0.35)] hover:shadow-[0_20px_40px_-10px_rgba(0,183,209,0.45)] transition-all active:scale-95 text-sm"
                  >
                    View details
                    <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div className="rounded-[15px] border border-slate-100 bg-slate-50 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 mb-3">Top capabilities</p>
                  <ul className="space-y-2.5">
                    {activeOperation.bestFor.map((item) => (
                      <li key={item} className="text-sm font-semibold text-slate-700 flex items-center gap-3">
                        <div className="w-6 h-6 bg-white rounded-lg flex items-center justify-center text-[#00C966] shadow-sm border border-slate-100 flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                {heroIntegrations.length > 0 && (
                <div className="rounded-[15px] border border-slate-100 bg-slate-50 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 mb-3">
                    {directoryOn ? 'Popular integrations' : 'Built-in connections'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {heroIntegrations.map((name) => (
                      <span key={name} className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-700 bg-white border border-slate-200 shadow-sm">
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
                )}
              </div>
            </div>

          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-100 text-center">
          <p className="text-3xl font-bold text-slate-900 tracking-tight mb-4 font-['Space_Grotesk']">Available in 6 languages</p>
          <p className="text-sm text-slate-500 font-medium">English | Spanish | French | Chinese | Hindi | Arabic</p>
        </div>
      </div>
    </div>
  );
};

export default Hero;
