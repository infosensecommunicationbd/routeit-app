import React from 'react';

interface OurTeamViewProps {
  onBack: () => void;
}

interface TeamMember {
  name: string;
  role: string;
  category: string;
  bio: string;
  image: string;
  linkedin?: string;
}

const teamMembers: TeamMember[] = [
  // Executive
  {
    name: 'Marcus Thorne',
    role: 'CEO & Founder',
    category: 'Leadership',
    bio: 'A logistics veteran with over 20 years of experience in global supply chain optimization.',
    image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=600&auto=format&fit=crop',
  },
  {
    name: 'Anya Chen',
    role: 'Chief Technology Officer',
    category: 'Leadership',
    bio: 'Former lead researcher at DeepMind, specializing in neural network-based routing algorithms.',
    image: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?q=80&w=600&auto=format&fit=crop',
  },
  {
    name: 'Elena Vance',
    role: 'Chief Operations Officer',
    category: 'Leadership',
    bio: 'Expert in high-frequency urban mobility and large-scale partner fleet management.',
    image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=600&auto=format&fit=crop',
  },
  // Engineering & AI
  {
    name: 'Dr. David Park',
    role: 'Head of AI Research',
    category: 'Engineering & AI',
    bio: 'Leading the development of the Guardian system and real-time traffic predictive models.',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=600&auto=format&fit=crop',
  },
  {
    name: 'Sarah Jenkins',
    role: 'Principal Cloud Architect',
    category: 'Engineering & AI',
    bio: 'Ensuring 99.9% uptime for our global distributed edge computing infrastructure.',
    image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=600&auto=format&fit=crop',
  },
  // Experience & Design
  {
    name: 'Liam Salinger',
    role: 'Head of Experience Design',
    category: 'Product & Design',
    bio: 'Crafting the seamless, high-performance interfaces that define the Routeit user journey.',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=600&auto=format&fit=crop',
  },
  {
    name: 'Sofia Rossi',
    role: 'Director of Partner Success',
    category: 'Product & Design',
    bio: 'Dedicated to empowering our 10,000+ partners with the tools they need to maximize earnings.',
    image: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?q=80&w=600&auto=format&fit=crop',
  },
  // Operations
  {
    name: 'James Rodriguez',
    role: 'Global Expansion Lead',
    category: 'Operations',
    bio: 'Spearheading our entry into new market regions across Europe and Southeast Asia.',
    image: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?q=80&w=600&auto=format&fit=crop',
  }
];

