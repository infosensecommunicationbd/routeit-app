
import React from 'react';
import { Link } from 'react-router-dom';
import { Container, Section, Heading, Badge, Card } from '../common/SharedUI';
import { BlogItem } from '../../types';

// Fix: Defining and exporting blogDatabase to be shared across the blog views and removed self-import
export const blogDatabase: BlogItem[] = [
  {
    id: '1',
    title: 'The future of urban logistics: AI and beyond',
    excerpt: 'How dispatch, routing, and live tracking are changing the way deliveries move through a city.',
    content: '<p>The logistics landscape is shifting towards a more integrated, data-driven approach. At Routeit, we build dispatch, routing, and live tracking into one platform, so operators can plan shorter routes and keep customers informed at every step.</p>',
    image: '/asset/images/img011.jpg',
    date: 'Jan 15, 2026',
    author: 'Routeit team',
    readTime: '6 min read',
    category: 'Technology'
  },
  {
    id: '2',
    title: 'Safety first: how our real-time monitoring works',
    excerpt: 'How live tracking and proof of delivery keep every order accounted for.',
    content: '<p>Reliable delivery starts with knowing where every order is. Routeit tracks each order from assignment to proof of delivery, so dispatchers can spot a delay early and step in, and customers and drivers always share the same picture.</p>',
    image: '/asset/images/img009.jpg',
    date: 'Jan 12, 2026',
    author: 'Routeit team',
    readTime: '4 min read',
    category: 'Safety'
  },
  {
    id: '3',
    title: 'Maximizing your earnings as a Routeit partner',
    excerpt: 'Strategic tips for driver partners to optimize routes and increase daily revenue.',
    content: '<p>Efficiency is the key to higher earnings. Driver partners who follow the optimized stop order, keep their status up to date, and complete proof of delivery on the spot spend less time between orders and more time on paid deliveries.</p>',
    image: '/assets/Images/Blogs/Blogs%20%282%29.jpg',
    date: 'Jan 08, 2026',
    author: 'Routeit team',
    readTime: '5 min read',
    category: 'Earnings'
  }
];

const BlogSection: React.FC = () => {
  return (
    <Section id="blog" className="bg-slate-50">
      <Container>
        <div className="flex justify-between items-end mb-16">
          <div>
            <Badge className="mb-4" color="cyan">Resources</Badge>
            <Heading level={2}>Latest from <span className="text-brand-gradient">Routeit blog</span></Heading>
          </div>
          <Link to="/learn/blog" className="text-[#2548AB] font-bold border-b-2 border-[#2548AB] pb-1 hover:text-[#00B7D1] hover:border-[#00B7D1] transition-all">View all posts</Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {blogDatabase.slice(0, 3).map((blog) => (
            <Link key={blog.id} to={`/learn/blog/${blog.id}`} className="block h-full">
              <Card className="p-0 overflow-hidden h-full group hover:-translate-y-1">
                <div className="h-52 overflow-hidden relative rounded-[15px]">
                  <img src={blog.image} alt={blog.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" />
                  <div className="absolute top-6 left-6"><span className="px-4 py-1.5 bg-white/90 rounded-full text-[11px] font-black uppercase tracking-widest shadow-lg">{blog.category}</span></div>
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{blog.date}</span>
                    <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                    <span className="text-[11px] font-black text-[#00B7D1] uppercase tracking-widest">{blog.readTime}</span>
                  </div>
                  <h3 className="mb-3 text-3xl font-bold tracking-tight leading-tight text-slate-900 group-hover:text-[#2548AB] transition-colors font-['Space_Grotesk'] line-clamp-2">{blog.title}</h3>
                  <p className="text-slate-500 text-sm font-medium leading-relaxed mb-6 flex-1 line-clamp-2">{blog.excerpt}</p>
                  <span className="text-slate-900 font-bold flex items-center gap-2 group-hover:gap-4 transition-all">Read article <svg className="w-5 h-5 text-[#00B7D1]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg></span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </Container>
    </Section>
  );
};

export default BlogSection;

