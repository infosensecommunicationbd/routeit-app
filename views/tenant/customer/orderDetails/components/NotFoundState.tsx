import React from 'react';

interface NotFoundStateProps {
  orderNumber: string | undefined;
  onBack: () => void;
}

export const NotFoundState: React.FC<NotFoundStateProps> = ({ orderNumber, onBack }) => {
  return (
    <div className="px-4 py-8 md:px-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-gray-500 transition-colors hover:text-[#2548AB]"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to orders
      </button>
      <div className="mt-6 rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-14 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100">
          <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <p className="text-[13px] font-semibold text-gray-700">Order not found</p>
        <p className="mt-1 text-[12px] text-gray-400">We couldn't find order {orderNumber}.</p>
      </div>
    </div>
  );
};

export default NotFoundState;
