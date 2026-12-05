import React from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';

// Only what a store can really connect today. A public API for creating
// orders does not exist yet, so this page does not show one.
const connections = [
  {
    title: 'Webhooks',
    description:
      'Routeit sends a message to your own address when something happens to an order, so your systems stay up to date without checking for changes.',
  },
  {
    title: 'AI assistants',
    description:
      'Connect an AI assistant to your store so your team can ask about orders and deliveries in plain words.',
  },
  {
    title: 'Spreadsheet import',
    description:
      'Upload a spreadsheet of orders. They arrive as drafts for you to check and publish together.',
  },
  {
    title: 'Spreadsheet export',
    description: 'Download your data as CSV files for your own reports.',
  },
];

const webhookEvents = [
  { name: 'order.created', meaning: 'An order was placed' },
  { name: 'order.assigned', meaning: 'A driver was assigned' },
  { name: 'order.picked_up', meaning: 'The driver picked the order up' },
  { name: 'order.in_transit', meaning: 'The order is on its way' },
  { name: 'order.delivered', meaning: 'The order was delivered' },
  { name: 'order.failed', meaning: 'The delivery failed' },
  { name: 'order.cancelled', meaning: 'The order was cancelled' },
];

const ApiView: React.FC = () => {
  return (
    <div className="pt-24 pb-16 min-h-screen bg-white">
      <SEO
        title="Developers | Connect Routeit to your systems"
        description="Connect Routeit to your own systems with signed webhooks for order events, a connection for AI assistants, and spreadsheet import and export."
        keywords="delivery webhooks, order events, delivery software integration, CSV import, AI assistant"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[15px] border border-blue-100 bg-blue-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#2548AB]">
            Developers
          </span>
          <h1 className="mt-4 text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
            Connect Routeit to <span className="text-brand-gradient">your own systems</span>
          </h1>
          <p className="mt-3 text-base text-slate-500 max-w-3xl mx-auto font-medium leading-relaxed">
            Keep your tools in step with every delivery. Each connection is set up from your store settings.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {connections.map((connection) => (
            <div key={connection.title} className="rounded-[24px] border border-slate-100 bg-white p-8 shadow-sm">
              <h2 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk'] mb-3">{connection.title}</h2>
              <p className="text-slate-500 font-medium leading-relaxed">{connection.description}</p>
            </div>
          ))}
        </div>

        <div className="rounded-[24px] border border-slate-100 bg-slate-900 text-white p-8 lg:p-10 shadow-sm">
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-cyan-300 mb-4">Order events you can receive</p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
            {webhookEvents.map((event) => (
              <li key={event.name} className="flex items-baseline gap-3 text-sm">
                <code className="shrink-0 rounded-md bg-white/10 px-2 py-0.5 font-mono text-cyan-200">{event.name}</code>
                <span className="text-slate-300">{event.meaning}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-slate-300 leading-relaxed">
            Every message is signed, so you can check that it came from Routeit, and is sent again if your address does not
            answer. You choose the address and the events under Settings, Integrations.
          </p>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            An API for creating orders from your own software is not available yet. If you need one,{' '}
            <Link to="/contact-sales" className="font-semibold text-cyan-300 underline underline-offset-2 hover:text-white">
              tell our team
            </Link>{' '}
            what you want to build.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ApiView;
