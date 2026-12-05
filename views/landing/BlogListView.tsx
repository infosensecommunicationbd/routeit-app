
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { blogDatabase } from '../../components/landing/BlogSection';
import { usePublishedPosts } from '../../components/landing/useMarketingContent';
import SEO from '../../components/common/SEO';
import { Card } from '../../components/common/SharedUI';

interface BlogListViewProps {
  /** Kept for the route's existing prop; cards are real links now. */
  onNavigateBlog?: (id: string) => void;
}

/** Built-in category chips, used when no published posts supply their own. */
const fallbackCategories = ['All', 'Technology', 'Safety', 'Earnings', 'Lifestyle'];

const BlogListView: React.FC<BlogListViewProps> = () => {
  const [activeCategory, setActiveCategory] = useState('All');

  // Published posts replace the built-in articles wholesale. Null means
  // nothing has been published yet, so the checked-in list still renders —
  // which is the state this ships in.
  const { posts: publishedPosts, categories: publishedCategories } = usePublishedPosts();

  const sourcePosts = publishedPosts
    ? publishedPosts.map((post) => ({
        id: post.slug,
        title: post.title,
        excerpt: post.excerpt ?? '',
        content: '',
        image: post.cover_image ?? '/asset/images/img011.jpg',
        category: post.category ?? 'General',
        author: post.author_name ?? 'Routeit',
        date: post.published_at ? new Date(post.published_at).toLocaleDateString() : '',
        readTime: '',
      }))
    : blogDatabase;

  const categories = publishedPosts && publishedCategories.length > 0
    ? ['All', ...publishedCategories]
    : fallbackCategories.filter(
        (cat) => cat === 'All' || sourcePosts.some((post) => post.category === cat),
      );
  const featuredBlog = sourcePosts[0];
  const listBlogs = activeCategory === 'All' 
    ? sourcePosts.slice(1) 
    : sourcePosts.filter(b => b.category === activeCategory);

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title="Blog | Routeit delivery management"
        description="Articles and deep dives on delivery operations, dispatch, safety engineering, and the future of urban logistics from the Routeit team."
        keywords="delivery blog, logistics articles, dispatch insights, last mile delivery"
      />
      {/* Search & Categories Hero */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12 text-center">
        <h1 className="text-4xl lg:text-5xl font-bold text-slate-900 mb-8 tracking-tighter font-['Space_Grotesk'] leading-tight">
          Routeit <span className="text-brand-gradient">insights.</span>
        </h1>
        <p className="text-xl text-slate-500 max-w-2xl mx-auto font-medium mb-12 leading-relaxed">
          Deep dives into the future of urban logistics, safety engineering, and the gig economy evolution.
        </p>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap justify-center gap-3 max-w-4xl mx-auto">
           {categories.map(cat => (
             <button
               key={cat}
               onClick={() => setActiveCategory(cat)}
               className={`px-8 py-3 rounded-[15px] font-bold text-sm transition-all ${activeCategory === cat ? 'bg-slate-900 text-white shadow-xl scale-105' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
             >
               {cat}
             </button>
           ))}
        </div>
      </div>

      {/* Featured Spotlight - Only on 'All' view */}
      {activeCategory === 'All' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10">
           <Link
             to={`/learn/blog/${featuredBlog.id}`}
             className="relative group block bg-slate-900 rounded-[15px] overflow-hidden lg:flex items-center shadow-[0_50px_100px_-20px_rgba(0,0,0,0.3)] border border-white/5"
           >
              <div className="lg:w-1/2 h-[400px] lg:h-[600px] overflow-hidden">
                 <img src={featuredBlog.image} alt={featuredBlog.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000" />
              </div>
              <div className="lg:w-1/2 p-12 lg:p-20 relative z-10">
                 <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
                    <svg className="w-64 h-64 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2L13.84 8.16L20 10L13.84 11.84L12 18L10.16 11.84L4 10L10.16 8.16L12 2Z" />
                    </svg>
                 </div>
                 <span className="inline-block px-4 py-1.5 bg-brand-gradient rounded-full text-[11px] font-black text-white uppercase tracking-widest mb-8">Featured story</span>
                 <h2 data-no-sentence-case="true" className="text-4xl lg:text-6xl font-bold text-white mb-8 tracking-tight font-['Space_Grotesk'] leading-[1.1]">
                   {featuredBlog.title}
                 </h2>
                 <p data-no-sentence-case="true" className="text-slate-400 text-xl leading-relaxed mb-12 font-medium">
                   {featuredBlog.excerpt}
                 </p>
                 <div className="flex items-center gap-6">
                    <div className="flex -space-x-3">
                       <div className="w-12 h-12 rounded-full border-4 border-slate-900 bg-slate-800 flex items-center justify-center font-bold text-white text-xs">SC</div>
                    </div>
                    <div>
                       <p className="text-white font-bold">{featuredBlog.author}</p>
                       <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">{featuredBlog.date} • {featuredBlog.readTime}</p>
                    </div>
                 </div>
              </div>
           </Link>
        </div>
      )}

      {/* Article Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
           {listBlogs.map(blog => (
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
                   <h3 data-no-sentence-case="true" className="mb-3 text-3xl font-bold tracking-tight leading-tight text-slate-900 group-hover:text-[#2548AB] transition-colors font-['Space_Grotesk'] line-clamp-2">{blog.title}</h3>
                   <p data-no-sentence-case="true" className="text-slate-500 text-sm font-medium leading-relaxed mb-6 flex-1 line-clamp-2">{blog.excerpt}</p>
                   <span className="text-slate-900 font-bold flex items-center gap-2 group-hover:gap-4 transition-all">Read article <svg className="w-5 h-5 text-[#00B7D1]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg></span>
                 </div>
               </Card>
             </Link>
           ))}
        </div>

        {listBlogs.length === 0 && (
          <div className="py-32 text-center">
             <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-8">
                <svg className="w-10 h-10 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
             </div>
             <h3 className="text-2xl font-bold text-slate-900 mb-2">No results found</h3>
             <p className="text-slate-500 font-medium">Try selecting another category to explore our insights.</p>
          </div>
        )}
      </div>

      {/* The newsletter subscribe form is removed: it returns when a subscription endpoint exists. */}
    </div>
  );
};

export default BlogListView;
