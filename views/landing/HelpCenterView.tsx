import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, FileText, ArrowRight } from 'lucide-react';
import SEO from '../../components/common/SEO';
import { fetchHelpDocuments, HelpDocumentSummary } from '../../services/helpCenter';

const HelpCenterView: React.FC = () => {
  const [docs, setDocs] = useState<HelpDocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchHelpDocuments()
      .then((data) => {
        if (cancelled) return;
        setDocs(data);
        setError(false);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Articles are numbered across the whole help center (the category sets the
  // hundreds, the article its place inside it), so sorting by that number lists
  // the categories in their intended order — Getting started first — and the
  // articles inside each category in reading order. Older admin-written
  // articles share the same number scheme or fall back to the title.
  const ordered = useMemo(
    () => [...docs].sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title)),
    [docs],
  );

  const categories = useMemo(() => {
    const info = new Map<string, { count: number; first: number }>();
    ordered.forEach((d) => {
      const current = info.get(d.category);
      info.set(d.category, { count: (current?.count ?? 0) + 1, first: Math.min(current?.first ?? d.sort_order, d.sort_order) });
    });
    return Array.from(info.entries())
      .map(([name, { count, first }]) => ({ name, count, first }))
      .sort((a, b) => a.first - b.first || a.name.localeCompare(b.name));
  }, [ordered]);

  const filtered = useMemo(() => {
    // Every word typed must appear somewhere in the article's title, summary
    // or category, in any order: "driver code" finds "Give your delivery code
    // to the driver".
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return ordered.filter((d) => {
      const matchesCategory = selectedCategories.size === 0 || selectedCategories.has(d.category);
      const haystack = `${d.title} ${d.summary || ''} ${d.category}`.toLowerCase();
      const matchesQuery = words.every((word) => haystack.includes(word));
      return matchesCategory && matchesQuery;
    });
  }, [ordered, query, selectedCategories]);

  const toggleCategory = (name: string) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  };

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title="Help center | Routeit support"
        description="Step-by-step help for store owners, drivers and customers: orders, dispatch, drivers, inventory, printing, payments, the driver and customer apps, and order tracking."
        keywords="delivery help, Routeit support, dispatch help, driver app help, order tracking help, delivery software guide"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero */}
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[15px] border border-cyan-100 bg-cyan-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#00B7D1]">
            Help center
          </span>
          <h1 className="mt-4 text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
            Practical guides for <span className="text-brand-gradient">every delivery team</span>
          </h1>
          <p className="mt-3 text-base text-slate-500 max-w-3xl mx-auto font-medium leading-relaxed">
            Step-by-step help for store owners, drivers and customers, from your first order to tracking a delivery.
          </p>
          <div className="mt-6">
            <Link
              to="/help-center/support"
              className="btn-ui btn-ui-md px-8 bg-brand-gradient text-white rounded-[15px] font-bold shadow-lg"
            >
              Contact support
            </Link>
          </div>
        </div>

        {/* Search */}
        <div className="max-w-2xl mx-auto mb-10">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search articles..."
              aria-label="Search help articles"
              className="w-full rounded-[15px] border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-sm font-medium text-slate-800 shadow-sm placeholder:text-slate-400 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20"
            />
          </div>
        </div>

        {/* Sidebar + grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8">
          {/* Filter sidebar */}
          <aside className="lg:sticky lg:top-24 h-max">
            <div className="rounded-[24px] border border-slate-100 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-500">Filter by category</h2>
                {selectedCategories.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategories(new Set())}
                    className="text-[12px] font-bold text-[#2548AB] hover:text-[#00B7D1]"
                  >
                    Clear
                  </button>
                )}
              </div>
              {categories.length === 0 ? (
                <p className="text-sm text-slate-400 font-medium">No categories yet.</p>
              ) : (
                <ul className="space-y-1">
                  {categories.map((cat) => (
                    <li key={cat.name}>
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
                        <input
                          type="checkbox"
                          checked={selectedCategories.has(cat.name)}
                          onChange={() => toggleCategory(cat.name)}
                          className="h-4 w-4 rounded border-slate-300 text-[#2548AB] accent-[#2548AB]"
                        />
                        <span className="flex-1 text-sm font-medium text-slate-700">{cat.name}</span>
                        <span className="text-[11px] font-bold text-slate-400">{cat.count}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>

          {/* Cards */}
          <div>
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-44 rounded-[24px] border border-slate-100 bg-slate-50 animate-pulse" />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-[24px] border border-slate-100 bg-slate-50 p-10 text-center">
                <p className="text-lg font-bold text-slate-900 font-['Space_Grotesk']">We couldn't load the help center</p>
                <p className="mt-2 text-sm font-medium text-slate-500">
                  Please try again in a moment, or reach our team using the options below.
                </p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-[24px] border border-slate-100 bg-slate-50 p-10 text-center">
                <p className="text-lg font-bold text-slate-900 font-['Space_Grotesk']">No articles found</p>
                <p className="mt-2 text-sm font-medium text-slate-500">
                  Try a different search term or clear the category filters.
                </p>
              </div>
            ) : (
              <>
                <p className="mb-4 text-sm font-medium text-slate-400">
                  {filtered.length} {filtered.length === 1 ? 'article' : 'articles'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filtered.map((doc) => (
                    <Link
                      key={doc.slug}
                      to={`/help-center/${doc.slug}`}
                      className="group flex flex-col rounded-[24px] border border-slate-100 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-[#00B7D1]/40 hover:shadow-[0_28px_50px_-30px_rgba(0,183,209,0.45)]"
                    >
                      <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-[15px] border border-slate-100 bg-slate-50 text-[#2548AB]">
                        <FileText className="h-5 w-5" />
                      </div>
                      <span className="mb-2 text-[11px] font-black uppercase tracking-[0.12em] text-[#00B7D1]">
                        {doc.category}
                      </span>
                      <h3 data-no-sentence-case="true" data-translate="yes" className="text-lg font-bold text-slate-900 font-['Space_Grotesk'] leading-snug">
                        {doc.title}
                      </h3>
                      {doc.summary && (
                        <p data-no-sentence-case="true" data-translate="yes" className="mt-2 line-clamp-3 text-sm font-medium leading-relaxed text-slate-500">
                          {doc.summary}
                        </p>
                      )}
                      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#2548AB] group-hover:text-[#00B7D1]">
                        Read article
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Direct assistance CTA */}
        <div className="mt-12 rounded-[24px] border border-slate-100 bg-slate-50 p-8 lg:p-10">
          <h2 className="text-2xl lg:text-3xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight mb-3">
            Need direct assistance?
          </h2>
          <p className="text-slate-500 font-medium mb-6">
            Talk to our support team if you need account help or onboarding guidance.
          </p>
          <div className="flex flex-col sm:flex-row gap-4">
            <a href="tel:+15550000000" className="btn-ui btn-ui-md px-8 bg-white border border-slate-200 text-slate-800 rounded-[15px] font-bold">
              Call support
            </a>
            <Link to="/help-center/support" className="btn-ui btn-ui-md px-8 bg-brand-gradient text-white rounded-[15px] font-bold shadow-lg">
              Contact support
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HelpCenterView;
