import React from 'react';
import { Container, Section, Heading } from '../common/SharedUI';

const valueProps = [
  {
    icon: <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><rect x="1" y="3" width="15" height="13" rx="2" /><path d="M16 8h4l3 3v5h-7V8z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>,
    title: 'Automate daily dispatch',
    description: 'Assign deliveries to your drivers automatically, nearest first or offered to all, or by hand.',
  },
  {
    icon: <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>,
    title: 'Capture better feedback',
    description: 'Request reviews at the right moment and turn successful deliveries into public trust.',
  },
  {
    icon: <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    title: 'Resolve refund cases faster',
    description: 'Track failed deliveries and disputed orders with clear ownership and action history.',
  },
  {
    icon: <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>,
    title: 'Use practical AI insights',
    description: 'Spot bottlenecks, compare locations, and improve on-time delivery with data-backed guidance.',
  },
];

interface ValuePropsSectionProps {
  onNavigate: (path: string) => void;
}

const ValuePropsSection: React.FC<ValuePropsSectionProps> = ({ onNavigate }) => {
  return (
    <Section className="bg-linear-to-b from-green-50/60 to-white">
      <Container>
        <div className="text-center mb-12">
          <Heading level={2} className="mb-4">
            Built for businesses who care about <span className="text-brand-gradient">speed and consistency</span>
          </Heading>
          <p className="text-lg text-slate-500 max-w-3xl mx-auto font-medium">
            Routeit connects your order sources, dispatch workflows, and customer updates in one place so every team can deliver with confidence.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
          {valueProps.map((prop) => (
            <div
              key={prop.title}
              className="group p-6 bg-white rounded-[20px] border border-slate-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
            >
              <div className="mb-4 text-[#00B7D1]">{prop.icon}</div>
              <h3 className="text-lg font-bold text-slate-900 mb-2 font-['Space_Grotesk'] group-hover:text-[#2548AB] transition-colors">{prop.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed font-medium">{prop.description}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center">
          <button
            onClick={() => onNavigate('/features')}
            className="btn-ui btn-ui-lg group relative px-10 bg-brand-gradient text-white rounded-[15px] font-black transition-all shadow-[0_25px_50px_-12px_rgba(37,72,171,0.35)] hover:shadow-[0_30px_60px_-12px_rgba(0,183,209,0.45)] overflow-hidden active:scale-95 text-base"
          >
            <span className="relative z-10">Explore features</span>
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
          </button>
        </div>
      </Container>
    </Section>
  );
};

export default ValuePropsSection;