const OurTeamView: React.FC<OurTeamViewProps> = ({ onBack }) => {
  const categories = Array.from(new Set(teamMembers.map(m => m.category)));

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      {/* Header Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-14">
        <div className="text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 mb-8 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
            The human element
          </div>
          <h1 className="text-4xl lg:text-6xl font-bold text-slate-900 leading-[0.95] mb-5 tracking-tighter font-['Space_Grotesk']">
            Meet the <span className="text-brand-gradient">engineers</span> of <br /> modern logistics.
          </h1>
          <p className="text-xl text-slate-500 max-w-3xl leading-relaxed font-medium">
            Behind every optimized route and successful delivery is a global team of specialists dedicated to redefining how the world moves. From AI scientists to urban mobility experts, we are Routeit.
          </p>
        </div>
      </div>

      {/* Team Sections */}
      {categories.map((cat, catIdx) => (
        <div key={cat} className={`py-24 ${catIdx % 2 !== 0 ? 'bg-slate-50' : 'bg-white'}`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-6 mb-16">
              <h2 className="text-3xl lg:text-4xl font-bold text-slate-900 font-['Space_Grotesk']">{cat}</h2>
              <div className="h-px flex-1 bg-slate-200"></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
              {teamMembers
                .filter(member => member.category === cat)
                .map((member, i) => (
                  <div key={i} className="group">
                    <div className="relative mb-8 rounded-[15px] overflow-hidden aspect-[4/5] bg-slate-100 shadow-sm transition-all duration-700 hover:shadow-2xl hover:-translate-y-2">
                      <img 
                        src={member.image} 
                        alt={member.name} 
                        className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700 scale-105 group-hover:scale-110" 
                      />
                      <div className="absolute inset-0 bg-linear-to-t from-slate-900/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                      
                      <div className="absolute bottom-6 left-6 right-6 translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                        <button className="btn-ui btn-ui-sm w-full bg-white/10 backdrop-blur-md border border-white/20 text-white rounded-[15px] font-bold text-xs uppercase tracking-widest hover:bg-white hover:text-slate-900 transition-colors">
                          View profile
                        </button>
                      </div>
                    </div>
                    
                    <h4 className="text-2xl font-bold text-slate-900 mb-1 font-['Space_Grotesk'] group-hover:text-[#2548AB] transition-colors">{member.name}</h4>
                    <p className="text-[#00B7D1] font-black uppercase tracking-widest text-[11px] mb-4">{member.role}</p>
                    <p className="text-slate-500 text-sm font-medium leading-relaxed">
                      {member.bio}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      ))}

      {/* Culture Section */}
      <div className="py-32 bg-slate-900 text-white overflow-hidden relative">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-brand-gradient opacity-10 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="lg:flex items-center gap-24">
            <div className="lg:w-1/2">
              <span className="text-[#00C966] font-black uppercase tracking-[0.3em] text-xs">Our culture</span>
              <h2 className="text-4xl lg:text-6xl font-bold mt-6 mb-10 tracking-tighter font-['Space_Grotesk'] leading-[1.05]">
                Built on <span className="text-brand-gradient">curiosity</span> <br /> and high performance.
              </h2>
              <div className="space-y-8 text-lg text-slate-400 font-medium leading-relaxed">
                <p>
                  At Routeit, we believe the best logistics solutions are born from a culture of radical transparency and relentless experimentation. We are a remote-first, globally distributed team that values output over hours.
                </p>
                <div className="grid grid-cols-2 gap-8 pt-6">
                  <div>
                    <p className="text-white text-3xl font-bold mb-2 font-['Space_Grotesk']">100%</p>
                    <p className="text-xs font-black uppercase tracking-widest text-slate-500">Remote freedom</p>
                  </div>
                  <div>
                    <p className="text-white text-3xl font-bold mb-2 font-['Space_Grotesk']">12+</p>
                    <p className="text-xs font-black uppercase tracking-widest text-slate-500">Countries represented</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="lg:w-1/2 mt-20 lg:mt-0 grid grid-cols-2 gap-6 perspective-1000">
              <div className="space-y-6 pt-12">
                 <img src="/asset/images/Support%20team.jpg" className="rounded-[32px] w-full h-64 object-cover shadow-2xl border border-white/5" alt="Support team" />
                 <img src="/asset/images/Do%20delivery.jpg" className="rounded-[32px] w-full h-80 object-cover shadow-2xl border border-white/5" alt="Routeit partners" />
              </div>
              <div className="space-y-6">
                 <img src="/asset/images/Happy%20cusomers.jpg" className="rounded-[32px] w-full h-80 object-cover shadow-2xl border border-white/5" alt="Partner ecosystem" />
                 <img src="/assets/Images/Car%20Service/Service%20Booking%20%283%29.jpg" className="rounded-[32px] w-full h-64 object-cover shadow-2xl border border-white/5" alt="Car service" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Careers CTA */}
      <div className="py-32 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-50 rounded-[64px] p-12 lg:p-24 text-center border border-slate-100 relative overflow-hidden">
          <div className="absolute bottom-0 left-0 w-full h-2 bg-brand-gradient"></div>
          <h2 className="text-4xl lg:text-6xl font-bold text-slate-900 mb-8 font-['Space_Grotesk'] tracking-tighter">
            Think you have <span className="text-brand-gradient">what it takes?</span>
          </h2>
          <p className="text-xl text-slate-500 max-w-2xl mx-auto mb-12 font-medium">
            We are always looking for talented individuals who are passionate about AI, engineering, and the future of cities.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-6">
            <button className="btn-ui btn-ui-lg bg-brand-gradient text-white px-12 rounded-[15px] font-black text-lg shadow-2xl hover:scale-105 active:scale-95 transition-all">
              View open roles
            </button>
            <button className="btn-ui btn-ui-lg bg-white border border-slate-200 text-slate-900 px-12 rounded-[15px] font-black text-lg hover:bg-slate-50 transition-all">
              Life at Routeit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OurTeamView;
