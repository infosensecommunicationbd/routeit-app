import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownProps {
  content: string;
  className?: string;
}

/**
 * Shared markdown renderer for Help Center article bodies and the admin
 * editor preview. Wraps react-markdown (+ GFM tables/strikethrough) in a
 * Tailwind `prose` container themed to the routeit brand (Space Grotesk
 * headings, brand-blue links, slate body). Raw HTML is intentionally not
 * rendered — content is trusted-but-plain markdown from our docs/admin.
 */
const Markdown: React.FC<MarkdownProps> = ({ content, className = '' }) => (
  <div
    className={
      "prose prose-slate max-w-none " +
      "prose-headings:font-['Space_Grotesk'] prose-headings:tracking-tight prose-headings:text-slate-900 " +
      'prose-a:text-[#2548AB] prose-a:font-semibold prose-a:no-underline hover:prose-a:text-[#00B7D1] ' +
      'prose-code:text-[#2548AB] prose-code:before:content-none prose-code:after:content-none ' +
      'prose-code:rounded prose-code:bg-slate-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:font-medium ' +
      'prose-pre:rounded-2xl prose-pre:bg-slate-900 ' +
      'prose-table:text-sm prose-th:text-slate-900 ' +
      'prose-li:marker:text-[#00B7D1] ' +
      className
    }
  >
    <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
  </div>
);

export default Markdown;
