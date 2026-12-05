import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import FinalCTASection from '../../components/landing/FinalCTASection';

/**
 * Example scenarios, not customer stories.
 *
 * Each entry describes how an operation of that kind can run on Routeit. None
 * of them names a customer or quotes a result: we have no published customer
 * results to quote. A real case study belongs on this page only once the
 * customer has signed it off and confirmed the figures in it.
 */
type ScenarioItem = {
  id: string;
  title: string;
  industry: 'Restaurants' | 'Pizzerias' | 'Retail' | 'Ecommerce' | 'Couriers' | 'Route planning';
  summary: string;
  challenge: string;
  approach: string;
  goals: string[];
  image: string;
};

const scenarios: ScenarioItem[] = [
  {
    id: 'cs-restaurants-multi-location',
    title: 'Running dinner-rush dispatch across several restaurant locations',
    industry: 'Restaurants',
    summary: 'Centralize assignment and customer communication for high-volume evening service.',
    challenge: 'Each location dispatches by hand, which leads to slow handoffs, inconsistent arrival times, and missed peak-hour targets.',
    approach: 'Turn on automated dispatch, real-time customer tracking, and one proof-of-delivery standard across every store.',
    goals: [
      'Shorter order-to-driver assignment time during rush windows',
      'More consistent on-time completion across locations',
      'Fewer inbound status-check calls from customers',
    ],
    image: '/asset/images/Partner%20with%20local%20marchents.jpg',
  },
  {
    id: 'cs-pizzerias-route-quality',
    title: 'Reducing late pizza deliveries with route-aware dispatch',
    industry: 'Pizzerias',
    summary: 'Plan neighborhood routes around hot-hold times.',
    challenge: 'Drivers get overloaded in dense zones, and fixed routes lead to avoidable late deliveries.',
    approach: 'Balance work across zones, optimize each route, and watch for exceptions by shift.',
    goals: [
      'Fewer late deliveries in peak evening windows',
      'Better first assignments by zone',
      'Clearer shift-level visibility for store managers',
    ],
    image: '/assets/Images/Food%20Delivery/Food%20Delivery%20%281%29.jpg',
  },
  {
    id: 'cs-retail-sameday',
    title: 'Launching same-day delivery for a regional retail chain',
    industry: 'Retail',
    summary: 'Move from ad-hoc third-party dispatch to one same-day delivery workflow.',
    challenge: 'Store teams lack shared visibility and have no consistent process for delivery exceptions.',
    approach: 'Bring store order flow, dispatch controls, and refund handling into one operational dashboard.',
    goals: [
      'Faster order release from store to dispatch',
      'Wider same-day coverage',
      'Cleaner exception workflows for support and finance teams',
    ],
    image: '/asset/images/Support%20team.jpg',
  },
  {
    id: 'cs-ecommerce-checkout-to-door',
    title: 'Connecting checkout events to real-time local delivery',
    industry: 'Ecommerce',
    summary: 'Keep checkout, dispatch, and customer tracking in one flow.',
    challenge: 'Orders reach delivery late, and support teams lack reliable order status.',
    approach: 'Send checkout events to Routeit through the API, dispatch automatically, and message customers at each milestone.',
    goals: [
      'Less manual handoff between ecommerce and delivery operations',
      'Clearer ETA communication after checkout',
      'Lower support volume about order status',
    ],
    image: '/asset/images/img030.jpg',
  },
  {
    id: 'cs-couriers-fleet-control',
    title: 'Keeping SLA targets on track across a large courier fleet',
    industry: 'Couriers',
    summary: 'Rebalance load across drivers and zones as volume shifts.',
    challenge: 'High-volume windows create assignment bottlenecks and uneven workloads.',
    approach: 'Use dispatch automation, live fleet monitoring, and shift-level performance reporting.',
    goals: [
      'More balanced driver assignment during peak windows',
      'Steadier SLA performance across service zones',
      'Faster supervisor response to route exceptions',
    ],
    image: '/asset/images/Deliver%20Parcel.jpg',
  },
  {
    id: 'cs-route-planning-multi-stop',
    title: 'Optimizing multi-stop parcel routes for daily consistency',
    industry: 'Route planning',
    summary: 'Replace fixed routes with sequencing that follows the day’s constraints.',
    challenge: 'Manual route planning adds mileage and makes arrival times hard to predict.',
    approach: 'Sequence stops with route optimization and re-plan as orders change.',
    goals: [
      'Shorter routes across daily runs',
      'More reliable ETA windows',
      'More deliveries from the same fleet',
    ],
    image: '/asset/images/img030.jpg',
  },
  {
    id: 'cs-restaurants-customer-comms',
    title: 'Cutting support volume with proactive delivery updates',
    industry: 'Restaurants',
    summary: 'Use milestone messages and customer tracking to answer status questions before they are asked.',
    challenge: 'Support teams spend too much time on repetitive “where is my order” calls.',
    approach: 'Turn on branded tracking and automated updates at each delivery milestone.',
    goals: [
      'Clearer ETA and status updates for customers',
      'Fewer inbound support calls during peak windows',
      'More confidence for repeat orders',
    ],
    image: '/asset/images/Support%20team.jpg',
  },
];

