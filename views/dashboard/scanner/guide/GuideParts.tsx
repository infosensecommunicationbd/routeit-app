import React, { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';

/**
 * The pieces every how-to guide on the Print page is built from, so the six
 * tabs explain themselves in one voice: a card that folds away, numbered
 * steps, a "good to know" list, and a row that points at the next tab.
 */

const storageKey = (id: string) => `routeit.print.guide.${id}`;

function readHidden(id: string): boolean {
  try {
    return window.localStorage.getItem(storageKey(id)) === 'hidden';
  } catch {
    return false;
  }
}

/**
 * A guide that is open the first time and remembers, on this computer and
 * per tab, when somebody folds it away.
 */
export const GuideCard: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => {
  const [hidden, setHidden] = useState(() => readHidden(id));
  const bodyId = `print-guide-${id}`;

  const toggle = () => {
    setHidden((was) => {
      const next = !was;
      try {
        window.localStorage.setItem(storageKey(id), next ? 'hidden' : 'shown');
      } catch {
        // Private mode: the choice lasts until the page is closed.
      }
      return next;
    });
  };

  return (
    <section className="rounded-xl border border-gray-100 bg-white shadow-sm">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!hidden}
        aria-controls={bodyId}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="text-[13px] font-bold text-gray-900">{title}</span>
        <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-gray-500">
          {hidden ? 'Show steps' : 'Hide'}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${hidden ? '' : 'rotate-180'}`} aria-hidden="true" />
        </span>
      </button>
      {!hidden && (
        <div id={bodyId} className="space-y-4 border-t border-gray-50 px-4 pb-4 pt-3 text-[12px] leading-relaxed text-gray-600">
          {children}
        </div>
      )}
    </section>
  );
};

export const GuideSteps: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ol className="space-y-3">{children}</ol>
);

export const GuideStep: React.FC<{ number: number; title: string; children: React.ReactNode }> = ({ number, title, children }) => (
  <li className="flex gap-2.5">
    <span
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2548AB]/10 text-[11px] font-bold text-[#2548AB]"
      aria-hidden="true"
    >
      {number}
    </span>
    <div className="min-w-0">
      <p className="font-semibold text-gray-900">{title}</p>
      <div className="mt-1">{children}</div>
    </div>
  </li>
);

/** The name of a button, tab or column, exactly as it is written on screen. */
export const Ui: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <strong className="font-semibold text-gray-900">{children}</strong>
);

export const GuideNotes: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="rounded-lg bg-gray-50 px-3 py-2.5">
    <p className="font-semibold text-gray-900">Good to know</p>
    <ul className="mt-1 list-disc space-y-1 pl-4">{children}</ul>
  </div>
);

export interface GuideNextItem<Tab extends string> {
  /** The situation the reader is in ("Label on the parcel?"). */
  text: string;
  /** What the button does ("Check it on the Scan tab"). */
  label: string;
  tab: Tab;
}

/** Where to go from here: each line names a situation and opens the tab for it. */
export function GuideNext<Tab extends string>({ items, onGoTo }: { items: ReadonlyArray<GuideNextItem<Tab>>; onGoTo: (tab: Tab) => void }) {
  if (items.length === 0) return null;
  return (
    <div className="border-t border-gray-100 pt-3">
      <p className="font-semibold text-gray-900">What next</p>
      <ul className="mt-1.5 space-y-1.5">
        {items.map((item) => (
          <li key={item.tab + item.label} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{item.text}</span>
            <button
              type="button"
              onClick={() => onGoTo(item.tab)}
              className="inline-flex items-center gap-1 rounded-md bg-[#2548AB]/10 px-2 py-1 text-[11px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/15"
            >
              {item.label}
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
