import React from 'react';
import PageLoader from '../../../../../components/common/PageLoader';

export const LoadingState: React.FC = () => (
  <PageLoader message="Loading customer…" />
);

interface ErrorStateProps {
  loadError: string | null;
  onBack: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({ loadError, onBack }) => (
  <div className="dashboard-page min-h-screen p-6">
    <div className="rounded-xl border border-red-200 bg-red-50 p-6 max-w-xl">
      <h2 className="text-[14px] font-semibold text-red-800">Customer not found</h2>
      <p className="text-[12px] text-red-700 mt-1">{loadError || 'No customer with that id'}</p>
      <button
        onClick={onBack}
        className="mt-4 px-4 py-2 text-[12px] font-medium text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f]"
      >
        Back to customers
      </button>
    </div>
  </div>
);
