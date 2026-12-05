import React from 'react';
import { Link } from 'react-router-dom';
import { CheckStrokeIcon } from './icons';

interface BrandHeroPanelProps {
  heading: string;
  description: string;
  imageSrc?: string;
  /** Hero illustration alt text. */
  imageAlt?: string;
}

const FEATURES = [
  'Real-time dispatch, tracking, and driver management',
  'AI-powered route optimization and performance insights',
  '14-day free trial, no credit card required',
] as const;

const BrandHeroPanel: React.FC<BrandHeroPanelProps> = ({
  heading,
  description,
  imageSrc = '/asset/images/Delivery.jpg',
  imageAlt = 'Routeit delivery partner',
}) => (
  <section className="relative overflow-hidden rounded-[24px] border border-slate-200 bg-white p-6 text-slate-900 shadow-[0_35px_80px_-35px_rgba(15,23,42,0.35)] sm:p-8 lg:p-10">
    <div className="absolute -left-12 top-20 h-44 w-44 rounded-full bg-blue-100/50 blur-2xl" />
    <div className="absolute -right-10 bottom-8 h-52 w-52 rounded-full bg-cyan-100/50 blur-2xl" />

    <div className="relative z-10 flex h-full flex-col">
      <Link to="/" className="mb-5 inline-flex w-fit items-center rounded-[12px] p-2 transition hover:bg-slate-50">
        <img src="/assets/Main_logo.png" alt="Routeit logo" className="h-14 sm:h-16" />
      </Link>

      <div className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <img src={imageSrc} alt={imageAlt} className="h-48 w-full object-cover" />
        <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">Delivery network</p>
        </div>
      </div>

      <span className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.2em] text-[#2548AB]">
        <span className="h-2 w-2 rounded-full bg-[#00C966]" />
        Routeit access
      </span>

      <h1 className="max-w-lg text-3xl font-bold leading-tight text-slate-900 sm:text-4xl lg:text-[2.75rem]">
        {heading}
      </h1>
      <p className="mt-4 max-w-xl text-sm font-medium text-slate-600 sm:text-base">{description}</p>

      <div className="mt-6 space-y-3">
        {FEATURES.map((feature) => (
          <div key={feature} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-[#00C966]/10">
              <CheckStrokeIcon className="h-3 w-3 text-[#00C966]" />
            </span>
            <p className="text-sm font-semibold text-slate-600">{feature}</p>
          </div>
        ))}
      </div>

      {/* Web dashboard, customer app and driver app. */}
      <div className="mt-6 grid grid-cols-3 gap-3">
        <Stat value="3" label="Connected apps" />
        <Stat value="6" label="Languages" />
      </div>
    </div>
  </section>
);

const Stat: React.FC<{ value: string; label: string }> = ({ value, label }) => (
  <div className="rounded-[14px] border border-slate-100 bg-slate-50 px-3 py-3 text-center">
    <p className="text-xl font-black text-slate-900">{value}</p>
    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
  </div>
);

export default BrandHeroPanel;
