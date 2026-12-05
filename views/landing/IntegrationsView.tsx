import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import { translations } from '../../translations';
import { BUILT_IN_CONNECTIONS, DIRECTORY_SWITCH } from '../../data/publicIntegrations';
import { useIntegrationVisibility } from '../../utils/useIntegrationVisibility';

type IntegrationCategory = 'all' | 'pos' | 'ecommerce' | 'courier' | 'ordering';

interface Integration {
  name: string;
  description: string;
  category: IntegrationCategory[];
  icon: React.ReactNode;
  color: string;
}

// The directory of named third-party services. None of these has code behind it
// yet, so the list is shown only while the "public integrations directory"
// switch is on; it stays here unchanged for when it is.
const integrations: Integration[] = [
  {
    name: 'Toast',
    description: 'Toast POS and online ordering',
    category: ['pos', 'ordering'],
    color: '#FF6B35',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#FF6B35" />
        <path d="M8 12h16M8 16h12M8 20h8" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'Square',
    description: 'Connect your Square account with Routeit',
    category: ['pos'],
    color: '#006AFF',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#006AFF" />
        <rect x="9" y="9" width="14" height="14" rx="2" stroke="white" strokeWidth="2" />
        <rect x="13" y="13" width="6" height="6" rx="1" fill="white" />
      </svg>
    ),
  },
  {
    name: 'Shopify',
    description: 'Connect Shopify to your Routeit store',
    category: ['ecommerce'],
    color: '#96BF48',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#96BF48" />
        <path d="M20 8l-1 4h-3l-2 12h-3L13 12h-2l1-4h8z" fill="white" />
      </svg>
    ),
  },
  {
    name: 'WooCommerce',
    description: 'WordPress websites and e-commerce platform',
    category: ['ecommerce'],
    color: '#7F54B3',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#7F54B3" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">W</text>
      </svg>
    ),
  },
  {
    name: 'Squarespace',
    description: 'Connect your Squarespace account with Routeit',
    category: ['ecommerce'],
    color: '#1A1A1A',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#1A1A1A" />
        <path d="M10 16c2-2 4-2 6 0s4 2 6 0M10 20c2-2 4-2 6 0s4 2 6 0" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'Lightspeed',
    description: 'Connect Routeit with your Lightspeed online store',
    category: ['pos'],
    color: '#E3231E',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#E3231E" />
        <path d="M18 8L10 20h6l-2 4 8-12h-6l2-4z" fill="white" />
      </svg>
    ),
  },
  {
    name: 'Oracle',
    description: 'Connect Routeit with Oracle MICROS POS systems',
    category: ['pos'],
    color: '#C74634',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#C74634" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">ORC</text>
      </svg>
    ),
  },
  {
    name: 'Wix',
    description: 'Connect your Wix site with Routeit',
    category: ['ecommerce'],
    color: '#0C6EFC',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#0C6EFC" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="12" fontWeight="900">Wix</text>
      </svg>
    ),
  },
  {
    name: 'GrubHub',
    description: 'GrubHub platform orders',
    category: ['courier', 'ordering'],
    color: '#F63440',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#F63440" />
        <circle cx="16" cy="14" r="5" stroke="white" strokeWidth="2" />
        <path d="M16 19v5" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'DoorDash',
    description: 'Route overflow volume via DoorDash Drive',
    category: ['courier'],
    color: '#FF3008',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#FF3008" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">D</text>
      </svg>
    ),
  },
  {
    name: 'Uber',
    description: 'Connect with Uber Direct for deliveries',
    category: ['courier'],
    color: '#000000',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#000000" />
        <text x="16" y="20" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">Uber</text>
      </svg>
    ),
  },
  {
    name: 'Lyft',
    description: 'Connect with Lyft for delivery logistics',
    category: ['courier'],
    color: '#FF00BF',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#FF00BF" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">Lyft</text>
      </svg>
    ),
  },
  {
    name: 'Deliverect',
    description: 'Connect your Deliverect account with Routeit',
    category: ['ordering'],
    color: '#00C4B4',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#00C4B4" />
        <path d="M10 16l4 4 8-8" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    name: 'Flipdish',
    description: 'Connect your Flipdish account with Routeit',
    category: ['ordering'],
    color: '#2D3748',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#2D3748" />
        <path d="M10 11h12M10 16h8M10 21h5" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'Zuppler',
    description: 'WordPress websites and e-commerce platform',
    category: ['ordering'],
    color: '#E85D26',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#E85D26" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">Z</text>
      </svg>
    ),
  },
  {
    name: 'Slice',
    description: 'Connect your Slice account with Routeit',
    category: ['ordering'],
    color: '#F47B20',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#F47B20" />
        <path d="M16 8L8 24h16L16 8z" fill="white" opacity="0.9" />
      </svg>
    ),
  },
  {
    name: 'Cleantie',
    description: 'Connect your Routeit account with Cleantie',
    category: ['pos'],
    color: '#4ECDC4',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#4ECDC4" />
        <circle cx="16" cy="16" r="6" stroke="white" strokeWidth="2" />
        <path d="M16 12v4l3 3" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'Heartland',
    description: 'Connect Heartland with your Routeit account',
    category: ['pos'],
    color: '#003D6B',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#003D6B" />
        <path d="M16 24s-7-5-7-10a5 5 0 0110 0c0 5-3 10-3 10z" fill="white" opacity="0.9" />
      </svg>
    ),
  },
  {
    name: 'GloriaFood',
    description: 'Free online ordering systems for restaurants',
    category: ['ordering'],
    color: '#FF6600',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#FF6600" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">GF</text>
      </svg>
    ),
  },
  {
    name: 'Eposnow',
    description: 'Connect Eposnow with your Routeit account',
    category: ['pos'],
    color: '#1B2A4A',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#1B2A4A" />
        <rect x="9" y="10" width="14" height="10" rx="2" stroke="white" strokeWidth="2" />
        <path d="M12 23h8" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'Ecwid',
    description: 'Connect Ecwid with Routeit account',
    category: ['ecommerce'],
    color: '#0D82FF',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#0D82FF" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="12" fontWeight="bold">ec</text>
      </svg>
    ),
  },
  {
    name: 'Menufy',
    description: 'Restaurant online ordering',
    category: ['ordering'],
    color: '#28A745',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#28A745" />
        <path d="M11 10v12M15 10v5a3 3 0 006 0v-5" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'Otter',
    description: 'Connect your Otter store with Routeit',
    category: ['ordering'],
    color: '#1A1A2E',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#1A1A2E" />
        <circle cx="12" cy="15" r="2" fill="white" />
        <circle cx="20" cy="15" r="2" fill="white" />
        <path d="M12 20c2 2 6 2 8 0" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'Cloudwaitress',
    description: 'Restaurant online ordering',
    category: ['ordering'],
    color: '#E74C3C',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#E74C3C" />
        <path d="M10 18a5 5 0 019-3 4 4 0 013 7H10z" fill="white" opacity="0.9" />
      </svg>
    ),
  },
  {
    name: 'ChowNow',
    description: 'Connect Routeit to your ChowNow online ordering',
    category: ['ordering'],
    color: '#FF5A36',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#FF5A36" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">CN</text>
      </svg>
    ),
  },
  {
    name: 'Incentivio',
    description: 'Connect with Routeit via Incentivio',
    category: ['ordering'],
    color: '#6C63FF',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#6C63FF" />
        <path d="M16 10v6l4 2" stroke="white" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="16" r="7" stroke="white" strokeWidth="2" />
      </svg>
    ),
  },
  {
    name: 'Ehungry',
    description: 'Restaurant and marketplace online ordering',
    category: ['ordering'],
    color: '#E8590C',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#E8590C" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">eh</text>
      </svg>
    ),
  },
  {
    name: 'Aldelo',
    description: 'Connect your Routeit account to Aldelo',
    category: ['pos'],
    color: '#2C3E50',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#2C3E50" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="13" fontWeight="bold">A</text>
      </svg>
    ),
  },
  {
    name: 'GoTab',
    description: 'Connect your Routeit account with GoTab',
    category: ['pos', 'ordering'],
    color: '#FF6B00',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#FF6B00" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">GT</text>
      </svg>
    ),
  },
  {
    name: 'StoreKit',
    description: 'Connect your Routeit account with StoreKit',
    category: ['ordering'],
    color: '#5B21B6',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#5B21B6" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">SK</text>
      </svg>
    ),
  },
  {
    name: 'Odoo',
    description: 'Connect Odoo with your Routeit account',
    category: ['ecommerce'],
    color: '#714B67',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#714B67" />
        <circle cx="16" cy="16" r="5" stroke="white" strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    name: 'Relay',
    description: 'Connect with Relay for delivery logistics',
    category: ['courier'],
    color: '#1E40AF',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#1E40AF" />
        <path d="M10 16h12M18 12l4 4-4 4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    name: 'Stuart',
    description: 'Connect with Stuart courier services',
    category: ['courier'],
    color: '#00B2A9',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#00B2A9" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="12" fontWeight="bold">St</text>
      </svg>
    ),
  },
  {
    name: 'Skip',
    description: 'SkipTheDishes courier integration',
    category: ['courier'],
    color: '#FF6300',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#FF6300" />
        <path d="M11 12l4 4-4 4M17 12l4 4-4 4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    name: 'upmenu',
    description: 'Connect upmenu with your Routeit account',
    category: ['ordering'],
    color: '#F97316',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#F97316" />
        <path d="M16 10v6M12 12l4-4 4 4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10 20h12" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'Menu2Order',
    description: 'Connect your Menu2Order account with Routeit',
    category: ['ordering'],
    color: '#DC2626',
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="#DC2626" />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="9" fontWeight="bold">M2O</text>
      </svg>
    ),
  },
];

