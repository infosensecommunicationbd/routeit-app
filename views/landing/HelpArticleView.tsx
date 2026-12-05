import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Tag, Clock } from 'lucide-react';
import SEO from '../../components/common/SEO';
import Markdown from '../../components/common/Markdown';
import {
  fetchHelpDocument,
  fetchHelpDocuments,
  PublicHelpDocument,
  HelpDocumentSummary,
} from '../../services/helpCenter';

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

const HelpArticleView: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const [doc, setDoc] = useState<PublicHelpDocument | null>(null);
  const [all, setAll] = useState<HelpDocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setDoc(null);
    window.scrollTo({ top: 0 });

    Promise.all([
      fetchHelpDocument(slug).catch(() => null),
      fetchHelpDocuments().catch(() => [] as HelpDocumentSummary[]),
    ]).then(([document, list]) => {
      if (cancelled) return;
      setAll(list);
      if (!document) {
        setNotFound(true);
      } else {
        setDoc(document);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const related = useMemo(() => {
    if (!doc) return [];
    return all
      .filter((d) => d.category === doc.category && d.slug !== doc.slug)
      .slice(0, 4);
  }, [all, doc]);

  if (loading) {
    return (
      <div className="pt-24 pb-16 min-h-screen bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-6 w-32 rounded bg-slate-100 animate-pulse" />
          <div className="mt-6 h-10 w-2/3 rounded bg-slate-100 animate-pulse" />
          <div className="mt-8 space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-4 w-full rounded bg-slate-50 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !doc) {
    return (
      <div className="pt-24 pb-16 min-h-screen bg-white">
        <SEO title="Article not found | Routeit help center" description="The help center article you are looking for could not be found." />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="rounded-[24px] border border-slate-100 bg-slate-50 p-12">
            <h1 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk']">Article not found</h1>
            <p className="mt-3 text-sm font-medium text-slate-500">
              This article may have been moved or unpublished.
            </p>
            <Link
              to="/help-center"
              className="mt-6 inline-flex items-center gap-2 btn-ui btn-ui-md px-6 bg-brand-gradient text-white rounded-[15px] font-bold shadow-lg"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to help center
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const updated = formatDate(doc.updated_at);

  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title={`${doc.title} | Routeit help center`}
        description={doc.summary || `${doc.title} — Routeit help center.`}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link
          to="/help-center"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#2548AB] hover:text-[#00B7D1]"
        >
          <ArrowLeft className="h-4 w-4" />
          Help center
        </Link>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-10">
          {/* Article */}
          <article className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-[15px] border border-cyan-100 bg-cyan-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.12em] text-[#00B7D1]">
              {doc.category}
            </span>
            <h1 data-no-sentence-case="true" data-translate="yes" className="mt-4 text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
              {doc.title}
            </h1>
            {updated && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Last updated {updated}
              </p>
            )}
            <div className="mt-8" data-no-sentence-case="true" data-translate="yes">
              <Markdown content={doc.body} />
            </div>
          </article>

          {/* Sidebar */}
          <aside className="lg:sticky lg:top-24 h-max space-y-6">
            <div className="rounded-[24px] border border-slate-100 bg-white p-6 shadow-sm">
              <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-500">Details</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center gap-2 text-slate-600">
                  <Tag className="h-4 w-4 text-[#00B7D1]" />
                  <dt className="sr-only">Category</dt>
                  <dd className="font-medium">{doc.category}</dd>
                </div>
                {updated && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Clock className="h-4 w-4 text-[#00B7D1]" />
                    <dt className="sr-only">Last updated</dt>
                    <dd className="font-medium">{updated}</dd>
                  </div>
                )}
              </dl>
            </div>

            {related.length > 0 && (
              <div className="rounded-[24px] border border-slate-100 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-500">Related articles</h2>
                <ul className="mt-4 space-y-2">
                  {related.map((r) => (
                    <li key={r.slug}>
                      <Link
                        to={`/help-center/${r.slug}`}
                        className="group flex items-center justify-between gap-2 rounded-xl px-2 py-2 hover:bg-slate-50"
                      >
                        <span data-no-sentence-case="true" data-translate="yes" className="text-sm font-medium text-slate-700 group-hover:text-[#2548AB]">{r.title}</span>
                        <ArrowRight className="h-4 w-4 flex-shrink-0 text-slate-300 group-hover:text-[#00B7D1]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-[24px] border border-slate-100 bg-slate-50 p-6">
              <p className="text-sm font-bold text-slate-900 font-['Space_Grotesk']">Still need help?</p>
              <p className="mt-1.5 text-[13px] font-medium text-slate-500">Our support team is one tap away.</p>
              <Link
                to="/help-center/support"
                className="mt-4 inline-flex w-full items-center justify-center btn-ui btn-ui-sm px-5 bg-brand-gradient text-white rounded-[15px] font-bold"
              >
                Contact support
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default HelpArticleView;
