import React from 'react';
import { useNavigate } from 'react-router-dom';
import { merchantGreeting } from '../../../../../utils/date';

interface GreetingHeroProps {
  customerName: string;
  activeCount: number;
}

export const GreetingHero: React.FC<GreetingHeroProps> = ({ customerName, activeCount }) => {
  const navigate = useNavigate();
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#2548AB]">
            {merchantGreeting()}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            {customerName}, welcome back
          </h1>
          <p className="mt-1 text-[13px] text-gray-500">
            {activeCount > 0
              ? `You have ${activeCount} order${activeCount === 1 ? '' : 's'} in progress right now.`
              : "You're all caught up. Place a new order whenever you're ready."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/customer/dashboard/orders?action=create')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#2548AB] px-4 py-2.5 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add order
        </button>
      </div>

    </div>
  );
};
