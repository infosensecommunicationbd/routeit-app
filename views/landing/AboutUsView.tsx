
import React from 'react';
import { ViewPath, Language } from '../../types';
import { translations } from '../../translations';

interface AboutUsViewProps {
  onBack: () => void;
  onNavigate: (path: ViewPath) => void;
  currentLang?: Language;
}

const AboutUsView: React.FC<AboutUsViewProps> = ({ onBack, onNavigate, currentLang = 'en' }) => {
  const t = translations[currentLang].about;
  const common = translations[currentLang].common;
  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-14">
        <div className="lg:flex items-center gap-16">
          <div className="lg:w-3/5">
            <div className="inline-flex items-center gap-2 px-3 py-1 mb-8 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
              {t.badge}
            </div>
            <h1 className="text-4xl lg:text-6xl font-bold text-slate-900 leading-[0.95] mb-5 tracking-tighter font-['Space_Grotesk']">
              {t.title1} <br />
              <span className="text-brand-gradient">{t.title2}</span> <br />
              {t.title3}
            </h1>
            <p className="text-lg text-slate-500 mb-8 leading-relaxed font-medium max-w-2xl">
              {t.description}
            </p>
          </div>
          <div className="lg:w-2/5 mt-16 lg:mt-0 relative">
             <div className="absolute -inset-10 bg-brand-gradient opacity-10 blur-[100px] rounded-full"></div>
             <img 
              src="/asset/images/Happy%20cusomers.jpg"
              alt="Routeit team and partners" 
              className="relative rounded-[15px] shadow-2xl border-8 border-white aspect-[4/5] object-cover"
             />
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="bg-slate-900 py-24 mb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
           <div className="grid grid-cols-2 lg:grid-cols-4 gap-12 text-center">
              {[
                { val: '6', label: 'Languages supported' },
                { val: '14-day', label: 'Free trial' },
                { val: '3', label: 'Web, customer and driver apps' },
                { val: 'Real-time', label: 'Tracking on every delivery' }
              ].map((stat, i) => (
                <div key={i} className="group">
                   <p className="text-5xl lg:text-7xl font-black text-white mb-4 font-['Space_Grotesk'] group-hover:text-brand-gradient transition-colors duration-500">{stat.val}</p>
                   <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">{stat.label}</p>
                </div>
              ))}
           </div>
        </div>
      </div>

      {/* Core Values */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-16">
        <div className="text-center mb-20">
          <h2 className="text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">{t.coreValuesTitle}</h2>
          <p className="mt-4 text-slate-500 text-lg font-medium">{t.coreValuesDesc}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {[
            {
              title: t.innovationTitle,
              desc: t.innovationDesc,
              icon: '🚀'
            },
            {
              title: t.safetyTitle,
              desc: t.safetyDesc,
              icon: '🛡️'
            },
            {
              title: t.sustainabilityTitle,
              desc: t.sustainabilityDesc,
              icon: '🌱'
            }
          ].map((value, i) => (
            <div key={i} className="bg-white p-12 rounded-[15px] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-2 transition-all duration-500 group">
               <div className="w-16 h-16 bg-slate-50 rounded-[15px] flex items-center justify-center text-4xl mb-8 group-hover:bg-brand-gradient transition-all duration-500">
                  {value.icon}
               </div>
               <h3 className="text-2xl font-bold text-slate-900 mb-4 font-['Space_Grotesk']">{value.title}</h3>
               <p className="text-slate-500 leading-relaxed font-medium">{value.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Our Story Section */}
      <div className="bg-slate-50 py-32 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
           <div className="lg:flex items-center gap-24">
              <div className="lg:w-1/2 relative">
                 <div className="absolute -top-24 -left-24 w-64 h-64 bg-brand-gradient opacity-10 rounded-full blur-[100px]"></div>
                 <h2 className="text-4xl lg:text-5xl font-bold text-slate-900 mb-8 font-['Space_Grotesk']">{t.storyTitle}</h2>
                 <div className="space-y-8 text-lg text-slate-600 font-medium leading-relaxed">
                    <p>{t.storyP1}</p>
                    <p>{t.storyP2}</p>
                    <p>{t.storyP3}</p>
                 </div>
              </div>
              <div className="lg:w-1/2 mt-16 lg:mt-0">
                 <div className="grid grid-cols-2 gap-6">
                    <img src="/asset/images/Support%20team.jpg" className="rounded-[15px] shadow-lg h-64 w-full object-cover" alt="Support team" />
                    <img src="/assets/Images/Earn/Earn%20by%20Delivery%20%283%29.jpg" className="rounded-[15px] shadow-lg h-64 w-full object-cover mt-12" alt="Routeit partners" />
                    <img src="/asset/images/Partner%20with%20local%20marchents.jpg" className="rounded-[15px] shadow-lg h-64 w-full object-cover -mt-12" alt="Partner ecosystem" />
                    <img src="/asset/images/img004.jpg" className="rounded-[15px] shadow-lg h-64 w-full object-cover" alt="Routeit app" />
                 </div>
              </div>
           </div>
        </div>
      </div>

      {/* Leadership */}
      <div className="py-32 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <h2 className="text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">{t.leadershipTitle}</h2>
          <p className="mt-4 text-slate-500 text-lg font-medium">{t.leadershipDesc}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12">
           {[
             { name: 'Marcus Thorne', role: 'CEO & Founder', img: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=400&auto=format&fit=crop' },
             { name: 'Anya Chen', role: 'Chief of Technology', img: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?q=80&w=400&auto=format&fit=crop' },
             { name: 'Elena Vance', role: 'Operations Director', img: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=400&auto=format&fit=crop' },
             { name: 'David Park', role: 'Head of AI Research', img: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=400&auto=format&fit=crop' }
           ].map((leader, i) => (
             <div key={i} className="text-center group">
                <div className="mb-6 relative mx-auto w-48 h-48 lg:w-full lg:h-80 rounded-[15px] overflow-hidden grayscale group-hover:grayscale-0 transition-all duration-700">
                   <img src={leader.img} alt={leader.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                </div>
                <h4 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk']">{leader.name}</h4>
                <p className="text-[#00B7D1] font-black uppercase tracking-widest text-[11px] mt-2">{leader.role}</p>
             </div>
           ))}
        </div>
      </div>

      {/* Global Presence */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-32">
         <div className="bg-slate-900 rounded-[15px] p-12 lg:p-24 relative overflow-hidden text-center lg:text-left">
            <div className="absolute top-0 right-0 w-full h-full opacity-10 pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]"></div>
            <div className="lg:flex items-center gap-24 relative z-10">
               <div className="lg:w-1/2">
                  <h2 className="text-4xl lg:text-6xl font-bold text-white mb-8 font-['Space_Grotesk'] tracking-tight">{t.globalTitle} <br /> <span className="text-brand-gradient">{t.globalTitleHighlight}</span></h2>
                  <p className="text-slate-400 text-xl leading-relaxed mb-12">
                    {t.globalDesc}
                  </p>
                  <button
                    onClick={() => onNavigate('contact' as ViewPath)}
                    className="btn-ui btn-ui-lg bg-brand-gradient text-white px-12 rounded-[15px] font-black text-lg shadow-2xl hover:scale-105 active:scale-95 transition-all"
                  >
                    {t.partnerBtn}
                  </button>
               </div>
               <div className="lg:w-1/2 mt-16 lg:mt-0 grid grid-cols-2 gap-8">
                  {[
                    { country: 'United States', status: 'Core hub' },
                    { country: 'United Kingdom', status: 'Express center' },
                    { country: 'India', status: 'AI research' },
                    { country: 'France', status: 'EU logistics' }
                  ].map((loc, i) => (
                    <div key={i} className="bg-white/5 border border-white/10 p-8 rounded-[15px] text-left">
                       <p className="text-white font-bold text-lg mb-1">{loc.country}</p>
                       <p className="text-[#00C966] text-[11px] font-black uppercase tracking-widest">{loc.status}</p>
                    </div>
                  ))}
               </div>
            </div>
         </div>
      </div>
    </div>
  );
};

export default AboutUsView;