const filterTabs: { key: IntegrationCategory; label: string }[] = [
  { key: 'all', label: 'All integrations' },
  { key: 'pos', label: 'POS systems' },
  { key: 'ecommerce', label: 'Ecommerce' },
  { key: 'ordering', label: 'Online ordering' },
  { key: 'courier', label: 'Courier services' },
];

const IntegrationsView: React.FC = () => {
  const [activeFilter, setActiveFilter] = useState<IntegrationCategory>('all');

  const directoryOn = useIntegrationVisibility().isVisible(DIRECTORY_SWITCH);
  const built = translations.en.builtInConnections;

  // With the directory off, the page lists only what works today.
  const builtInCards: Integration[] = BUILT_IN_CONNECTIONS.map((c) => ({
    name: c.name,
    description: c.description,
    category: ['all'],
    color: c.color,
    icon: (
      <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={c.color} />
        <text x="16" y="21" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">{c.name.charAt(0)}</text>
      </svg>
    ),
  }));

  const filteredIntegrations = !directoryOn
    ? builtInCards
    : activeFilter === 'all'
      ? integrations
      : integrations.filter((i) => i.category.includes(activeFilter));

  return (
    <div className="pt-24 pb-20 min-h-screen bg-linear-to-b from-slate-50/80 via-white to-white">
      <SEO
        title={directoryOn ? 'Integrations | Routeit delivery platform' : built.seoTitle}
        description={directoryOn
          ? 'Connect POS systems, ecommerce platforms, and third-party delivery services. Integrate Shopify, WooCommerce, Toast, Square, and more with Routeit.'
          : built.seoDesc}
        keywords={directoryOn
          ? 'delivery integrations, POS integration, ecommerce delivery, Shopify integration, WooCommerce delivery, API integration'
          : 'delivery webhooks, delivery notifications, Google Maps delivery, OpenStreetMap delivery'}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Section */}
        <div className="text-center mb-14">
          <span className="inline-block text-xs font-black uppercase tracking-[0.2em] text-[#00B7D1] mb-4">
            Integrations
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk'] max-w-3xl mx-auto leading-tight">
            {directoryOn ? (
              <>Connect your favorite tools with <span className="text-brand-gradient">built-in integrations</span></>
            ) : (
              <>{built.pageTitleLead} <span className="text-brand-gradient">{built.pageTitleAccent}</span></>
            )}
          </h1>
          <p className="mt-4 text-base text-slate-500 font-medium max-w-xl mx-auto">
            {directoryOn
              ? 'Seamlessly link your POS, ecommerce, and delivery platforms to streamline your entire workflow.'
              : built.pageDesc}
          </p>
        </div>

        {/* Filter Tabs */}
        <div className={`flex items-center justify-center gap-2 mb-12 flex-wrap ${directoryOn ? '' : 'hidden'}`}>
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveFilter(tab.key)}
              className={`px-5 py-2.5 rounded-[15px] text-xs font-black uppercase tracking-[0.12em] transition-all ${
                activeFilter === tab.key
                  ? 'bg-brand-gradient text-white shadow-[0_10px_30px_-8px_rgba(37,72,171,0.35)]'
                  : 'bg-white text-slate-500 border border-slate-200 hover:border-[#00B7D1]/40 hover:text-[#00B7D1] hover:bg-cyan-50/40'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Section Title + Count */}
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-lg font-bold text-slate-900 font-['Space_Grotesk']">
            {!directoryOn
              ? built.listTitle
              : activeFilter === 'all'
                ? 'All integrations'
                : filterTabs.find((t) => t.key === activeFilter)?.label}
          </h2>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">
            {filteredIntegrations.length} integration{filteredIntegrations.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Integration Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-20">
          {filteredIntegrations.map((integration) => (
            <div
              key={integration.name}
              className="group relative rounded-[20px] border border-slate-200 bg-white p-6 shadow-[0_4px_20px_-6px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_-16px_rgba(0,183,209,0.18)] hover:border-[#00B7D1]/40 hover:-translate-y-1 transition-all duration-300"
            >
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-[14px] bg-slate-50 border border-slate-100 group-hover:bg-white group-hover:shadow-[0_6px_16px_-4px_rgba(0,183,209,0.15)] group-hover:border-[#00B7D1]/20 transition-all duration-300">
                {integration.icon}
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1.5 font-['Space_Grotesk'] group-hover:text-[#2548AB] transition-colors">
                {integration.name}
              </h3>
              <p className="text-sm text-slate-500 mb-5 leading-relaxed">
                {integration.description}
              </p>
              <div className={`flex items-center justify-between ${directoryOn ? '' : 'hidden'}`}>
                <span className="text-xs font-black uppercase tracking-[0.14em] text-[#00B7D1]">
                  Learn more
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-[#2548AB] transition-all group-hover:border-[#00B7D1] group-hover:bg-[#00B7D1]/10 group-hover:translate-x-1">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Custom Integration CTA */}
        <div className="rounded-[24px] border border-slate-200 bg-white px-8 py-14 lg:px-16 lg:py-16 mb-10 shadow-[0_20px_40px_-30px_rgba(15,23,42,0.1)] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-brand-gradient opacity-[0.04] rounded-full blur-[80px] pointer-events-none translate-x-1/3 -translate-y-1/3" />
          <div className="max-w-2xl relative z-10">
            <span className="text-xs font-black uppercase tracking-[0.2em] text-[#00B7D1] mb-4 block">
              Custom integrations
            </span>
            <h2 className="text-2xl lg:text-3xl font-bold text-slate-900 mb-4 font-['Space_Grotesk'] tracking-tight">
              Need a custom integration?
            </h2>
            <p className="text-slate-500 font-medium leading-relaxed mb-8 max-w-lg">
              {directoryOn
                ? 'All our integrations started with a request from a partner or one of our customers. Let us know what you need.'
                : built.customBody}
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                to="/contact-sales"
                className="btn-ui btn-ui-md px-7 bg-brand-gradient text-white rounded-[15px] font-bold transition-all shadow-[0_15px_40px_-12px_rgba(37,72,171,0.3)] hover:shadow-[0_20px_50px_-12px_rgba(0,183,209,0.4)] active:scale-95 text-sm"
              >
                Ask for a new integration
              </Link>
              <Link
                to="/api"
                className="btn-ui btn-ui-md px-7 bg-white border border-slate-200 text-slate-800 rounded-[15px] font-bold hover:border-[#00B7D1] hover:text-[#00B7D1] transition-all active:scale-95 text-sm"
              >
                Check API docs
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IntegrationsView;