const CaseStudiesView: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeIndustry, setActiveIndustry] = useState<'All' | ScenarioItem['industry']>('All');
  const [selectedScenarioId, setSelectedScenarioId] = useState(scenarios[0].id);

  const navigate = (path: string) => {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    window.location.assign(normalizedPath);
  };

  const industries = useMemo(() => ['All', ...Array.from(new Set(scenarios.map((item) => item.industry)))], []);

  const filteredScenarios = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return scenarios.filter((scenario) => {
      const matchesIndustry = activeIndustry === 'All' || scenario.industry === activeIndustry;
      const matchesSearch =
        query.length === 0 ||
        scenario.title.toLowerCase().includes(query) ||
        scenario.summary.toLowerCase().includes(query) ||
        scenario.industry.toLowerCase().includes(query);
      return matchesIndustry && matchesSearch;
    });
  }, [activeIndustry, searchTerm]);

  const featuredScenario = filteredScenarios[0];
  const selectedScenario = filteredScenarios.find((scenario) => scenario.id === selectedScenarioId) ?? featuredScenario;

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title="Example delivery scenarios | Routeit"
        description="See how restaurants, retailers, and couriers can run delivery on Routeit. Illustrative scenarios covering dispatch, routing, and customer updates."
        keywords="delivery scenarios, restaurant delivery optimization, courier fleet management, last mile efficiency"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[15px] border border-green-100 bg-green-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#00C966]">
            Example scenarios
          </span>
          <h1 className="mt-4 text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
            How operators can run delivery on <span className="text-brand-gradient">Routeit</span>
          </h1>
          <p className="mt-3 text-base text-slate-500 max-w-3xl mx-auto font-medium leading-relaxed">
            Illustrative scenarios for restaurants, retail, ecommerce, and courier operations. They show how the platform is used, not results from named customers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-10 mb-8">
          <div className="rounded-[18px] border border-slate-100 bg-slate-50 p-5">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">Scenarios</p>
            <p className="mt-2 text-4xl font-black tracking-tight text-slate-900">{scenarios.length}</p>
          </div>
          <div className="rounded-[18px] border border-slate-100 bg-slate-50 p-5">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">Industries covered</p>
            <p className="mt-2 text-4xl font-black tracking-tight text-slate-900">{industries.length - 1}</p>
          </div>
        </div>

        <div className="rounded-[20px] border border-slate-100 bg-white p-5 lg:p-6 shadow-sm mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-4 items-center">
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by title or industry..."
                className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 pr-10 font-medium text-slate-700 outline-none transition focus:border-[#00B7D1]"
              />
              <svg className="w-5 h-5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-4.35-4.35M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4z" />
              </svg>
            </div>
            <button
              onClick={() => {
                setSearchTerm('');
                setActiveIndustry('All');
              }}
              className="px-5 py-3 rounded-[14px] border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Clear filters
            </button>
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            {industries.map((industry) => (
              <button
                key={industry}
                onClick={() => setActiveIndustry(industry as 'All' | ScenarioItem['industry'])}
                className={`px-4 py-2 rounded-full text-xs font-black uppercase tracking-[0.12em] border transition-all ${
                  activeIndustry === industry
                    ? 'border-[#00B7D1]/30 bg-cyan-50 text-[#2548AB]'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700'
                }`}
              >
                {industry}
              </button>
            ))}
          </div>
        </div>

        {!featuredScenario ? (
          <div className="rounded-[20px] border border-slate-100 bg-white p-10 text-center mb-10">
            <h2 className="text-3xl font-bold text-slate-900 font-['Space_Grotesk']">No matching scenarios</h2>
            <p className="mt-3 text-slate-500 font-medium">Try a different keyword or reset filters to see every scenario.</p>
          </div>
        ) : (
          <>
            <div className="rounded-[24px] border border-slate-100 bg-white p-6 lg:p-8 shadow-sm mb-8">
              <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#00B7D1]">Featured scenario</p>
              <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-6 mt-4">
                <div className="rounded-[18px] overflow-hidden border border-slate-100">
                  <img src={featuredScenario.image} alt={featuredScenario.title} className="w-full h-full object-cover aspect-[4/3]" />
                </div>
                <div>
                  <h2 className="text-3xl lg:text-4xl font-bold text-slate-900 leading-tight font-['Space_Grotesk'] tracking-tight">
                    {featuredScenario.title}
                  </h2>
                  <p className="mt-3 text-sm font-black uppercase tracking-[0.14em] text-slate-500">
                    {featuredScenario.industry}
                  </p>
                  <p className="mt-4 text-slate-500 font-medium leading-relaxed">{featuredScenario.summary}</p>
                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {featuredScenario.goals.map((goal) => (
                      <div key={goal} className="rounded-[12px] border border-slate-100 bg-slate-50 p-3">
                        <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">Goal</p>
                        <p className="mt-1 text-sm font-bold text-slate-900 leading-snug">{goal}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-8 mb-12">
              <div className="space-y-4">
                {filteredScenarios.map((scenario) => (
                  <button
                    key={scenario.id}
                    onClick={() => setSelectedScenarioId(scenario.id)}
                    className={`w-full text-left rounded-[18px] border p-5 transition-all ${
                      selectedScenario?.id === scenario.id
                        ? 'border-[#00B7D1]/30 bg-cyan-50/40 shadow-sm'
                        : 'border-slate-100 bg-white hover:border-slate-200 hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xl font-bold text-slate-900 font-['Space_Grotesk']">{scenario.title}</p>
                        <p className="mt-1 text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                          {scenario.industry}
                        </p>
                        <p className="mt-3 text-sm text-slate-500 font-medium leading-relaxed">{scenario.summary}</p>
                      </div>
                      <span className="text-[#00B7D1] shrink-0">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                        </svg>
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {selectedScenario && (
                <div className="rounded-[18px] border border-slate-100 bg-white p-6 shadow-sm h-fit">
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#2548AB]">Scenario snapshot</p>
                  <h3 className="mt-2 text-2xl font-bold text-slate-900 font-['Space_Grotesk'] leading-tight">{selectedScenario.title}</h3>
                  <p className="mt-1 text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                    {selectedScenario.industry}
                  </p>

                  <div className="mt-5 space-y-4">
                    <div className="rounded-[12px] border border-slate-100 bg-slate-50 p-4">
                      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">Challenge</p>
                      <p className="mt-2 text-sm text-slate-600 font-medium leading-relaxed">{selectedScenario.challenge}</p>
                    </div>
                    <div className="rounded-[12px] border border-slate-100 bg-slate-50 p-4">
                      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">Approach</p>
                      <p className="mt-2 text-sm text-slate-600 font-medium leading-relaxed">{selectedScenario.approach}</p>
                    </div>
                    <div className="rounded-[12px] border border-slate-100 bg-slate-50 p-4">
                      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">Goals</p>
                      <ul className="mt-2 space-y-2">
                        {selectedScenario.goals.map((goal) => (
                          <li key={goal} className="flex items-start gap-2 text-sm text-slate-600 font-medium">
                            <span className="mt-1 w-1.5 h-1.5 rounded-full bg-[#00C966] flex-shrink-0"></span>
                            {goal}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col sm:flex-row gap-3">
                    <Link to="/contact-sales" className="px-5 py-3 rounded-[14px] bg-brand-gradient text-white text-sm font-bold text-center shadow-lg">
                      Build my rollout plan
                    </Link>
                    <Link to="/signup" className="px-5 py-3 rounded-[14px] border border-slate-200 text-sm font-bold text-slate-700 text-center hover:bg-slate-50 transition-colors">
                      Get started
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <FinalCTASection onNavigate={navigate} />
    </div>
  );
};

export default CaseStudiesView;
