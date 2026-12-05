
import React, { useState } from 'react';

interface HowItWorksDetailViewProps {
  onBack: () => void;
}

const customerSteps = [
  {
    title: 'Download & identity',
    desc: 'Install the Routeit app and create your secure profile. Link your preferred payment method for effortless one-click transactions.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A10.003 10.003 0 0012 3m0 0V5m0-2a9.985 9.985 0 018.535 4.708l-.054.09m-3.44 2.041A9.997 9.997 0 0112 21" />
      </svg>
    )
  },
  {
    title: 'Select your modality',
    desc: 'Choose from bike rides, Routeit pro (luxury), express delivery, or heavy freight. Our AI will suggest the most efficient option based on your needs.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    )
  },
  {
    title: 'AI dispatch engine',
    desc: 'Once you confirm, our proprietary algorithm matches you with the nearest top-rated partner. You receive an instant ETA and upfront pricing.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    )
  },
  {
    title: 'Satellite tracking',
    desc: 'Watch your delivery or ride in real-time. Share your live location with friends or family for added security and transparency.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
      </svg>
    )
  }
];

const partnerSteps = [
  {
    title: 'Partner onboarding',
    desc: 'Register via our partner app. Upload your vehicle details and required certifications for our rapid review process.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    )
  },
  {
    title: 'Verification queue',
    desc: 'The store reviews your documents, your photo and your vehicle, and opens your account once they are approved.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m5.618-4.016A3.33 3.33 0 0014.118 4H5.882a3.33 3.33 0 00-3.382 3.382v8.236A3.33 3.33 0 005.882 19h8.236a3.33 3.33 0 003.382-3.382V7.618a3.33 3.33 0 00-.553-1.634z" />
      </svg>
    )
  },
  {
    title: 'Go live & accept',
    desc: 'Toggle your status to "active". Accept incoming requests with optimized route previews that calculate traffic and potential multi-stop earnings.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728m-9.9-2.828a5 5 0 010-7.07m7.072 0a5 5 0 010 7.07M13 12a1 1 0 11-2 0 1 1 0 012 0z" />
      </svg>
    )
  },
  {
    title: 'Instant payout',
    desc: 'Earnings are credited to your virtual wallet immediately after completion. Withdraw to your bank account with zero delay.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    )
  }
];

