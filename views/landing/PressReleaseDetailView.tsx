
import React from 'react';
import { useParams } from 'react-router-dom';
import { pressDatabase } from './PressReleaseListView';
import { SUPPORT_EMAIL } from '../../data/supportContact';

interface PressReleaseDetailViewProps {
  pressId?: string;
  onBack?: () => void;
}

const PressReleaseDetailView: React.FC<PressReleaseDetailViewProps> = ({ pressId, onBack }) => {
  const { id } = useParams<{ id: string }>();
  const resolvedId = pressId || id || '';
  const pr = pressDatabase.find(p => p.id === resolvedId);

  if (!pr) return null;

  return (
    <div className="pt-24 pb-24 min-h-screen bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-16">
           <div className="flex items-center gap-4 mb-8">
              <span className="px-4 py-1.5 bg-blue-50 text-[#2548AB] rounded-full text-[11px] font-black uppercase tracking-widest border border-blue-100">{pr.category}</span>
              <span className="text-slate-300">•</span>
              <span className="text-xs font-bold text-slate-400">{pr.date}</span>
           </div>
           <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 tracking-tighter font-['Space_Grotesk'] leading-[1.05] mb-10">
              {pr.title}
           </h1>
           <p className="text-xl text-slate-500 font-bold border-l-4 border-[#00B7D1] pl-8 py-2 italic leading-relaxed">
              {pr.excerpt}
           </p>
        </div>

        <div className="rounded-[48px] overflow-hidden shadow-2xl mb-16 h-[500px]">
           <img src={pr.image} alt={pr.title} className="w-full h-full object-cover" />
        </div>

        <div className="prose prose-slate prose-lg lg:prose-xl max-w-none text-slate-600 font-medium leading-loose mb-20">
           <p className="text-slate-900 font-bold mb-8">{pr.location.toUpperCase()} - {pr.date}</p>
           
           <p>
              Routeit, the global leader in real-time delivery and logistics infrastructure, today officially announced its latest milestone in the evolution of urban mobility. This announcement underscores our unwavering commitment to providing high-frequency, AI-driven solutions that serve both modern businesses and individuals alike.
           </p>
           
           <h3 className="text-slate-900 font-bold font-['Space_Grotesk'] text-2xl mt-12 mb-6">Strategic milestones</h3>
           <p>
              The initiative represents over 18 months of intensive research and development within our global innovation labs. By integrating proprietary edge-computing nodes with localized traffic forecasting, Routeit continues to outpace traditional logistics providers in speed, reliability, and partner satisfaction.
           </p>

           <div className="my-16 p-10 bg-slate-50 rounded-[40px] border border-slate-100 italic text-slate-700">
              "This step is more than just an expansion; it's a statement about the future of cities. We are building the nervous system of modern urban commerce."
              <span className="block not-italic font-bold text-slate-900 mt-6 text-sm uppercase tracking-widest">Marcus thorne, CEO of Routeit</span>
           </div>

           <h3 className="text-slate-900 font-bold font-['Space_Grotesk'] text-2xl mt-12 mb-6">About Routeit</h3>
           <p className="text-sm">
              Routeit is a state-of-the-art real-time delivery platform that bridges the gap between digital demand and physical logistics. Serving millions of users across 12 countries, Routeit offers a unified ecosystem for bike rides, executive cars, courier services, and industrial freight. For more information, visit www.Routeit.Com.
           </p>
        </div>

        <div className="pt-16 border-t border-slate-100 flex flex-col items-center text-center">
           <div className="w-16 h-16 bg-slate-900 text-white rounded-3xl flex items-center justify-center mb-8 shadow-xl">
              <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2L13.84 8.16L20 10L13.84 11.84L12 18L10.16 11.84L4 10L10.16 8.16L12 2Z" /></svg>
           </div>
           <h4 className="text-2xl font-bold text-slate-900 mb-4 font-['Space_Grotesk']">Media contact</h4>
           <p className="text-slate-500 font-medium mb-10">{SUPPORT_EMAIL}</p>
           <div className="flex gap-4">
              <button className="btn-ui btn-ui-md px-8 bg-slate-100 text-slate-900 rounded-[15px] font-bold hover:bg-slate-200 transition-all">Download assets</button>
              <button className="btn-ui btn-ui-md px-8 bg-brand-gradient text-white rounded-[15px] font-bold shadow-lg">Share release</button>
           </div>
        </div>
      </div>
    </div>
  );
};

export default PressReleaseDetailView;
