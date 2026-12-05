
import React, { useState } from 'react';

interface CareersViewProps {
  onBack: () => void;
}

interface JobPosition {
  id: string;
  title: string;
  department: string;
  location: string;
  type: string;
}

const jobs: JobPosition[] = [
  { id: '1', title: 'Senior AI research engineer', department: 'Engineering', location: 'Remote / Tech City', type: 'Full-time' },
  { id: '2', title: 'Product designer (UI/UX)', department: 'Design', location: 'Remote', type: 'Full-time' },
  { id: '3', title: 'Global operations manager', department: 'Operations', location: 'London, UK', type: 'Full-time' },
  { id: '4', title: 'Customer experience lead', department: 'Support', location: 'Mumbai, India', type: 'Full-time' },
  { id: '5', title: 'Frontend engineer (React)', department: 'Engineering', location: 'Remote', type: 'Contract' },
  { id: '6', title: 'Growth marketing manager', department: 'Marketing', location: 'New York, USA', type: 'Full-time' },
];

const CareersView: React.FC<CareersViewProps> = ({ onBack }) => {
  const [activeDept, setActiveDept] = useState('All');
  const departments = ['All', 'Engineering', 'Operations', 'Design', 'Marketing', 'Support'];

  const filteredJobs = activeDept === 'All' 
    ? jobs 
    : jobs.filter(j => j.department === activeDept);

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-14">
        <div className="lg:flex items-center gap-16 relative">
          <div className="lg:w-3/5 z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 mb-8 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
              Careers at Routeit
            </div>
            <h1 className="text-4xl lg:text-[4.5rem] font-bold text-slate-900 leading-[0.9] mb-8 tracking-tighter font-['Space_Grotesk']">
              Join the <span className="text-brand-gradient">movement.</span> <br /> Build the future.
            </h1>
            <p className="text-lg text-slate-500 mb-8 leading-relaxed font-medium max-w-2xl">
              We're a team of engineers, designers, and logisticians working to redefine how cities move. If you're passionate about AI, high-frequency logistics, and sustainable urban growth, we want to hear from you.
            </p>
            <div className="flex flex-wrap gap-8 items-center pt-4">
               <div>
                  <p className="text-4xl font-black text-slate-900">{jobs.length}</p>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Open positions</p>
               </div>
               <div className="w-px h-12 bg-slate-200 hidden sm:block"></div>
               <div>
                  <p className="text-4xl font-black text-[#00C966]">Remote-first</p>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Distributed team</p>
               </div>
               <div className="w-px h-12 bg-slate-200 hidden sm:block"></div>
               <div>
                  <p className="text-4xl font-black text-[#00B7D1]">{new Set(jobs.map((j) => j.department)).size}</p>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Departments hiring</p>
               </div>
            </div>
          </div>
          <div className="lg:w-2/5 mt-16 lg:mt-0 relative">
             <div className="absolute -inset-10 bg-brand-gradient opacity-10 blur-[100px] rounded-full"></div>
             <div className="relative rounded-[48px] overflow-hidden border-8 border-white shadow-2xl rotate-2 hover:rotate-0 transition-transform duration-700">
                <img 
                  src="/assets/Images/Support/Support%20Team%20%281%29.jpg"
                  alt="Routeit team at work" 
                  className="aspect-[4/5] object-cover"
                />
                <div className="absolute inset-0 bg-brand-gradient opacity-10"></div>
             </div>
          </div>
        </div>
      </div>

      {/* Why Join Us / Perks */}
      <div className="bg-slate-50 py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
           <div className="text-center mb-14">
              <h2 className="text-4xl lg:text-6xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight">Why Routeit?</h2>
              <p className="mt-4 text-slate-500 text-lg font-medium">We invest in our people as much as our technology.</p>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {[
                { title: 'Global impact', desc: 'Your work directly influences how delivery teams move goods through their cities every day.', icon: '🌍', color: 'bg-blue-50 text-[#2548AB]' },
                { title: 'Ownership & equity', desc: 'Every employee is an owner. We offer competitive equity packages for all full-time roles.', icon: '📈', color: 'bg-green-50 text-[#00C966]' },
                { title: 'Learn & grow', desc: 'An annual learning budget for courses, conferences, and certifications.', icon: '🧠', color: 'bg-cyan-50 text-[#00B7D1]' }
              ].map((perk, i) => (
                <div key={i} className="bg-white p-12 rounded-[40px] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-2 transition-all duration-500 group">
                   <div className={`w-16 h-16 ${perk.color} rounded-[15px] flex items-center justify-center text-3xl mb-8 group-hover:scale-110 transition-transform`}>
                      {perk.icon}
                   </div>
                   <h3 className="text-2xl font-bold text-slate-900 mb-4 font-['Space_Grotesk']">{perk.title}</h3>
                   <p className="text-slate-500 leading-relaxed font-medium">{perk.desc}</p>
                </div>
              ))}
           </div>
        </div>
      </div>

      {/* Open Positions Section */}
      <div className="py-32 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center mb-16 gap-8">
           <div className="text-center md:text-left">
              <h2 className="text-4xl lg:text-5xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight">Open positions</h2>
              <p className="text-slate-500 font-medium mt-2">Find your place in our high-growth ecosystem.</p>
           </div>
           
           <div className="flex flex-wrap justify-center gap-3">
              {departments.map(dept => (
                <button
                  key={dept}
                  onClick={() => setActiveDept(dept)}
                  className={`px-6 py-2 rounded-xl font-bold text-sm transition-all ${activeDept === dept ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                >
                  {dept}
                </button>
              ))}
           </div>
        </div>

        <div className="space-y-4">
           {filteredJobs.length > 0 ? filteredJobs.map(job => (
             <div 
               key={job.id} 
               className="group p-8 bg-white border border-slate-100 rounded-[15px] hover:border-[#2548AB] hover:shadow-xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-6"
             >
                <div className="flex-1">
                   <div className="flex items-center gap-3 mb-2">
                      <span className="text-[11px] font-black text-[#00B7D1] uppercase tracking-widest bg-cyan-50 px-2 py-0.5 rounded-[15px]">{job.department}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{job.type}</span>
                   </div>
                   <h3 className="text-2xl font-bold text-slate-900 group-hover:text-[#2548AB] transition-colors">{job.title}</h3>
                   <div className="flex items-center gap-2 mt-2 text-slate-400 font-medium">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      </svg>
                      {job.location}
                   </div>
                </div>
                <button className="btn-ui btn-ui-md bg-slate-900 text-white px-8 rounded-[15px] font-bold hover:bg-brand-gradient transition-all active:scale-95 shadow-lg group-hover:shadow-blue-200">
                   Apply now
                </button>
             </div>
           )) : (
             <div className="text-center py-20 bg-slate-50 rounded-[40px]">
                <p className="text-xl font-bold text-slate-400">No roles found in this department currently.</p>
                <button onClick={() => setActiveDept('All')} className="mt-4 text-[#2548AB] font-bold border-b-2 border-[#2548AB]">View all positions</button>
             </div>
           )}
        </div>
      </div>

      {/* Culture Image Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-32">
         <div className="bg-slate-900 rounded-[56px] overflow-hidden p-12 lg:p-24 relative">
            <div className="absolute inset-0 bg-brand-gradient opacity-10"></div>
            <div className="lg:flex items-center gap-24 relative z-10">
               <div className="lg:w-1/2">
                  <h2 className="text-4xl lg:text-6xl font-bold text-white mb-8 font-['Space_Grotesk'] tracking-tight">Our daily rhythm</h2>
                  <p className="text-slate-400 text-xl leading-relaxed mb-12">
                    We're a distributed team of makers. We value deep work, asynchronous communication, and shipping fast. Our quarterly retreats bring us together to bond and build in person.
                  </p>
                  <div className="flex flex-col gap-6">
                     <div className="flex items-center gap-4 text-white">
                        <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center text-[#00C966]">✓</div>
                        <span className="font-bold text-lg">Asynchronous-first communication</span>
                     </div>
                     <div className="flex items-center gap-4 text-white">
                        <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center text-[#00C966]">✓</div>
                        <span className="font-bold text-lg">Weekly virtual coffee chats</span>
                     </div>
                     <div className="flex items-center gap-4 text-white">
                        <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center text-[#00C966]">✓</div>
                        <span className="font-bold text-lg">Quarterly in-person team offsites</span>
                     </div>
                  </div>
               </div>
               <div className="lg:w-1/2 mt-16 lg:mt-0 grid grid-cols-2 gap-4">
                  <img src="/asset/images/Happy%20Customer.jpg" className="rounded-[15px] h-64 w-full object-cover" alt="Routeit partner" />
                  <img src="/assets/Images/Partner%20Ready/Parcel%20&%20Delivery%20%282%29.jpg" className="rounded-[15px] h-64 w-full object-cover mt-12" alt="Routeit ecosystem" />
               </div>
            </div>
         </div>
      </div>

      {/* Talent Pool Section */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center pb-32">
         <h2 className="text-3xl font-bold text-slate-900 mb-6 font-['Space_Grotesk']">Don't see your role?</h2>
         <p className="text-slate-500 font-medium mb-12">
           We're always growing. Submit your profile to our talent pool and we'll reach out when a suitable position opens up.
         </p>
         <button className="btn-ui btn-ui-lg bg-brand-gradient text-white px-12 rounded-[15px] font-black text-lg shadow-xl hover:scale-105 active:scale-95 transition-all">
           Join the talent pool
         </button>
      </div>
    </div>
  );
};

export default CareersView;

