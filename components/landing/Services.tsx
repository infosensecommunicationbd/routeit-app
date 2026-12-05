import React from 'react';
import { Link } from 'react-router-dom';
import { Language } from '../../types';
import { translations } from '../../translations';
import { Container, Section, Heading, Badge } from '../common/SharedUI';

interface ServicesProps {
  currentLang: Language;
}

export interface ServiceUI {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  tone: string;
  externalUrl?: string;
  badge?: string;
}

export const servicesData: ServiceUI[] = [
  { id: 'ecommerce-retail', title: 'Ecommerce & retail', description: 'Execute same-day fulfillment with centralized oversight and branch controls.', icon: <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-8 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" /></svg>, tone: 'bg-cyan-50 text-cyan-700 border-cyan-100' },
  { id: 'qcommerce-groceries', title: 'Qcommerce & groceries', description: 'Synchronize handoffs and dispatch with product integrity safeguards.', icon: <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 15h18" /><path d="M3 11h18a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z" /><path d="M8 11V7a4 4 0 1 1 8 0v4" /></svg>, tone: 'bg-green-50 text-green-700 border-green-100' },
  { id: 'courier', title: 'Courier', description: 'Orchestrate fleet operations with SLA compliance and zonal balancing.', icon: <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="1" y="3" width="15" height="13" rx="2" /><path d="M16 8h4l3 3v5h-7V8z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>, tone: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
  { id: 'ride', title: 'Ride', description: 'On-demand order pairing with real-time geospatial matching.', icon: <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 13l2-5a2 2 0 0 1 1.87-1.26h10.26A2 2 0 0 1 19 8l2 5" /><path d="M5 13h14v4a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-1H10v1a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-4z" /><circle cx="7.5" cy="14.5" r="1.5" /><circle cx="16.5" cy="14.5" r="1.5" /></svg>, tone: 'bg-orange-50 text-orange-700 border-orange-100' },
  { id: 'healthcare-life-science', title: 'Healthcare & life science', description: 'Chain-of-custody tracking for sensitive medical deliveries.', icon: <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 21s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 5.65-7 10-7 10z" /><path d="M12 8v6M9 11h6" /></svg>, tone: 'bg-red-50 text-red-700 border-red-100' },
  { id: 'industrial-transportation', title: 'Industrial transportation', description: 'Material-to-labor synchronization with geofenced delivery timing.', icon: <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M1 7h13v9H1z" /><path d="M14 10h4l3 3v3h-7z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>, tone: 'bg-violet-50 text-violet-700 border-violet-100' },
  { id: 'route-optimization', title: 'Route optimization', description: 'Intelligent multi-stop routing with dynamic recalibration.', icon: <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 20l-5.447-2.724A1 1 0 0 1 3 16.382V5.618a1 1 0 0 1 1.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0 0 21 18.382V7.618a1 1 0 0 0-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>, tone: 'bg-blue-50 text-blue-700 border-blue-100' },
];

const Services: React.FC<ServicesProps> = ({ currentLang }) => {
  const t = translations[currentLang].services;
  return (
    <Section id="services">
      <Container>
        <div className="mb-16">
          <div className="flex items-start justify-between gap-6 flex-wrap">
            <div className="text-center lg:text-left">
              <Badge className="mb-6">{t.badge}</Badge>
              <Heading level={2} className="mb-6">{t.title1} <span className="text-brand-gradient">{t.title2}</span> {t.title3}</Heading>
              <p className="text-lg text-slate-500 max-w-xl mx-auto lg:mx-0 font-medium">{t.desc}</p>
            </div>
            <Link
              to="/use-cases"
              className="btn-ui btn-ui-sm mt-2 rounded-[15px] border border-slate-200 bg-white px-5 text-xs font-black uppercase tracking-[0.16em] text-[#00B7D1] hover:border-[#00B7D1]/40 hover:bg-cyan-50 transition-all"
            >
              View all
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
          {servicesData.map((service) => (
            <Link key={service.id} to={`/use-cases/${service.id}`} className="group relative block h-full rounded-[24px] border border-slate-200 bg-white p-6 sm:p-7 shadow-[0_20px_40px_-30px_rgba(15,23,42,0.45)] transition-all duration-300 hover:-translate-y-1 hover:border-[#00B7D1]/40 hover:shadow-[0_28px_50px_-26px_rgba(0,183,209,0.35)]">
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
      </Container>
    </Section>
  );
};

export default Services;
