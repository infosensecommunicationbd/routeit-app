import React, { useEffect, useState } from 'react';
import { updateDriver as apiUpdateDriver, type ApiDriver } from '../../../../services/drivers';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';

/*
 * Which branch a driver works from — assignment and the driver's own request,
 * in one place.
 *
 * Drivers ask for a branch from their Settings page; only a merchant can
 * actually move them. Both halves belong wherever a merchant looks a driver up,
 * so this card is self-contained (owns its save) and drops onto the driver
 * detail page as easily as the edit form.
 *
 * Renders nothing for single-branch tenants — there's no decision to make.
 */

interface Props {
  driver: ApiDriver;
  driverId: number;
  /** Hand the updated driver back so the page's copy stays in step. */
  onUpdated?: (driver: ApiDriver) => void;
}

const DriverBranchCard: React.FC<Props> = ({ driver, driverId, onUpdated }) => {
  const { locations } = useActiveBranch();

  const [assigned, setAssigned] = useState<number | ''>(driver.location_id ?? '');
  const [declineNote, setDeclineNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setAssigned(driver.location_id ?? '');
  }, [driver.location_id]);

  if (locations.length === 0) return null;

  const pendingRequest = driver.location_request_status === 'pending' && driver.requested_location_id
    ? { id: driver.requested_location_id, name: driver.requested_location_name ?? 'a branch' }
    : null;

  // The same branch the list shows: the payload's own name, else the branch
  // looked up by id (the name can be absent while the id is set).
  const branchName = driver.location_name
    ?? (driver.location_id != null ? locations.find((l) => l.id === driver.location_id)?.name ?? null : null);

  const dirty = (assigned === '' ? null : Number(assigned)) !== (driver.location_id ?? null);

  const apply = async (payload: Parameters<typeof apiUpdateDriver>[1], note: string) => {
    setSaving(true);
    setMessage(null);
    try {
      const { driver: updated } = await apiUpdateDriver(driverId, payload);
      setAssigned(updated.location_id ?? '');
      setDeclineNote('');
      setMessage(note);
      onUpdated?.(updated);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`overflow-hidden rounded-xl border shadow-sm ${pendingRequest ? 'border-amber-300 bg-amber-50/40' : 'border-gray-200 bg-white'}`}>
      <div className="border-b border-gray-100 px-4 py-3">
        <p className="text-[12px] font-semibold text-gray-900">Branch</p>
        <p className="mt-0.5 text-[11px] text-gray-500">
          {branchName
            ? <><span>Currently working from </span><span data-no-sentence-case="true">{branchName}</span><span>.</span></>
            : <><span>Not assigned to a branch.</span> <span>This driver is tenant-wide.</span></>}
        </p>
      </div>

      <div className="space-y-3 p-4">
        {/* The driver's own request. Approving is the only path that lets their
            pick take effect — they can never reassign themselves. */}
        {pendingRequest && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-[12px] font-semibold text-amber-900">
              Requested: {pendingRequest.name}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-800">
              Approving moves them there. Declining leaves them where they are.
            </p>
            <input
              type="text"
              value={declineNote}
              onChange={(e) => setDeclineNote(e.target.value)}
              placeholder="Reason (only sent if you decline)"
              className="mt-2.5 w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-[11px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
            />
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void apply({ location_request_status: 'approved' }, `Moved to ${pendingRequest.name}.`)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Approve'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void apply(
                  { location_request_status: 'declined', location_request_note: declineNote.trim() || null },
                  'Request declined.',
                )}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
              >
                Decline
              </button>
            </div>
          </div>
        )}

        {driver.location_request_status === 'declined' && driver.requested_location_name && (
          <p className="text-[11px] text-gray-500">
            Last request ({driver.requested_location_name}) was declined.
          </p>
        )}

        {/* Direct assignment, independent of any request. */}
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold text-gray-600">Assign to branch</label>
          <select
            value={assigned}
            onChange={(e) => setAssigned(e.target.value === '' ? '' : Number(e.target.value))}
            className="w-full cursor-pointer rounded-lg border border-gray-200 px-2.5 py-1.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
          >
            <option value="">No branch (all)</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>{loc.name}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={saving || !dirty}
            onClick={() => void apply(
              { location_id: assigned === '' ? null : Number(assigned) },
              'Branch updated.',
            )}
            className="w-full rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f] disabled:opacity-40"
          >
            Save branch
          </button>
        </div>

        {message && <p className="text-[11px] font-medium text-gray-600">{message}</p>}
      </div>
    </div>
  );
};

export default DriverBranchCard;
