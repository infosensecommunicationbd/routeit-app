import React from 'react';
import { Container, Section, Heading } from '../common/SharedUI';

const DeliveryFeaturesSection: React.FC = () => {
  return (
    <Section>
      <Container>
        <div className="text-center mb-16">
          <Heading level={2} className="mb-4">
            Delivery workflows that <span className="text-brand-gradient">scale with your business</span>
          </Heading>
          <p className="text-lg text-slate-500 max-w-2xl mx-auto font-medium">
            Run dispatch, customer communication, proof of delivery, and route quality from one connected platform.
          </p>
        </div>

        {/* For Customers */}
        <div className="lg:flex items-center gap-16 mb-24">
          <div className="lg:w-1/2 mb-10 lg:mb-0">
            <span className="text-sm font-bold text-[#00C966] uppercase tracking-widest mb-3 block">For your customers</span>
            <h3 className="text-3xl lg:text-4xl font-bold text-slate-900 mb-8 font-['Space_Grotesk'] tracking-tight">
              Keep customers informed from checkout to doorstep
            </h3>
            <ul className="space-y-5">
              {[
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>, text: 'Live courier location and ETA updates' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>, text: 'Review prompts after successful dropoff' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>, text: 'Email and push alerts at each order milestone' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>, text: 'Branded delivery confirmation messages' },
              ].map((item) => (
                <li key={item.text} className="flex items-center gap-4">
                  <span className="w-10 h-10 rounded-[12px] bg-green-50 text-[#00C966] border border-green-100 flex items-center justify-center flex-shrink-0">{item.icon}</span>
                  <span className="text-slate-700 font-semibold">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:w-1/2">
            <div className="relative bg-slate-50 rounded-[30px] p-8 border border-slate-100">
              <img src="/asset/images/img002.jpg" alt="Customer tracking page" className="rounded-[20px] shadow-xl w-full h-auto object-cover aspect-[4/3]" />
              <div className="absolute top-4 right-4 bg-white rounded-[15px] p-3 shadow-lg border border-slate-100 animate-float">
                <div className="flex items-center gap-2">
                  <span className="text-[#00C966] font-black text-sm">5.0</span>
                  <div className="flex text-[#00C966]">
                    {[1,2,3,4,5].map(i => <svg key={i} className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.538 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.783.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.363-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81H7.03a1 1 0 00.95-.69l1.07-3.292z" /></svg>)}
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-1">Delivery was very fast.</p>
              </div>
              <div className="absolute bottom-4 left-4 bg-white rounded-[15px] px-4 py-2 shadow-lg border border-slate-100 animate-float" style={{ animationDelay: '1s' }}>
                <p className="text-xs font-bold text-slate-700">On the way</p>
                <p className="text-xs text-slate-400">Estimated arrival 10:37 PM</p>
              </div>
            </div>
          </div>
        </div>

        {/* For Delivery Managers */}
        <div className="lg:flex items-center gap-16 flex-row-reverse mb-24">
          <div className="lg:w-1/2 mb-10 lg:mb-0">
            <span className="text-sm font-bold text-[#00B7D1] uppercase tracking-widest mb-3 block">For delivery managers</span>
            <h3 className="text-3xl lg:text-4xl font-bold text-slate-900 mb-8 font-['Space_Grotesk'] tracking-tight">
              Control dispatch, drivers, and branch performance
            </h3>
            <ul className="space-y-5">
                {[
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41" /></svg>, text: 'Live fleet map with status filtering' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>, text: 'Automated assignment and fallback rules' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><rect x="1" y="3" width="15" height="13" rx="2" /><path d="M16 8h4l3 3v5h-7V8z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>, text: 'Offer a job to every driver, or assign it by hand' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>, text: 'Works across desktop, phone, and tablet' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 7h18M3 12h18M3 17h18" /></svg>, text: 'Centralized multi-location operations' },
              ].map((item) => (
                <li key={item.text} className="flex items-center gap-4">
                  <span className="w-10 h-10 rounded-[12px] bg-cyan-50 text-[#00B7D1] border border-cyan-100 flex items-center justify-center flex-shrink-0">{item.icon}</span>
                  <span className="text-slate-700 font-semibold">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:w-1/2">
            <div className="relative bg-slate-50 rounded-[30px] p-8 border border-slate-100">
              <img src="/assets/Images/Services/Our%20Services%20%281%29.jpg" alt="Delivery manager dashboard" className="rounded-[20px] shadow-xl w-full h-auto object-cover aspect-[4/3]" />
              <div className="absolute top-4 left-4 bg-white rounded-[15px] p-3 shadow-lg border border-slate-100 animate-float">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">Order #51460</p>
                <p className="text-xs font-bold text-slate-900 mt-1">Hilltop restaurant</p>
                <span className="inline-block mt-1 px-2 py-0.5 bg-orange-100 text-orange-600 text-[11px] font-bold rounded-full uppercase">Unassigned</span>
              </div>
            </div>
          </div>
        </div>

        {/* Google Reviews */}
        <div className="lg:flex items-center gap-16 mb-24">
          <div className="lg:w-1/2 mb-10 lg:mb-0">
            <span className="text-sm font-bold text-[#00C966] uppercase tracking-widest mb-3 block">Customer feedback</span>
            <h3 className="text-3xl lg:text-4xl font-bold text-slate-900 mb-8 font-['Space_Grotesk'] tracking-tight">
              Turn delivery quality into stronger public ratings
            </h3>
            <ul className="space-y-5">
              {[
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>, text: 'Automatic feedback requests after completion' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>, text: 'Targeted review prompts for high-satisfaction orders' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>, text: 'Increase local visibility with stronger ratings' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>, text: 'Convert positive sentiment into repeat demand' },
              ].map((item) => (
                <li key={item.text} className="flex items-center gap-4">
                  <span className="w-10 h-10 rounded-[12px] bg-green-50 text-[#00C966] border border-green-100 flex items-center justify-center flex-shrink-0">{item.icon}</span>
                  <span className="text-slate-700 font-semibold">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:w-1/2">
            <div className="relative bg-slate-50 rounded-[30px] p-8 border border-slate-100">
              <img src="/asset/images/Book%20Rides.jpg" alt="Customer feedback and reviews" className="rounded-[20px] shadow-xl w-full h-auto object-cover aspect-[4/3]" />
              <div className="absolute top-4 right-4 bg-white rounded-[15px] p-3 shadow-lg border border-slate-100 animate-float">
                <div className="flex items-center gap-1 mb-1">
                  <span className="text-[#00C966] font-black text-sm">5.0</span>
                  <div className="flex text-[#00C966]">
                    {[1,2,3,4,5].map(i => <svg key={i} className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.538 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.783.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.363-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81H7.03a1 1 0 00.95-.69l1.07-3.292z" /></svg>)}
                  </div>
                </div>
                <p data-no-sentence-case="true" data-translate="yes" className="text-xs text-slate-600">"Fast delivery. Delicious food,</p>
                <p className="text-xs text-slate-600">will definitely order again."</p>
              </div>
              <div className="absolute bottom-4 right-4 bg-white rounded-[15px] px-4 py-2 shadow-lg border border-slate-100 animate-float" style={{ animationDelay: '1.5s' }}>
                <p className="text-xs text-slate-400">Order rating</p>
                <p className="text-lg font-black text-slate-900">4.8 <span className="text-[#00C966]">&#9733;</span></p>
              </div>
            </div>
          </div>
        </div>

        {/* AI Delivery Performance */}
        <div className="lg:flex items-center gap-16 flex-row-reverse mb-24">
          <div className="lg:w-1/2 mb-10 lg:mb-0">
            <span className="text-sm font-bold text-[#00B7D1] uppercase tracking-widest mb-3 block">Routeit AI</span>
            <h3 className="text-3xl lg:text-4xl font-bold text-slate-900 mb-8 font-['Space_Grotesk'] tracking-tight">
              AI guidance for daily delivery decisions
            </h3>
            <ul className="space-y-5">
              {[
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>, text: 'Onboarding recommendations for new locations' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>, text: 'Performance dashboards and trend reports' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>, text: 'Quality signals from ratings and completion data' },
              ].map((item) => (
                <li key={item.text} className="flex items-center gap-4">
                  <span className="w-10 h-10 rounded-[12px] bg-cyan-50 text-[#00B7D1] border border-cyan-100 flex items-center justify-center flex-shrink-0">{item.icon}</span>
                  <span className="text-slate-700 font-semibold">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:w-1/2">
            <div className="relative bg-slate-50 rounded-[30px] p-8 border border-slate-100">
              <img src="/assets/Images/Partner%20Ready/Parcel%20&%20Delivery%20%282%29.jpg" alt="AI delivery insights" className="rounded-[20px] shadow-xl w-full h-auto object-cover aspect-[4/3]" />
              <div className="absolute bottom-4 left-4 bg-white rounded-[15px] p-4 shadow-lg border border-slate-100 animate-float">
                <p className="text-xs text-slate-400 mb-1">AI daily summary</p>
                <p className="text-xs text-slate-700"><span className="font-bold">158</span> orders today,</p>
                <p className="text-xs text-slate-700"><span className="font-bold text-[#00C966]">93%</span> on time, rating <span className="font-bold">4.6</span> <span className="text-[#00C966]">&#9733;</span></p>
              </div>
            </div>
          </div>
        </div>

        {/* Driver App */}
        <div className="lg:flex items-center gap-16">
          <div className="lg:w-1/2 mb-10 lg:mb-0">
            <span className="text-sm font-bold text-[#00C966] uppercase tracking-widest mb-3 block">For drivers</span>
            <h3 className="text-3xl lg:text-4xl font-bold text-slate-900 mb-8 font-['Space_Grotesk'] tracking-tight">
              Driver app built for real-world delivery runs
            </h3>
            <ul className="space-y-5">
              {[
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>, text: 'Clear order details and handoff instructions' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>, text: 'In-app messaging with dispatch and customers' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><circle cx="12" cy="13" r="3" /></svg>, text: 'Photo and signature proof capture' },
                { icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>, text: 'Route-aware navigation and stop sequencing' },
              ].map((item) => (
                <li key={item.text} className="flex items-center gap-4">
                  <span className="w-10 h-10 rounded-[12px] bg-green-50 text-[#00C966] border border-green-100 flex items-center justify-center flex-shrink-0">{item.icon}</span>
                  <span className="text-slate-700 font-semibold">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:w-1/2">
            <div className="relative bg-slate-50 rounded-[30px] p-8 border border-slate-100">
              <img src="/asset/images/img004.jpg" alt="Driver mobile app" className="rounded-[20px] shadow-xl w-full h-auto object-cover aspect-[4/3]" />
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
};

export default DeliveryFeaturesSection;

