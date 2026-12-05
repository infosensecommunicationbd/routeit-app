import React from 'react';
import { Link } from 'react-router-dom';
import SEO from './SEO';

const NotFoundView: React.FC = () => {
  return (
    <div className="pt-40 pb-24 min-h-screen bg-white text-center">
      <SEO
        title="404 - Page not found | Routeit"
        description="The page you're looking for doesn't exist. Return to Routeit's homepage to explore our delivery management platform."
      />
      <div className="max-w-xl mx-auto px-4">
        <h1 className="text-8xl font-bold text-brand-gradient font-['Space_Grotesk'] mb-6">404</h1>
        <h2 className="text-3xl font-bold text-slate-900 font-['Space_Grotesk'] mb-4">Page not found</h2>
        <p className="text-lg text-slate-500 mb-10">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 bg-brand-gradient text-white px-8 py-3.5 rounded-full font-bold text-sm hover:opacity-90 transition-opacity"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          Back to home
        </Link>
      </div>
    </div>
  );
};

export default NotFoundView;
