import React from 'react';
import type { FulfillmentMode } from '../fulfillment';

/** Who is placing the order — the chooser words itself for that reader. */
type ChooserAudience = 'merchant' | 'customer';

interface FulfillmentModeChooserProps {
  /** Called with the chosen mode when a card is picked. */
  onSelect: (mode: FulfillmentMode) => void;
  /** Optional pre-highlighted card (e.g. when re-opening the chooser). */
  selected?: FulfillmentMode | null;
  /**
   * `merchant` (default) is the dashboard wizard: staff entering an order on a
   * customer's behalf. `customer` is the customer's own create-order flow,
   * where "the customer" and "your store" would be talking about the reader
   * in the third person.
   */
  audience?: ChooserAudience;
}

interface ModeCard {
  mode: FulfillmentMode;
  title: string;
  accent: string;
  ring: string;
  illustration: React.ReactNode;
}

interface ChooserCopy {
  heading: string;
  intro: string;
  cards: Record<FulfillmentMode, { blurb: string; bullet: string }>;
}

const COPY: Record<ChooserAudience, ChooserCopy> = {
  merchant: {
    heading: 'How is this order fulfilled?',
    intro: 'Choose how the customer receives the order. You can change this while the order is pending.',
    cards: {
      takeaway: {
        blurb: 'Deliver to the customer',
        bullet: 'Capture the customer address and assign a driver to deliver.',
      },
      store_pickup: {
        blurb: 'Customer collects at the store',
        bullet: 'No customer address and no driver — the order waits at your store.',
      },
    },
  },
  customer: {
    heading: 'How do you want to receive this order?',
    intro: 'Choose delivery or store pickup. You can change this while the order is pending.',
    cards: {
      takeaway: {
        blurb: 'Delivered to you',
        bullet: 'Add your delivery address and a driver brings the order to you.',
      },
      store_pickup: {
        blurb: 'Collect at the store',
        bullet: 'No delivery address and no driver — the order waits for you at the store.',
      },
    },
  },
};

const takeawayArt = (
  <svg viewBox="0 0 96 96" fill="none" className="h-20 w-20" aria-hidden="true">
    <circle cx="48" cy="48" r="44" className="fill-[#2548AB]/8" />
    {/* Delivery van — "deliver to the customer". Motion lines behind, cargo box, cab, wheels. */}
    <path d="M12 40h10M8 50h7" stroke="#2548AB" strokeWidth="3" strokeLinecap="round" />
    <path d="M26 37h25v25H26z" className="fill-white" stroke="#2548AB" strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M51 45h11l8 8v9H51z" className="fill-white" stroke="#2548AB" strokeWidth="3.5" strokeLinejoin="round" />
    <circle cx="38" cy="64" r="6" className="fill-white" stroke="#2548AB" strokeWidth="3.5" />
    <circle cx="62" cy="64" r="6" className="fill-white" stroke="#2548AB" strokeWidth="3.5" />
  </svg>
);

const storePickupArt = (
  <svg viewBox="0 0 96 96" fill="none" className="h-20 w-20" aria-hidden="true">
    <circle cx="48" cy="48" r="44" className="fill-emerald-500/10" />
    <path d="M30 44v22h36V44" stroke="#059669" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M26 44l4-14h36l4 14a6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0z" className="fill-white" stroke="#059669" strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M44 66V54h8v12" stroke="#059669" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CARDS: ModeCard[] = [
  {
    mode: 'takeaway',
    // The stored value stays `takeaway`; the card says what happens. "Takeaway"
    // beside "Deliver to the customer" read as the opposite of what it does.
    title: 'Delivery',
    accent: 'text-[#2548AB]',
    ring: 'hover:border-[#2548AB] hover:ring-[#2548AB]/15',
    illustration: takeawayArt,
  },
  {
    mode: 'store_pickup',
    title: 'Store pickup',
    accent: 'text-emerald-600',
    ring: 'hover:border-emerald-500 hover:ring-emerald-500/15',
    illustration: storePickupArt,
  },
];

/**
 * First step of the create-order flow: choose how the order is fulfilled.
 * Renders two large cards (Takeaway vs Store pickup). The caller decides what
 * to render once a mode is picked — Takeaway keeps the classic delivery form,
 * Store pickup hides customer-location and driver fields.
 */
export const FulfillmentModeChooser: React.FC<FulfillmentModeChooserProps> = ({ onSelect, selected, audience = 'merchant' }) => {
  const copy = COPY[audience];
  return (
  <div className="flex min-h-full items-start justify-center px-6 pt-20 pb-12">
    <div className="w-full max-w-3xl">
      <div className="text-center">
        <h2 className="text-[22px] font-bold text-gray-900 dark:text-slate-100">{copy.heading}</h2>
        <p className="mt-1.5 text-[13px] text-gray-500 dark:text-slate-400">{copy.intro}</p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
        {CARDS.map((card) => {
          const isSelected = selected === card.mode;
          const { blurb, bullet } = copy.cards[card.mode];
          return (
            <button
              key={card.mode}
              type="button"
              onClick={() => onSelect(card.mode)}
              aria-pressed={isSelected}
              className={`group flex flex-col items-center rounded-3xl border-2 bg-white px-6 py-8 text-center shadow-sm ring-4 ring-transparent transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-800/60 ${card.ring} ${isSelected ? 'border-[#2548AB] ring-[#2548AB]/15' : 'border-gray-200 dark:border-slate-700'}`}
            >
              <div className="flex h-24 w-24 items-center justify-center">{card.illustration}</div>
              <h3 className={`mt-4 text-[18px] font-bold text-gray-900 dark:text-slate-100`}>{card.title}</h3>
              <p className={`mt-1 text-[13px] font-semibold ${card.accent}`}>{blurb}</p>
              <p className="mt-3 text-[12px] leading-relaxed text-gray-500 dark:text-slate-400">{bullet}</p>
              <span className={`mt-5 inline-flex items-center gap-1.5 text-[12px] font-semibold ${card.accent}`}>
                Continue
                <svg className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  </div>
  );
};
