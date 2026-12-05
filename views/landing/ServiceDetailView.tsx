import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Language } from '../../types';
import { servicesData } from '../../components/landing/Services';
import SEO from '../../components/common/SEO';

interface ServiceDetailViewProps {
  currentLang: Language;
}

const detailContent: Record<string, { image: string; longDesc: string; perks: string[] }> = {
  'ecommerce-retail': {
    image: '/asset/images/Partner%20with%20local%20marchents.jpg',
    longDesc: 'Routeit for ecommerce and retail centralizes same-day fulfillment, branch-level controls, and last-mile execution so you can scale operations with full visibility.',
    perks: ['Same-day fulfillment engine', 'Branch-level delivery controls', 'Checkout-to-delivery visibility', 'Proof of delivery records'],
  },
  'qcommerce-groceries': {
    image: '/asset/images/Do%20delivery%20Earn.jpg',
    longDesc: 'Routeit for quick commerce and grocery operations synchronizes handoffs, dispatch, and product integrity safeguards to ensure fast, reliable deliveries.',
    perks: ['Product integrity safeguards', 'Synchronized dispatch and handoffs', 'Temperature-sensitive tracking', 'Real-time delivery updates'],
  },
  courier: {
    image: '/asset/images/Deliver%20Parcel.jpg',
    longDesc: 'Courier companies use Routeit to orchestrate fleet operations with SLA compliance, zonal balancing, and high-volume dispatch optimization.',
    perks: ['Fleet management controls', 'SLA compliance tracking', 'Zonal load balancing', 'On-time performance reporting'],
  },
  ride: {
    image: '/asset/images/img003.jpg',
    longDesc: 'Routeit for ride services enables on-demand order pairing with real-time geospatial matching, ensuring efficient driver allocation and minimal wait times.',
    perks: ['Real-time geospatial matching', 'On-demand order pairing', 'Dynamic driver allocation', 'Live ETA tracking'],
  },
  'healthcare-life-science': {
    image: '/asset/images/img002.jpg',
    longDesc: 'Routeit for healthcare and life science provides chain-of-custody tracking for sensitive medical deliveries with full compliance and audit trail support.',
    perks: ['Chain-of-custody tracking', 'Compliance and audit trails', 'Temperature-controlled logistics', 'Sensitive delivery protocols'],
  },
  'industrial-transportation': {
    image: '/assets/Images/Food%20Delivery/Food%20Delivery%20%281%29.jpg',
    longDesc: 'Routeit for industrial transportation synchronizes material-to-labor workflows with geofenced delivery timing and real-time fleet coordination.',
    perks: ['Geofenced delivery timing', 'Material-to-labor synchronization', 'Heavy fleet coordination', 'Delivery window management'],
  },
  'route-optimization': {
    image: '/assets/Images/Services/Our%20Services%20%281%29.jpg',
    longDesc: 'Routeit route optimization helps teams build smarter multi-stop routes with dynamic recalibration, lower mileage, and improved ETA reliability.',
    perks: ['Multi-stop route generation', 'Dynamic recalibration', 'ETA and distance optimization', 'Route performance insights'],
  },
};

