
import React from 'react';
import { sanitizePhone } from '../../utils/phoneValidation';

interface EarnDetailViewProps {
  onBack: () => void;
}

const partnerTiers = [
  {
    title: 'Motorbike partner',
    pay: '$15 - $22 / hr',
    suitability: 'Urban navigation specialists',
    perks: ['Traffic agility', 'Zero fuel tax incentives', 'Flexible routes'],
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M5.5 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M15 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M15 6a1 1 0 1 0 2 0 1 1 0 1 0-2 0M12 17.5V14l-3-3 4-3 2 3h2" />
      </svg>
    )
  },
  {
    title: 'Car partner',
    pay: '$25 - $40 / hr',
    suitability: 'Professional long-distance partners',
    perks: ['High-value routes', 'Family insurance', 'Executive bonuses'],
    featured: true,
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
        <circle cx="7" cy="17" r="2" />
        <circle cx="17" cy="17" r="2" />
      </svg>
    )
  },
  {
    title: 'Cycle partner',
    pay: '$12 - $18 / hr',
    suitability: 'Short-range eco-experts',
    perks: ['100% green earnings', 'Free maintenance checks', 'No license required'],
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <circle cx="5.5" cy="17.5" r="3.5" />
        <circle cx="18.5" cy="17.5" r="3.5" />
        <path d="M15 6a1 1 0 1 0 2 0 1 1 0 1 0-2 0M12 17.5V14l-3-3 4-3 2 3h2" />
      </svg>
    )
  }
];

