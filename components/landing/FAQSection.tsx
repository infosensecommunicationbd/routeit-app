import React, { useState } from 'react';
import { Container, Section, Heading } from '../common/SharedUI';
import { DIRECTORY_SWITCH } from '../../data/publicIntegrations';
import { useIntegrationVisibility } from '../../utils/useIntegrationVisibility';

const allFaqs = [
  {
    question: 'Can Routeit connect with my current ordering stack?',
    answer: 'Yes. Routeit supports POS and ecommerce integrations, plus API and webhook workflows for custom setups.',
  },
  {
    question: 'How do orders get into Routeit?',
    answer: 'Orders can arrive through integrations, API calls, or manual entry from the dispatch dashboard.',
  },
  {
    question: 'Can drivers use Routeit on mobile?',
    answer: 'Yes. Drivers can run the Routeit driver app on Android with order details, messaging, navigation, and proof capture.',
  },
  {
    question: 'Does Routeit automate dispatch decisions?',
    answer: 'Absolutely. Assignment rules can route jobs automatically using availability, proximity, and service constraints.',
  },
  {
    question: 'Can I manage multiple locations in one account?',
    answer: 'Yes. Routeit supports branch-level operations while giving managers a centralized view across locations.',
  },
  {
    question: 'Is there a free trial available?',
    answer: 'Yes. Every plan starts with a 14-day free trial, no credit card required. When the trial ends, paid plans start at $89 per month.',
  },
];

const FAQSection: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // The first two answers promise POS / ecommerce connections that have no
  // code behind them yet, so they say less while the directory is switched off.
  const directoryOn = useIntegrationVisibility().isVisible(DIRECTORY_SWITCH);
  const faqs = directoryOn ? allFaqs : allFaqs.map((faq, i) => (i === 0 ? { ...faq, answer: 'Routeit can post order events to your own systems with outbound webhooks.' }
    : i === 1 ? { ...faq, answer: 'Orders can be entered from the dispatch dashboard or created by your customers in their portal.' }
      : faq));

  return (
    <Section>
      <Container>
        <div className="max-w-3xl mx-auto">
          {faqs.map((faq, i) => (
            <div key={i} className="border-b border-slate-200">
              <button
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                className="w-full flex items-center justify-between py-6 text-left group"
              >
                <span className="text-lg font-semibold text-slate-900 group-hover:text-[#2548AB] transition-colors pr-4">{faq.question}</span>
                <span className="flex-shrink-0 w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-400 group-hover:border-[#00B7D1] group-hover:text-[#00B7D1] transition-all">
                  <svg className={`w-4 h-4 transition-transform ${openIndex === i ? 'rotate-45' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </button>
              {openIndex === i && (
                <div className="pb-6 text-slate-500 font-medium leading-relaxed animate-in fade-in slide-in-from-top-2 duration-300">
                  {faq.answer}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="text-center mt-12">
          <p className="text-slate-500 font-medium mb-4">Need more detail? We can help.</p>
          <button
            onClick={() => onNavigate('/help-center')}
            className="btn-ui btn-ui-md px-8 bg-white border border-slate-200 text-slate-800 rounded-[15px] font-bold hover:border-[#00B7D1] hover:text-[#00B7D1] transition-all active:scale-95"
          >
            Open help center
          </button>
        </div>
      </Container>
    </Section>
  );
};

export default FAQSection;
