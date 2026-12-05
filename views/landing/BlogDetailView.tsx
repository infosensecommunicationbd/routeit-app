
import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { blogDatabase } from '../../components/landing/BlogSection';
import Markdown from '../../components/common/Markdown';
import SEO from '../../components/common/SEO';
import { fetchPublicPost, type BlogPostFull } from '../../services/marketingContent';
import { Card } from '../../components/common/SharedUI';

interface BlogDetailViewProps {
  blogId?: string;
  onNavigateBlog?: (id: string) => void;
}

const BlogDetailView: React.FC<BlogDetailViewProps> = ({ blogId }) => {
  const { id } = useParams<{ id: string }>();
  const resolvedId = blogId || id || '';

  // A published post wins; the built-in article is the fallback. The route
  // param is a slug for published posts and a numeric id for the built-in
  // ones, so both lookups run and whichever finds something is used.
  const [publishedPost, setPublishedPost] = React.useState<BlogPostFull | null>(null);
  const [lookedUp, setLookedUp] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    // A built-in article has no published counterpart: the API would answer 404
    // for its numeric id, so don't ask.
    if (!resolvedId || blogDatabase.some((b) => b.id === resolvedId)) {
      setPublishedPost(null);
      setLookedUp(true);
      return;
    }

    fetchPublicPost(resolvedId)
      .then((data) => {
        if (!cancelled) setPublishedPost(data.post ?? null);
      })
      .finally(() => {
        if (!cancelled) setLookedUp(true);
      });

    return () => {
      cancelled = true;
    };
  }, [resolvedId]);

  const blog = blogDatabase.find(b => b.id === resolvedId);
  const relatedPosts = blogDatabase.filter(b => b.id !== resolvedId).slice(0, 2);

  if (publishedPost) {
    return (
      <div className="pt-24 pb-16 min-h-screen bg-white">
        <SEO
          title={`${publishedPost.title} | Routeit blog`}
          description={publishedPost.excerpt ?? 'An article from the Routeit blog on delivery operations and logistics.'}
          keywords="delivery blog, logistics articles, dispatch insights"
        />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          {publishedPost.cover_image && (
            <img
              src={publishedPost.cover_image}
              alt={publishedPost.title}
              className="w-full h-72 object-cover rounded-[15px] mb-8"
            />
          )}
          {publishedPost.category && (
            <span className="inline-block px-3 py-1 mb-4 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px]">
              {publishedPost.category}
            </span>
          )}
          <h1 data-no-sentence-case="true" className="text-3xl lg:text-5xl font-bold text-slate-900 tracking-tighter font-['Space_Grotesk'] leading-tight mb-4">
            {publishedPost.title}
          </h1>
          <p className="text-sm text-slate-500 mb-8">
            {publishedPost.author_name}
            {publishedPost.published_at &&
              ` · ${new Date(publishedPost.published_at).toLocaleDateString()}`}
          </p>
          <div data-no-sentence-case="true">
            <Markdown content={publishedPost.body} />
          </div>
        </div>
      </div>
    );
  }

  // Wait for the lookup before declaring a miss — otherwise a published post
  // flashes "Article not found" before its fetch resolves.
  if (!blog && !lookedUp) {
    return <div className="pt-40 min-h-screen" />;
  }

  if (!blog) return (
    <div className="pt-40 text-center min-h-screen">
      <SEO title="Article not found | Routeit blog" description="The blog article you are looking for could not be found." />
      <h1 className="text-3xl font-bold">Article not found</h1>
    </div>
  );

  return (
    <div className="pt-24 pb-24 min-h-screen bg-white">
      <SEO
        title={`${blog.title} | Routeit blog`}
        description={blog.excerpt}
        keywords="delivery blog, logistics articles, dispatch insights"
      />
      {/* Article Hero */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mb-16">
        <div className="space-y-8">
          <div className="inline-flex items-center gap-3">
             <span className="px-4 py-1.5 bg-blue-50 text-[#2548AB] rounded-full text-[11px] font-black uppercase tracking-widest border border-blue-100">
               {blog.category}
             </span>
             <span className="text-slate-300">•</span>
             <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
               {blog.readTime}
             </span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 tracking-tight leading-[1.05] font-['Space_Grotesk']">
            {blog.title}
          </h1>
          <div className="flex items-center gap-6 pt-4">
             <div className="w-14 h-14 bg-brand-gradient rounded-full p-0.5 shadow-lg">
                <div className="w-full h-full bg-white rounded-full flex items-center justify-center font-bold text-slate-800 text-lg">
                   {blog.author.split(' ').map(n => n[0]).join('')}
                </div>
             </div>
             <div>
                <p className="text-slate-900 font-bold">{blog.author}</p>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">{blog.date}</p>
             </div>
          </div>
        </div>
      </div>

      {/* Featured Image */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-16">
        <div className="h-[400px] lg:h-[650px] rounded-[15px] overflow-hidden shadow-2xl relative">
          <img src={blog.image} alt={blog.title} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-black/20 to-transparent"></div>
        </div>
      </div>

      {/* Content Area */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div 
          className="prose prose-lg lg:prose-xl prose-slate max-w-none text-slate-600 font-medium leading-[1.8]"
          dangerouslySetInnerHTML={{ __html: blog.content }}
        />
        
        {/* Author Bio Section */}
        <div className="mt-20 p-10 bg-slate-50 rounded-[40px] border border-slate-100 flex flex-col sm:flex-row gap-10 items-center">
           <div className="w-24 h-24 bg-white rounded-[15px] flex items-center justify-center text-4xl shadow-sm border border-slate-100">
             👤
           </div>
           <div className="text-center sm:text-left">
              <h4 className="text-xl font-bold text-slate-900 mb-2 font-['Space_Grotesk']">About the author</h4>
              <p className="text-slate-500 leading-relaxed">
                Written by the Routeit team, who build and support the platform every day.
              </p>
           </div>
        </div>
        {/* The share buttons are removed: they had no handlers. They return with real share links. */}
      </div>

      {/* Related Posts */}
      <div className="mt-32 bg-slate-50 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
           <h2 className="text-3xl font-bold text-slate-900 mb-12 font-['Space_Grotesk']">Related insights</h2>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {relatedPosts.map(post => (
                <Link key={post.id} to={`/learn/blog/${post.id}`} className="block h-full">
                  <Card className="p-0 overflow-hidden h-full group hover:-translate-y-1">
                    <div className="h-52 overflow-hidden relative rounded-[15px]">
                      <img src={post.image} alt={post.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" />
                      <div className="absolute top-6 left-6"><span className="px-4 py-1.5 bg-white/90 rounded-full text-[11px] font-black uppercase tracking-widest shadow-lg">{post.category}</span></div>
                    </div>
                    <div className="p-6 flex flex-col flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{post.date}</span>
                        <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                        <span className="text-[11px] font-black text-[#00B7D1] uppercase tracking-widest">{post.readTime}</span>
                      </div>
                      <h3 className="mb-3 text-3xl font-bold tracking-tight leading-tight text-slate-900 group-hover:text-[#2548AB] transition-colors font-['Space_Grotesk'] line-clamp-2">{post.title}</h3>
                      <p className="text-slate-500 text-sm font-medium leading-relaxed mb-6 flex-1 line-clamp-2">{post.excerpt}</p>
                      <span className="text-slate-900 font-bold flex items-center gap-2 group-hover:gap-4 transition-all">Read article <svg className="w-5 h-5 text-[#00B7D1]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg></span>
                    </div>
                  </Card>
                </Link>
              ))}
           </div>
        </div>
      </div>

      {/* The newsletter subscribe form is removed: it returns when a subscription endpoint exists. */}
    </div>
  );
};

export default BlogDetailView;
