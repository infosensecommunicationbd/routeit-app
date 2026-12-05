import React from 'react';
import SEO from '../../components/common/SEO';
import FinalCTASection from '../../components/landing/FinalCTASection';

// Only what a partner can really do with Routeit today. No partner network,
// marketplace or third-party connection is claimed here until it exists.
const partnerPrograms = [
  {
    title: 'Resellers and consultants',
    description: 'Set up Routeit for the stores you advise and help them run their own deliveries.',
    points: ['A separate workspace for each store', 'Roles and permissions for store teams', 'Help from our team during setup'],
  },
  {
    title: 'Courier and fleet operators',
    description: 'Run your own drivers on Routeit and give your customers live tracking.',
    points: ['Driver app with proof of delivery', 'Automatic or manual driver assignment', 'A tracking page for every order'],
  },
  {
    title: 'Software and technology teams',
    description: 'Keep your own systems in step with deliveries as they happen.',
    points: ['Signed webhooks for order events', 'Spreadsheet import and export', 'A connection for AI assistants'],
  },
  {
    title: 'Stores with several locations',
    description: 'Manage every branch from one account while each keeps its own hours and delivery rates.',
    points: ['Locations with their own opening hours', 'Delivery rates by distance or zone', 'One view of all orders'],
  },
];

const PartnersView: React.FC = () => {
  const navigate = (path: string) => {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    window.location.assign(normalizedPath);
  };

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title="Partners | Routeit delivery platform"
        description="Work with Routeit as a reseller, a courier or fleet operator, or a software team. See what you can build on today and talk to our team."
        keywords="delivery partners, reseller, courier software, fleet operators, delivery webhooks"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[15px] border border-cyan-100 bg-cyan-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#00B7D1]">
            Partners
          </span>
          <h1 className="mt-4 text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
            Work with <span className="text-brand-gradient">Routeit</span>
          </h1>
          <p className="mt-3 text-base text-slate-500 max-w-3xl mx-auto font-medium leading-relaxed">
            We are building our partner program. Here is what you can do with Routeit today. Tell us what you have in mind and we will work it out together.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {partnerPrograms.map((program) => (
            <div key={program.title} className="rounded-[24px] border border-slate-100 p-8 bg-white shadow-sm">
              <h2 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk'] mb-4">{program.title}</h2>
              <p className="text-slate-500 font-medium leading-relaxed mb-6">{program.description}</p>
              <ul className="space-y-3">
                {program.points.map((point) => (
                  <li key={point} className="flex items-center gap-3 text-slate-700 font-semibold text-sm">
                    <span className="w-5 h-5 rounded-full bg-green-50 text-[#00C966] border border-green-100 flex items-center justify-center">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <FinalCTASection onNavigate={navigate} />
    </div>
  );
};

export default PartnersView;
