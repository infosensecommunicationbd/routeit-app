import React from 'react';
import { Container, Section, Heading } from '../common/SharedUI';
import { SUPPORT_EMAIL } from '../../data/supportContact';

const supportChannels = [
  {
    icon: <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5"><path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>,
    title: 'Phone support',
    detail: '+1 (555) 000-0000',
    href: 'tel:+15550000000',
    bgColor: 'bg-green-50',
    iconColor: 'text-[#00C966]',
  },
  {
    icon: <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5"><path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>,
    title: 'Email support',
    detail: SUPPORT_EMAIL,
    href: `mailto:${SUPPORT_EMAIL}`,
    bgColor: 'bg-green-50',
    iconColor: 'text-[#00C966]',
  },
  {
    icon: <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5"><path d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>,
    title: 'AI chat assistant',
    detail: 'Open live chat on any page',
    bgColor: 'bg-green-50',
    iconColor: 'text-[#00C966]',
  },
];

const SupportSection: React.FC = () => {
  return (
    <Section className="bg-slate-50">
      <Container>
        <div className="text-center mb-12">
          <Heading level={2} className="mb-4">
            Reliable support whenever your team needs it
          </Heading>
          <p className="text-lg text-slate-500 max-w-2xl mx-auto font-medium">
            Reach Routeit by phone, email, or in-product chat for onboarding, issue resolution, and operational guidance.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {supportChannels.map((channel) => (
            <div
              key={channel.title}
              className="text-center p-8 bg-white rounded-[20px] border border-slate-100 shadow-sm hover:shadow-lg transition-all"
            >
              <div className={`inline-flex w-16 h-16 rounded-full ${channel.bgColor} ${channel.iconColor} items-center justify-center mb-5`}>
                {channel.icon}
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2 font-['Space_Grotesk']">{channel.title}</h3>
              {channel.href ? (
                <a
                  href={channel.href}
                  className="text-sm text-slate-500 font-medium transition-colors hover:text-[#2548AB] hover:underline underline-offset-4"
                >
                  {channel.detail}
                </a>
              ) : (
                <p className="text-sm text-slate-500 font-medium">{channel.detail}</p>
              )}
            </div>
          ))}
        </div>
      </Container>
    </Section>
  );
};

export default SupportSection;