const ServiceDetailView: React.FC<ServiceDetailViewProps> = ({ currentLang: _currentLang }) => {
  const { serviceId = '' } = useParams<{ serviceId: string }>();
  const service = servicesData.find((s) => s.id === serviceId);
  const details = service
    ? (detailContent[serviceId] ?? {
        image: '/assets/Images/Services/Our%20Services%20%281%29.jpg',
        longDesc: `${service.description} Routeit continues to improve this workflow with real-time dispatch, analytics, and partner-level controls.`,
        perks: ['Real-time tracking', 'Automatic driver assignment', 'Delivery proof and records', 'In-app support tickets'],
      })
    : undefined;

  if (!service || !details) {
    return (
      <div className="pt-24 pb-20 min-h-screen bg-white">
        <SEO title="Use case not found | Routeit" description="The use case you are looking for is not available in the current catalog." />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl font-bold text-slate-900 font-['Space_Grotesk']">Use case not found</h1>
          <p className="mt-4 text-slate-500 font-medium">The selected use case is not available in the current catalog.</p>
          <Link to="/use-cases" className="btn-ui btn-ui-md mt-8 px-6 rounded-[15px] bg-brand-gradient text-white font-bold shadow-lg">
            View all use cases
          </Link>
        </div>
      </div>
    );
  }

  const isProduct = !!service.externalUrl;

  return (
    <div className="pt-24 pb-24">
      <SEO
        title={`${service.title} | Routeit delivery management`}
        description={service.description}
        keywords="delivery use cases, dispatch software, last mile delivery"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link to="/services" className="mb-6 inline-flex items-center gap-2 rounded-[12px] border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:text-[#2548AB]">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" /></svg>
          Back
        </Link>
        <div className="lg:flex gap-20 items-start">
          <div className="lg:w-1/2">
            <div className="inline-flex items-center gap-2 px-3 py-1 mb-8 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
              {service.badge || `Built for ${service.title}`}
            </div>
            <h1 className="text-5xl lg:text-6xl font-bold text-slate-900 mb-8 leading-tight tracking-tight font-['Space_Grotesk']">
              {isProduct ? (
                <span className="text-brand-gradient">{service.title}</span>
              ) : (
                <>Routeit for <br /><span className="text-brand-gradient">{service.title}.</span></>
              )}
            </h1>
            {details.longDesc && (
              <p className="text-xl text-slate-500 mb-12 leading-relaxed font-medium">
                {details.longDesc}
              </p>
            )}

            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-6 mb-12 ${details.longDesc ? '' : 'mt-4'}`}>
              {details.perks.map((perk, i) => (
                <div key={i} className="flex items-center gap-4 p-4 bg-slate-50 rounded-[15px] border border-slate-100">
                  <div className="w-10 h-10 bg-white rounded-[15px] flex items-center justify-center text-[#00C966] shadow-sm">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <span className="font-bold text-slate-700">{perk}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-6">
              {isProduct ? (
                <a href={service.externalUrl} target="_blank" rel="noopener noreferrer" className="btn-ui btn-ui-lg bg-brand-gradient text-white px-12 rounded-[15px] font-black shadow-xl hover:scale-[1.02] transition-all text-lg active:scale-95">
                  Visit {service.title}
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                </a>
              ) : (
                <>
                  <Link to="/contact-sales" className="btn-ui btn-ui-lg bg-brand-gradient text-white px-12 rounded-[15px] font-black shadow-xl hover:scale-[1.02] transition-all text-lg active:scale-95">
                    Talk to sales
                  </Link>
                  <Link to="/pricing" className="btn-ui btn-ui-lg border border-slate-200 px-12 rounded-[15px] font-black text-slate-800 hover:bg-slate-50 transition-all text-lg">
                    View pricing
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="lg:w-1/2 mt-16 lg:mt-0 relative">
            {isProduct ? (
              <div className="bg-white rounded-[24px] border border-slate-200 shadow-2xl p-10">
                <h3 className="text-sm font-black uppercase tracking-[0.2em] text-[#00B7D1] mb-8">What's included</h3>
                <div className="space-y-6">
                  {details.perks.map((perk, i) => (
                    <div key={i} className="flex items-start gap-4">
                      <div className="w-10 h-10 bg-green-50 rounded-full flex items-center justify-center text-[#00C966] flex-shrink-0 mt-0.5">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{perk}</p>
                        <p className="text-sm text-slate-400 font-medium">Industry-standard implementation with production-grade optimization.</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="absolute inset-0 bg-brand-gradient opacity-10 blur-[100px] rounded-full"></div>
                <div className="relative rounded-[15px] overflow-hidden border-[12px] border-white shadow-2xl aspect-[4/5]">
                  <img src={details.image} alt={service.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-linear-to-t from-black/40 to-transparent"></div>
                  <div className="absolute bottom-10 left-10 text-white">
                    <p className="text-sm font-black uppercase tracking-[0.3em] mb-2 opacity-80">Routeit platform</p>
                    <p className="text-3xl font-bold font-['Space_Grotesk'] tracking-tight">Real-time operations</p>
                  </div>
                </div>

                <div className="absolute -bottom-8 -left-8 bg-white p-8 rounded-[15px] shadow-2xl border border-slate-50 animate-float">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-blue-50 rounded-[15px] flex items-center justify-center text-[#2548AB]">
                      {service.icon}
                    </div>
                    <div>
                      <p className="text-2xl font-black tracking-tighter">Live</p>
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Delivery visibility</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ServiceDetailView;
