
import React from 'react';
import { PressRelease } from '../../types';
import { SUPPORT_EMAIL } from '../../data/supportContact';

export const pressDatabase: PressRelease[] = [
  {
    id: 'pr-1',
    title: 'Routeit announces $450m series c funding to accelerate global expansion',
    date: 'January 20, 2026',
    location: 'Tech City, CA',
    category: 'Corporate',
    excerpt: 'Investment led by Global Ventures will fuel expansion into 25 new metropolitan markets across Asia and Europe.',
    content: 'Full content goes here...',
    image: '/assets/Images/Partner%20Ready/Parcel%20&%20Delivery%20%281%29.jpg'
  },
  {
    id: 'pr-2',
    title: 'Routeit launches "guardian AI" safety system worldwide',
    date: 'December 12, 2025',
    location: 'Mumbai, India',
    category: 'Tech',
    excerpt: 'New real-time monitoring protocol reduces safety incidents by 65% in pilot cities.',
    content: 'Full content goes here...',
    image: '/assets/Images/Support/Support%20Team%20%281%29.jpg'
  },
  {
    id: 'pr-3',
    title: 'Routeit commits to 100% zero-emission fleet by 2030',
    date: 'October 05, 2025',
    location: 'London, UK',
    category: 'Sustainability',
    excerpt: 'Partnership with EV manufacturers to provide subsidized electric scooters to 50,000 partners.',
    content: 'Full content goes here...',
    image: '/asset/images/img006.jpg'
  }
];

interface PressReleaseListViewProps {
  onBack: () => void;
  onNavigatePress: (id: string) => void;
}

const PressReleaseListView: React.FC<PressReleaseListViewProps> = ({ onBack, onNavigatePress }) => {
  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      {/* Hero */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-20">
        <div className="lg:flex items-end justify-between gap-16">
          <div className="lg:w-2/3">
             <div className="inline-flex items-center gap-2 px-3 py-1 mb-8 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
                Routeit newsroom
             </div>
             <h1 className="text-4xl lg:text-6xl font-bold text-slate-900 leading-[0.95] tracking-tighter font-['Space_Grotesk']">
                Latest <br /> <span className="text-brand-gradient">announcements.</span>
             </h1>
          </div>
          <div className="lg:w-1/3 mt-8 lg:mt-0 text-slate-500 font-medium text-lg leading-relaxed">
             Official press releases, news updates, and media resources from the Routeit global corporate office.
          </div>
        </div>
      </div>

      {/* Featured Release */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-24">
         <div 
           onClick={() => onNavigatePress(pressDatabase[0].id)}
           className="group relative bg-slate-900 rounded-[56px] overflow-hidden flex flex-col lg:flex-row cursor-pointer shadow-2xl shadow-blue-900/10 border border-white/5"
         >
            <div className="lg:w-1/2 h-80 lg:h-auto overflow-hidden">
               <img src={pressDatabase[0].image} alt={pressDatabase[0].title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" />
            </div>
            <div className="lg:w-1/2 p-12 lg:p-20 relative z-10">
               <span className="text-[#00C966] text-[11px] font-black uppercase tracking-[0.4em] mb-6 block">Featured release</span>
               <h2 className="text-3xl lg:text-5xl font-bold text-white mb-8 font-['Space_Grotesk'] leading-tight">{pressDatabase[0].title}</h2>
               <p className="text-slate-400 text-lg mb-10 leading-relaxed">{pressDatabase[0].excerpt}</p>
               <div className="flex items-center justify-between pt-10 border-t border-white/10">
                  <div className="text-white font-bold">{pressDatabase[0].date}</div>
                  <button className="text-[#00B7D1] font-black uppercase tracking-widest text-xs flex items-center gap-3">
                     Read full story
                     <svg className="w-5 h-5 group-hover:translate-x-2 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                     </svg>
                  </button>
               </div>
            </div>
         </div>
      </div>

      {/* List Feed */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-10 mb-32">
         {pressDatabase.slice(1).map(pr => (
           <div 
             key={pr.id}
             onClick={() => onNavigatePress(pr.id)}
             className="bg-white p-10 rounded-[40px] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-2 transition-all duration-500 cursor-pointer group"
           >
              <div className="flex items-center justify-between mb-8">
                 <span className="px-4 py-1.5 bg-slate-50 text-slate-400 rounded-full text-[11px] font-black uppercase tracking-widest border border-slate-100">{pr.category}</span>
                 <span className="text-slate-400 text-xs font-bold">{pr.date}</span>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-6 font-['Space_Grotesk'] group-hover:text-[#2548AB] transition-colors line-clamp-2">{pr.title}</h3>
              <p className="text-slate-500 mb-8 leading-relaxed font-medium line-clamp-2">{pr.excerpt}</p>
              <button className="text-[#00B7D1] font-bold text-sm flex items-center gap-2">
                 Read release
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                 </svg>
              </button>
           </div>
         ))}
      </div>

      {/* Media Kit Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
         <div className="bg-slate-50 rounded-[56px] p-12 lg:p-24 lg:flex items-center gap-24 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-brand-gradient opacity-5 rounded-full blur-[100px]"></div>
            <div className="lg:w-1/2">
               <h2 className="text-4xl lg:text-5xl font-bold text-slate-900 mb-8 font-['Space_Grotesk']">Media kit</h2>
               <p className="text-slate-500 text-xl leading-relaxed mb-12">
                  Access official Routeit brand assets, including logos, high-resolution imagery, and executive headshots for editorial use.
               </p>
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button className="btn-ui btn-ui-lg px-8 bg-white border border-slate-200 rounded-[15px] font-bold text-slate-800 hover:shadow-lg transition-all">
                     Download brand logos (zip)
                     <svg className="w-5 h-5 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </button>
                  <button className="btn-ui btn-ui-lg px-8 bg-white border border-slate-200 rounded-[15px] font-bold text-slate-800 hover:shadow-lg transition-all">
                     Executive bios (PDF)
                     <svg className="w-5 h-5 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </button>
               </div>
            </div>
            <div className="lg:w-1/2 mt-16 lg:mt-0 relative">
               <div className="bg-white p-10 rounded-[40px] shadow-xl border border-slate-100">
                  <h4 className="text-xl font-bold text-slate-900 mb-6 font-['Space_Grotesk']">Media inquiries</h4>
                  <p className="text-slate-500 mb-8 font-medium">For all press and interview requests, please contact our global communications team.</p>
                  <div className="flex items-center gap-4">
                     <div className="w-12 h-12 bg-blue-50 rounded-[15px] flex items-center justify-center text-[#2548AB]">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                     </div>
                     <div>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Global PR lead</p>
                        <p className="text-lg font-bold text-slate-900">{SUPPORT_EMAIL}</p>
                     </div>
                  </div>
               </div>
            </div>
         </div>
      </div>
    </div>
  );
};

export default PressReleaseListView;