const HowItWorksDetailView: React.FC<HowItWorksDetailViewProps> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<'customer' | 'partner'>('customer');

  return (
    <div className="pt-24 pb-24 min-h-screen bg-white">
      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-20 text-center">
        <h1 className="text-5xl lg:text-6xl font-bold text-slate-900 mb-8 tracking-tighter font-['Space_Grotesk'] leading-tight">
          How it works: <br />
          <span className="text-brand-gradient">engineered simplicity.</span>
        </h1>
        <p className="text-xl text-slate-500 max-w-3xl mx-auto font-medium">
          Routeit isn't just an app—it's a sophisticated logistics infrastructure designed to move people and things with unprecedented speed and safety.
        </p>
      </div>

      {/* Tab Selector */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-24">
        <div className="flex justify-center">
          <div className="inline-flex p-1.5 bg-slate-100 rounded-[28px] shadow-inner">
            <button 
              onClick={() => setActiveTab('customer')}
              className={`px-10 py-4 rounded-[24px] font-bold text-lg transition-all duration-300 ${activeTab === 'customer' ? 'bg-white text-[#2548AB] shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
            >
              For customers
            </button>
            <button 
              onClick={() => setActiveTab('partner')}
              className={`px-10 py-4 rounded-[24px] font-bold text-lg transition-all duration-300 ${activeTab === 'partner' ? 'bg-white text-[#2548AB] shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
            >
              For partners
            </button>
          </div>
        </div>
      </div>

      {/* Process Visualization */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-32">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div className="space-y-12">
            {(activeTab === 'customer' ? customerSteps : partnerSteps).map((step, idx) => (
              <div key={idx} className="flex gap-8 group">
                <div className="flex-shrink-0 w-16 h-16 bg-white border border-slate-100 rounded-[15px] flex items-center justify-center text-[#2548AB] shadow-sm group-hover:bg-[#00C966]/10 group-hover:text-[#00C966] group-hover:border-[#00C966]/30 group-hover:shadow-xl transition-all duration-500">
                   {step.icon}
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 mb-3 font-['Space_Grotesk'] group-hover:text-[#2548AB] transition-colors">
                    {step.title}
                  </h3>
                  <p className="text-slate-500 text-lg leading-relaxed font-medium">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="relative">
             <div className="absolute -inset-10 bg-brand-gradient opacity-10 blur-[100px] rounded-full"></div>
             <div className="relative bg-slate-900 rounded-[56px] overflow-hidden shadow-2xl p-10 lg:p-16 border-8 border-slate-800">
                <div className="absolute top-0 right-0 p-8">
                   <div className="flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-md rounded-full border border-white/20">
                      <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                      <span className="text-[11px] font-black text-white uppercase tracking-widest">Live cloud data</span>
                   </div>
                </div>
                
                <h4 className="text-3xl font-bold text-white mb-6 font-['Space_Grotesk']">Under the hood</h4>
                <p className="text-slate-400 mb-10 leading-relaxed font-medium">
                  The driver app sends the driver's position while they are on duty. The store's dashboard, the customer's order page and the tracking link all read from it, so everyone sees the same progress and the same estimated arrival time.
                </p>

                <div className="space-y-6">
                  {/* Facts only: the figures that used to sit here (a latency
                      in milliseconds, an "AI accuracy" percentage) had nothing
                      behind them, and a public page must not claim them. */}
                  {[
                    { label: 'Driver position', value: 'Live', icon: '⚡' },
                    { label: 'Tracking link', value: 'No sign-in', icon:'🧠' }
                  ].map((stat, i) => (
                    <div key={i} className="flex items-center justify-between p-6 bg-white/5 rounded-[15px] border border-white/10">
                       <div className="flex items-center gap-4">
                          <span className="text-2xl">{stat.icon}</span>
                          <span className="font-bold text-slate-300 uppercase text-xs tracking-widest">{stat.label}</span>
                       </div>
                       <span className="text-2xl font-black text-brand-gradient">{stat.value}</span>
                    </div>
                  ))}
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* Safety & Trust Section */}
      <div className="bg-slate-50 py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
           <div className="text-center mb-20">
              <h2 className="text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">Safety first, always.</h2>
              <p className="mt-4 text-slate-500 text-lg font-medium">Our technology is built to protect every mile of your journey.</p>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {[
                { title: 'Identity verified', desc: 'Every partner undergoes multi-factor ID verification and background vetting.', img: '/assets/Images/Partner%20Ready/Parcel%20&%20Delivery%20%285%29.jpg' },
                { title: 'Ride monitoring', desc: 'Active rides are monitored by our 24/7 AI security hub for unusual route deviations.', img: '/asset/images/Support%20team.jpg' },
                { title: 'Feedback loop', desc: 'Two-way ratings ensure only the highest quality participants remain in the network.', img: '/asset/images/img003.jpg' }
              ].map((item, i) => (
                <div key={i} className="bg-white rounded-[40px] overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-500 group">
                   <div className="h-56 overflow-hidden">
                      <img src={item.img} alt={item.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                   </div>
                   <div className="p-10">
                      <h3 className="text-2xl font-bold text-slate-900 mb-4">{item.title}</h3>
                      <p className="text-slate-500 font-medium leading-relaxed">{item.desc}</p>
                   </div>
                </div>
              ))}
           </div>
        </div>
      </div>

      {/* FAQ Section */}
      <div className="py-32 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-4xl font-bold text-slate-900 text-center mb-16 font-['Space_Grotesk']">Common questions</h2>
        <div className="space-y-6">
           {[
             { q: 'How is the price calculated?', a: 'Prices are calculated based on distance, estimated time, and current demand. You will always see an upfront price before confirming your request.' },
             { q: 'Is my data secure?', a: 'We limit access to personal information and use reasonable measures to protect it. Card payments are processed by Stripe. Some details are shared with the store, driver and service providers that a delivery needs, as the privacy policy explains.' },
             { q: 'What vehicles are supported?', a: 'We support everything from bicycles for food delivery to freight trucks for industrial logistics. Choose the category that fits your cargo.' },
             { q: 'How long does partner onboarding take?', a: 'Most partners are verified and ready to earn within 24 to 48 hours of submitting their complete documentation.' }
           ].map((faq, i) => (
             <div key={i} className="p-8 bg-white border border-slate-100 rounded-[32px] hover:border-[#00B7D1] transition-all cursor-pointer shadow-sm">
                <h4 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-4">
                  <span className="text-[#00B7D1]">Q:</span> {faq.q}
                </h4>
                <p className="text-slate-500 font-medium leading-relaxed pl-9">
                  {faq.a}
                </p>
             </div>
           ))}
        </div>
      </div>
    </div>
  );
};

export default HowItWorksDetailView;
