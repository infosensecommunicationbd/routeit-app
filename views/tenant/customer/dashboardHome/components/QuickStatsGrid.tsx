import React from 'react';
import { Link } from 'react-router-dom';
import type { QuickStat } from '../types';

interface QuickStatsGridProps {
  stats: QuickStat[];
}

export const QuickStatsGrid: React.FC<QuickStatsGridProps> = ({ stats }) => {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <Link
          key={stat.label}
          to={stat.to}
          className="group relative overflow-hidden rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition-shadow duration-200 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium tracking-wider text-gray-500">{stat.label}</p>
              <p className="mt-1 truncate text-xl font-bold text-gray-900">{stat.value}</p>
              <p className="mt-1 text-[11px] text-gray-400">{stat.sub}</p>
            </div>
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-lg ring-4 ${stat.iconBg} ${stat.ringColor}`}>
              {stat.icon}
            </div>
          </div>
          <span className="absolute bottom-3 right-4 text-[11px] font-semibold text-[#2548AB] opacity-0 transition-opacity group-hover:opacity-100">
            View →
          </span>
        </Link>
      ))}
    </div>
  );
};
