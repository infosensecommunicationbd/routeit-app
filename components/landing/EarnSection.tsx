import React from 'react';
import { Link } from 'react-router-dom';
import { Container, Section, Heading, Badge, Card, Button } from '../common/SharedUI';

const earnCategories = [
  { type: 'Motorbike', icon: <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5.5 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M15 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M15 6a1 1 0 1 0 2 0 1 1 0 1 0-2 0M12 17.5V14l-3-3 4-3 2 3h2" /></svg> },
  { type: 'Car', icon: <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></svg> },
  { type: 'Cycle', icon: <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="5.5" cy="17.5" r="3.5" /><circle cx="18.5" cy="17.5" r="3.5" /><path d="M15 6a1 1 0 1 0 2 0 1 1 0 1 0-2 0M12 17.5V14l-3-3 4-3 2 3h2" /></svg> }
];

const EarnSection: React.FC = () => {
  return (
    <Section id="earn" className="bg-slate-50">
      <Container>
        <div className="lg:flex items-center gap-20">
          <div className="lg:w-1/2 mb-12 lg:mb-0">
            <div className="relative group">
              <img src="/asset/images/Delivery%20by%20Bike%20%2CCar%2CCycle.jpg" alt="Earn with Routeit partners" className="rounded-[15px] shadow-2xl border-8 border-white w-full h-auto object-cover aspect-[4/3]" />
              <div className="absolute -bottom-10 -right-10 bg-white p-8 rounded-[15px] shadow-xl border border-slate-50 hidden md:block animate-float">
                <p className="text-[#00C966] text-4xl font-black tracking-tighter">$450+</p>
                <p className="text-slate-400 font-bold text-[11px] uppercase tracking-[0.2em] mt-2">Avg. weekly earn</p>
              </div>
            </div>
          </div>
          <div className="lg:w-1/2">
            <Badge className="mb-8" color="green">Join the fleet</Badge>
            <Heading level={2} className="mb-8">Earn with <span className="text-brand-gradient">Routeit.</span></Heading>
            <p className="text-xl text-slate-500 mb-12 font-medium">Join thousands of partners making great income. Whether you have a bike, car, or cycle, start today.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-12">
              {earnCategories.map((item) => (
                <Card key={item.type} className="group p-6 text-center">
                  <div className="mb-4 inline-flex p-4 bg-slate-50 text-[#2548AB] rounded-[15px] group-hover:bg-cyan-50 group-hover:text-[#00B7D1] group-hover:border group-hover:border-cyan-100 transition-all">{item.icon}</div>
                  <p className="font-bold text-slate-900 group-hover:text-[#2548AB] transition-colors">{item.type}</p>
                </Card>
              ))}
            </div>
            <Link to="/earn"><Button className="w-full sm:w-auto">Sign up to earn</Button></Link>
          </div>
        </div>
      </Container>
    </Section>
  );
};

export default EarnSection;