const EarnDetailView: React.FC<EarnDetailViewProps> = ({ onBack }) => {
  return (
    <div className="pt-24 pb-24 min-h-screen bg-white">
      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-24">
        <div className="lg:flex items-center gap-16">
          <div className="lg:w-3/5">
            <div className="inline-flex items-center gap-2 px-3 py-1 mb-8 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
              Partner opportunities
            </div>
            <h1 className="text-5xl lg:text-6xl font-bold text-slate-900 leading-[1.05] mb-8 tracking-tighter font-['Space_Grotesk']">
              Fuel your future with <span className="text-brand-gradient">Routeit.</span>
            </h1>
            <p className="text-xl text-slate-500 mb-12 leading-relaxed font-medium max-w-2xl">
              Deliver for a store on your own schedule. You see what each delivery pays before you take it, and your earnings and payout requests are in the app.
            </p>
            <div className="flex gap-12 items-center">
               <div>
                  <p className="text-4xl font-black text-slate-900">$2.4M+</p>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Paid to partners monthly</p>
               </div>
               <div className="w-px h-12 bg-slate-200"></div>
               <div>
                  <p className="text-4xl font-black text-[#00C966]">100%</p>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Flexible schedule</p>
               </div>
            </div>
          </div>
          <div className="lg:w-2/5 mt-16 lg:mt-0 relative">
             <div className="absolute -inset-10 bg-brand-gradient opacity-10 blur-[100px] rounded-full"></div>
             <img 
              src="/asset/images/Do%20delivery.jpg"
              alt="Fuel your future with Routeit"
              className="relative rounded-[48px] shadow-2xl border-8 border-white aspect-[4/5] object-cover"
             />
             <div className="absolute top-10 -left-10 bg-white p-6 rounded-3xl shadow-xl border border-slate-50 animate-float">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#00C966] text-white rounded-[15px] flex items-center justify-center">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Last earning</p>
                    <p className="text-xl font-bold text-slate-800 tracking-tight">+$42.80</p>
                  </div>
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* Tier Selection */}
      <div className="bg-slate-50 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center mb-16">
          <h2 className="text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight mb-4 font-['Space_Grotesk']">Choose your path</h2>
          <p className="text-slate-500 font-medium text-lg">Different vehicles, different rewards. Select the role that fits you best.</p>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          {partnerTiers.map((tier) => (
            <div 
              key={tier.title}
              className={`relative bg-white p-10 rounded-[15px] border shadow-sm transition-all hover:-translate-y-2 duration-500 ${tier.featured ? 'border-[#2548AB] shadow-[0_40px_80px_-20px_rgba(37,72,171,0.1)]' : 'border-slate-100 hover:border-[#00B7D1]'}`}
            >
              {tier.featured && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-brand-gradient text-white px-6 py-1 rounded-full text-[11px] font-black uppercase tracking-widest shadow-lg">
                  Most popular
                </div>
              )}
              <div className={`w-16 h-16 rounded-[15px] flex items-center justify-center mb-8 ${tier.featured ? 'bg-[#2548AB] text-white shadow-lg shadow-blue-200' : 'bg-slate-50 text-slate-400'}`}>
                {tier.icon}
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">{tier.title}</h3>
              <p className="text-[#00C966] font-black text-3xl mb-4">{tier.pay}</p>
              <p className="text-slate-400 text-sm mb-8 font-medium">{tier.suitability}</p>
              <div className="space-y-4 mb-10">
                {tier.perks.map((perk, i) => (
                  <div key={i} className="flex items-center gap-3 text-slate-600 font-medium">
                    <svg className="w-5 h-5 text-[#00C966]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-sm">{perk}</span>
                  </div>
                ))}
              </div>
              <button
                onClick={() => document.getElementById('apply-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className={`w-full py-4 rounded-[15px] font-bold transition-all ${tier.featured ? 'bg-brand-gradient text-white shadow-xl hover:shadow-2xl' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'}`}
              >
                Apply for {tier.title}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Requirements & Form */}
      <div className="py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="lg:flex gap-24 items-start">
           <div className="lg:w-1/2">
              <h2 className="text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight mb-8 font-['Space_Grotesk']">What you need</h2>
              <div className="space-y-12">
                {[
                  { title: 'Valid documents', desc: 'A valid driving license, vehicle registration, and ID proof are mandatory for verification.' },
                  { title: 'Smartphone', desc: 'A smartphone with iOS 14+ or Android 10+ to run the Routeit partner app flawlessly.' },
                  { title: 'Safety gear', desc: 'Compliance with safety standards including helmets for bikes/cycles and seatbelts for cars.' }
                ].map((item, i) => (
                  <div key={i} className="flex gap-6 group">
                    <div className="w-16 h-16 bg-white border-2 border-slate-100 rounded-3xl flex items-center justify-center flex-shrink-0 group-hover:border-[#2548AB] group-hover:bg-blue-50 transition-all duration-500 shadow-sm">
                      <span className="text-2xl font-black text-[#2548AB] opacity-20 group-hover:opacity-100">{i + 1}</span>
                    </div>
                    <div>
                      <h4 className="text-xl font-bold text-slate-900 mb-2">{item.title}</h4>
                      <p className="text-slate-500 leading-relaxed font-medium">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-16 p-8 bg-slate-900 rounded-[15px] text-white relative overflow-hidden">
                 <div className="absolute top-0 right-0 w-32 h-32 bg-brand-gradient opacity-20 rounded-full blur-[60px]"></div>
                 <h4 className="text-2xl font-bold mb-4 font-['Space_Grotesk']">Partner support</h4>
                 <p className="text-slate-400 font-medium mb-6">Our dedicated partner success team is available 24/7 to help you optimize your routes and earnings.</p>
                 <a href="#/support" className="text-[#00B7D1] font-bold flex items-center gap-2 hover:translate-x-2 transition-transform">
                   Read support docs
                   <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                   </svg>
                 </a>
              </div>
           </div>

           <div className="lg:w-1/2 mt-16 lg:mt-0">
              <div id="apply-form" className="bg-white p-10 lg:p-14 rounded-[48px] border border-slate-100 shadow-[0_50px_100px_-20px_rgba(0,0,0,0.06)] relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-brand-gradient"></div>
                <h3 className="text-3xl font-bold mb-2 font-['Space_Grotesk']">Express registration</h3>
                <p className="text-slate-400 font-medium mb-10">Sign up in minutes. Start earning within 48 hours.</p>
                
                <form className="space-y-6">
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest">First name</label>
                      <input type="text" className="w-full px-6 py-4 bg-slate-50 rounded-[15px] border-none focus:ring-2 focus:ring-[#00B7D1] transition-all font-bold" placeholder="Alex" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Last name</label>
                      <input type="text" className="w-full px-6 py-4 bg-slate-50 rounded-[15px] border-none focus:ring-2 focus:ring-[#00B7D1] transition-all font-bold" placeholder="Rivers" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Phone number</label>
                    <div className="flex gap-2">
                      <select className="px-4 py-4 bg-slate-50 rounded-[15px] border-none font-bold text-slate-600">
                        <option>+1</option>
                        <option>+44</option>
                        <option>+91</option>
                      </select>
                      <input type="tel" onChange={(e) => { e.target.value = sanitizePhone(e.target.value); }} maxLength={17} className="flex-1 px-6 py-4 bg-slate-50 rounded-[15px] border-none focus:ring-2 focus:ring-[#00B7D1] transition-all font-bold" placeholder="555-0123" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Vehicle type</label>
                    <select className="w-full px-6 py-4 bg-slate-50 rounded-[15px] border-none focus:ring-2 focus:ring-[#00B7D1] transition-all font-bold text-slate-600">
                      <option>Select your vehicle...</option>
                      <option>Motorbike / scooter</option>
                      <option>Sedan / car</option>
                      <option>Bicycle</option>
                      <option>Van / truck</option>
                    </select>
                  </div>
                  <div className="pt-6">
                    <button type="submit" className="btn-ui btn-ui-lg w-full bg-brand-gradient text-white rounded-[15px] font-black text-xl shadow-2xl hover:scale-[1.02] active:scale-95 transition-all">
                      Continue to onboarding
                    </button>
                    <p className="text-xs text-slate-400 font-medium text-center mt-6">
                      By signing up, you agree to Routeit's terms of service and privacy policy.
                    </p>
                  </div>
                </form>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default EarnDetailView;
