import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircleIcon } from '../components';

interface EmailSentStepProps {
  email: string;
  backLink: string;
  onTryDifferent: () => void;
}

const EmailSentStep: React.FC<EmailSentStepProps> = ({ email, backLink, onTryDifferent }) => (
  <>
    <h1 className="text-3xl font-bold text-slate-900">Check your email</h1>
    <p className="mt-2 text-sm font-medium text-slate-500">We've sent reset instructions to your email.</p>
    <div className="mt-6 space-y-4">
      <div className="rounded-xl border border-green-200 bg-green-50 p-4">
        <div className="flex items-center justify-center gap-2">
          <CheckCircleIcon className="h-5 w-5 text-[#00C966]" />
          <p className="text-sm font-bold text-green-700">Reset instructions sent!</p>
        </div>
        <p className="mt-2 text-xs font-medium text-green-600">
          Check your inbox at {email || 'your email address'}. The link expires in 60 minutes.
        </p>
      </div>
      <button
        type="button"
        onClick={onTryDifferent}
        className="w-full rounded-xl border border-slate-200 bg-white py-3.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
      >
        Try a different email
      </button>
      <Link
        to={backLink}
        className="block w-full rounded-xl bg-brand-gradient py-3.5 text-center text-base font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
      >
        Back to sign in
      </Link>
    </div>
  </>
);

export default EmailSentStep;
