import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangleIcon, CheckCircleIcon, ClockAlertIcon } from './icons';

// `notice` is for a door that is simply closed for now — nothing failed and
// nothing succeeded. Amber + clock is the pairing the lockout banner uses.
const TONES = {
  error: { Icon: AlertTriangleIcon, badge: 'bg-red-100', glyph: 'text-red-500' },
  success: { Icon: CheckCircleIcon, badge: 'bg-emerald-100', glyph: 'text-emerald-600' },
  notice: { Icon: ClockAlertIcon, badge: 'bg-amber-100', glyph: 'text-amber-600' },
} as const;

interface InviteOutcomeCardProps {
  tone: keyof typeof TONES;
  title: string;
  message: string;
  /** What to do next — kept separate from the message so the reason and the
   *  remedy read as two lines rather than one long sentence. */
  hint?: string;
  loginHref?: string;
  loginLabel?: string;
}

/**
 * Terminal state for an invitation link: expired, already used, revoked,
 * unrecognised, or accepted without a session. Every one of these ends the
 * same way — there is nothing to fill in, only somewhere to go next.
 *
 * The tenant sign-up page reuses it for the same shape of dead end: a store
 * that is not taking new accounts has no form to show, only the way to sign
 * in.
 */
const InviteOutcomeCard: React.FC<InviteOutcomeCardProps> = ({
  tone,
  title,
  message,
  hint,
  loginHref = '/login',
  loginLabel = 'Go to sign in',
}) => {
  const { Icon, badge, glyph } = TONES[tone];

  return (
    <div className="min-h-screen mesh-gradient flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
        <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${badge}`}>
          <Icon className={`h-7 w-7 ${glyph}`} />
        </div>
        <h2 className="mt-5 text-2xl font-bold text-slate-900 text-balance">{title}</h2>
        <p className="mt-3 text-sm font-medium text-slate-600">{message}</p>
        {hint && <p className="mt-2 text-xs font-medium text-slate-500">{hint}</p>}

        <div className="mt-6">
          <Link
            to={loginHref}
            className="block w-full rounded-xl bg-brand-gradient py-3 text-sm font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
          >
            {loginLabel}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default InviteOutcomeCard;
