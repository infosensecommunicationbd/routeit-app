import React from 'react';
import { LEGAL_LAST_UPDATED } from './legalCompany';

/**
 * Shared building blocks for the long-form legal pages (privacy policy, terms
 * of service). The pages assemble these; the wording lives in the pages.
 */

/** Text shown exactly as written — company names, places and brands the
 *  runtime sentence-case pass does not know. */
export const Keep: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span data-no-sentence-case="true">{children}</span>
);

interface LegalPageProps {
  /** First word plain, last word rendered with the brand gradient. */
  titleStart: string;
  titleEnd: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}

export const LegalPage: React.FC<LegalPageProps> = ({ titleStart, titleEnd, intro, children }) => (
  // Long-form legal prose is shown exactly as written (the automatic
  // sentence-case pass is for labels and would lowercase "State of
  // California"), but it is still translated with the rest of the site.
  <div className="pt-24 pb-16 min-h-screen bg-white" data-no-sentence-case="true" data-translate="yes">
    <div className="fixed inset-0 pointer-events-none opacity-30">
      <div className="absolute top-0 left-0 w-[600px] h-[600px] bg-blue-100/30 blur-[150px] rounded-full"></div>
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-cyan-100/30 blur-[150px] rounded-full"></div>
    </div>
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
      <div className="mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-6 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
          Last updated: {LEGAL_LAST_UPDATED}
        </div>
        <h1 className="text-3xl lg:text-5xl font-bold text-slate-900 tracking-tighter font-['Space_Grotesk'] leading-tight mb-6">
          {titleStart} <span className="text-brand-gradient">{titleEnd}</span>
        </h1>
        <div className="text-lg text-slate-500 font-medium leading-relaxed">{intro}</div>
      </div>
      <div className="space-y-12">{children}</div>
    </div>
  </div>
);

interface LegalSectionProps {
  id?: string;
  number: number;
  title: string;
  /** Renders the section on the soft grey card used to break up long pages. */
  shaded?: boolean;
  children: React.ReactNode;
}

export const LegalSection: React.FC<LegalSectionProps> = ({ id, number, title, shaded, children }) => (
  <section
    id={id}
    className={`scroll-mt-28 ${shaded ? 'p-8 sm:p-10 bg-slate-50 rounded-[40px] border border-slate-100' : ''}`}
  >
    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6 font-['Space_Grotesk']">
      {number}. {title}
    </h2>
    <div className="max-w-none text-slate-600 font-medium leading-relaxed space-y-4">{children}</div>
  </section>
);

/** A bold lead-in, used for the sub-headings inside a section. */
export const LegalSubheading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="font-bold text-slate-900 pt-2">{children}</p>
);

export const LegalList: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ul className="list-disc pl-6 space-y-2">{children}</ul>
);

/**
 * A list item. `label` starts it with a bold heading and a colon ("Account
 * information: …"); `subject` starts it with the bold words the sentence is
 * about, with no colon ("The store sees …").
 */
export const LegalItem: React.FC<{ label?: string; subject?: string; children: React.ReactNode }> = ({
  label,
  subject,
  children,
}) => (
  <li>
    {label && <span className="font-bold text-slate-800">{label}: </span>}
    {subject && <span className="font-bold text-slate-800">{subject} </span>}
    {children}
  </li>
);

/** An open decision, marked so it cannot read as final wording. */
export const LegalPlaceholder: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span data-no-sentence-case="true" className="rounded bg-amber-100 px-1 font-bold text-amber-900">
    {children}
  </span>
);
