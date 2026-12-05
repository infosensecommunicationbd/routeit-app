import React, { useEffect, useState } from 'react';
import {
  fetchDriverBranches,
  requestDriverBranch,
  type DriverBranchOption,
  type DriverProfile,
} from '../../../../../services/driverApp';
import { INPUT_CLASS, LABEL_CLASS } from '../constants';
import ErrorBanner from './ErrorBanner';

/*
 * "Which branch do you want to work from?"
 *
 * The driver asks; the merchant decides. Submitting only records the request
 * and notifies merchant ops — it never changes `location_id`, so a driver can't
 * move themselves between branches. The card shows both facts at once: where
 * they currently work, and what they've asked for.
 *
 * Hidden entirely for single-branch tenants: a picker with one option is noise.
 */

interface Props {
  profile: DriverProfile | null;
  /** Re-pull `/driver/me` so the card reflects the saved request. */
  onSaved: () => void | Promise<void>;
}

const BranchRequestCard: React.FC<Props> = ({ profile, onSaved }) => {
  const [branches, setBranches] = useState<DriverBranchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<number | ''>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchDriverBranches()
      .then((list) => { if (!cancelled) setBranches(list); })
      .catch(() => { if (!cancelled) setBranches([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Seed from whatever is already requested, else where they currently work.
  useEffect(() => {
    if (!profile) return;
    setSelected(profile.requested_location_id ?? profile.location_id ?? '');
  }, [profile?.requested_location_id, profile?.location_id]);

  useEffect(() => {
    if (!savedNote) return;
    const timer = window.setTimeout(() => setSavedNote(null), 4000);
    return () => window.clearTimeout(timer);
  }, [savedNote]);

  // Nothing to choose between — don't render a one-option dropdown.
  if (loading || branches.length < 2) return null;

  const status = profile?.location_request_status ?? null;
  const requestedName = profile?.requested_location_name ?? null;
  const currentName = profile?.location_name ?? null;
  const dirty = (selected === '' ? null : selected) !== (profile?.requested_location_id ?? null);

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      await requestDriverBranch(selected === '' ? null : Number(selected));
      setSavedNote(selected === '' ? 'Request withdrawn.' : 'Sent — the merchant will confirm.');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your request.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-6 py-4">
        <h3 className="text-[13px] font-semibold text-gray-900">Preferred branch</h3>
        <p className="mt-0.5 text-[11px] text-gray-500">
          Tell the merchant which branch you'd like to work from. They confirm the move.
        </p>
      </div>

      <div className="space-y-4 p-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className={LABEL_CLASS}>Currently working from</label>
            <div className="w-full truncate rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 text-[12px] font-semibold text-gray-900">
              {currentName ?? 'Not assigned to a branch'}
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Branch you'd like</label>
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value === '' ? '' : Number(e.target.value))}
              className={`${INPUT_CLASS} cursor-pointer appearance-none`}
            >
              <option value="">No preference</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
        </div>

        {status === 'pending' && requestedName && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <p className="text-[11px] text-amber-800">
              <span className="font-semibold">Awaiting merchant</span> — you asked to work from {requestedName}.
            </p>
          </div>
        )}
        {status === 'approved' && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <p className="text-[11px] text-emerald-800">
              <span className="font-semibold">Approved</span> — you're working from {currentName ?? requestedName}.
            </p>
          </div>
        )}
        {status === 'declined' && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
            <p className="text-[11px] font-semibold text-rose-800">Request declined</p>
            {profile?.location_request_note && (
              <p className="mt-0.5 text-[11px] text-rose-700">{profile.location_request_note}</p>
            )}
          </div>
        )}

        {error && <ErrorBanner message={error} />}
        {savedNote && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700">
            {savedNote}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={saving || !dirty}
          className="rounded-lg bg-[#2548AB] px-5 py-1.5 text-[12px] font-medium text-white shadow-sm transition-colors hover:bg-[#1a3278] disabled:opacity-60"
        >
          {saving ? 'Sending…' : selected === '' ? 'Withdraw request' : 'Send request'}
        </button>
      </div>
    </div>
  );
};

export default BranchRequestCard;
