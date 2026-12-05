import React from 'react';
import { Container, Section } from '../common/SharedUI';

interface FinalCTASectionProps {
  onNavigate: (path: string) => void;
}

const FinalCTASection: React.FC<FinalCTASectionProps> = ({ onNavigate }) => {
  return (
    <Section>
      <Container>
        <div className="bg-linear-to-r from-green-50 via-emerald-50 to-cyan-50 rounded-[28px] px-8 py-14 lg:px-20 lg:py-16 text-center">
          <h2 className="text-3xl lg:text-4xl font-bold text-slate-900 mb-4 font-['Space_Grotesk'] tracking-tight">
            Start now and scale at your own pace
          </h2>
          <p className="text-slate-500 font-medium mb-8 max-w-lg mx-auto">
            Launch quickly, invite your team, and upgrade only when your delivery volume grows.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => onNavigate('/signup')}
              className="btn-ui btn-ui-lg group relative px-10 bg-brand-gradient text-white rounded-[15px] font-black transition-all shadow-[0_25px_50px_-12px_rgba(37,72,171,0.35)] hover:shadow-[0_30px_60px_-12px_rgba(0,183,209,0.45)] overflow-hidden active:scale-95 text-base"
            >
              <span className="relative z-10">Get started</span>
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
            </button>
            <button
              onClick={() => onNavigate('/contact-sales')}
              className="btn-ui btn-ui-lg px-10 bg-white border border-slate-200 text-slate-800 rounded-[15px] font-black hover:border-[#00B7D1] hover:text-[#00B7D1] transition-all active:scale-95 text-base"
            >
              Talk to sales
            </button>
          </div>
        </div>
      </Container>
    </Section>
  );
};

export default FinalCTASection;
