
import React from 'react';

const WhyChooseUs: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 relative z-10">
      <div className="lg:flex items-center gap-14">
        <div className="lg:w-1/2 mb-12 lg:mb-0">
          <h2 className="text-4xl lg:text-6xl font-bold mb-8 leading-tight tracking-tight font-['Space_Grotesk']">
            The smartest way to <br />
            move in your city.
          </h2>
          
          <div className="space-y-7">
            <div className="flex gap-6 group">
              <div className="w-16 h-16 bg-slate-100 rounded-[15px] flex items-center justify-center flex-shrink-0 border border-slate-200 text-[#2548AB] group-hover:bg-[#00C966]/10 group-hover:text-[#00C966] group-hover:border-[#00C966]/30 transition-all duration-500 shadow-sm">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 2L4 14h7v8l9-12h-7l0-8z" />
                </svg>
              </div>
              <div>
                <h3 className="text-2xl font-bold mb-2 font-['Space_Grotesk']">Save valuable time</h3>
                <p className="text-slate-500 font-medium leading-relaxed">Our routing algorithm finds the fastest path, ensuring your delivery arrives on time, every time.</p>
              </div>
            </div>

            <div className="flex gap-6 group">
              <div className="w-16 h-16 bg-slate-100 rounded-[15px] flex items-center justify-center flex-shrink-0 border border-slate-200 text-[#2548AB] group-hover:bg-[#00C966]/10 group-hover:text-[#00C966] group-hover:border-[#00C966]/30 transition-all duration-500 shadow-sm">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-2xl font-bold mb-2 font-['Space_Grotesk']">Maximum safety</h3>
                <p className="text-slate-500 font-medium leading-relaxed">All partners undergo thorough background checks and real-time trip monitoring for your peace of mind.</p>
              </div>
            </div>

            <div className="flex gap-6 group">
              <div className="w-16 h-16 bg-slate-100 rounded-[15px] flex items-center justify-center flex-shrink-0 border border-slate-200 text-[#2548AB] group-hover:bg-[#00C966]/10 group-hover:text-[#00C966] group-hover:border-[#00C966]/30 transition-all duration-500 shadow-sm">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-9V6m0 12v-1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-2xl font-bold mb-2 font-['Space_Grotesk']">Transparent pricing</h3>
                <p className="text-slate-500 font-medium leading-relaxed">No hidden fees. See the exact price before you confirm your request. Fair and predictable.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:w-1/2 relative perspective-1000">
          <div className="tilt-card preserve-3d">
            <img src="/asset/images/Book%20Rides.jpg" alt="Professional using Routeit app" className="rounded-[15px] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.3)] border-8 border-white/50" />
            <div className="absolute -top-10 -right-10 w-48 h-48 bg-[#00C966]/20 rounded-full blur-[80px] animate-pulse" />
            <div className="absolute -bottom-10 -left-10 w-48 h-48 bg-[#2548AB]/20 rounded-full blur-[80px] animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhyChooseUs;

