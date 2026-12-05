import React, { useEffect, useMemo, useState } from 'react';
import {
  type RoleSummary,
  type StaffRole,
  type TeamMember,
  type UpdateTeamMemberInput,
} from '../../../services/team';
import { fetchCountries, type WorldCountry } from '../../../services/world';
import ToggleSwitch from '../../../components/common/ToggleSwitch';
import { OWNER_ROLE } from './panel/constants';

/**
 * Edit-member modal.
 *
 * Replaces the inline role-dropdown the team table used to render. An admin
 * with `team.edit_member` (or the legacy `team.manage`) can change role,
 * profile fields and, if they also hold `team.suspend_member`, the
 * disabled toggle. Owners are never disable-able and can't have their role
 * demoted from this surface.
 *
 * The Save button only sends fields the user actually changed, so the
 * caller can rely on `updateTeamMember` not clobbering values they didn't
 * touch.
 */

const INPUT_CLASS =
  'w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]';
const LABEL_CLASS = 'block text-[11px] font-semibold text-gray-700 mb-1';

export interface EditMemberModalProps {
  member: TeamMember;
  roles: RoleSummary[];
  assignableRoles: StaffRole[];
  /** True when the current admin can flip the `disabled` toggle. */
  canSuspend: boolean;
  onClose: () => void;
  /** Called with the diff of changed fields. Empty object = nothing changed. */
  onSave: (updates: UpdateTeamMemberInput) => Promise<void> | void;
}

interface FormState {
  name: string;
  phone: string;
  role: StaffRole;
  address: string;
  city: string;
  postal_code: string;
  country_id: number | null;
  disabled: boolean;
}

const buildInitialState = (member: TeamMember): FormState => ({
  name: member.name ?? '',
  phone: member.phone ?? '',
  role: member.role,
  address: member.address ?? '',
  city: member.city ?? '',
  postal_code: member.postal_code ?? '',
  country_id: member.country_id ?? null,
  disabled: member.is_disabled,
});

const EditMemberModal: React.FC<EditMemberModalProps> = ({
  member,
  roles,
  assignableRoles,
  canSuspend,
  onClose,
  onSave,
}) => {
  const initial = useMemo(() => buildInitialState(member), [member]);
  const [form, setForm] = useState<FormState>(initial);
  const [countries, setCountries] = useState<WorldCountry[]>([]);
  const [isCountriesLoading, setIsCountriesLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwner = member.role === OWNER_ROLE;

  // Close on Escape, mirroring the shared ActionModal dialog behaviour.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Fetch the country list once when the modal opens. world.ts caches the
  // response in localStorage so reopening the modal is instant.
  useEffect(() => {
    let cancelled = false;
    setIsCountriesLoading(true);
    fetchCountries()
      .then((list) => { if (!cancelled) setCountries(list); })
      .catch(() => { /* leave dropdown empty if the API is down */ })
      .finally(() => { if (!cancelled) setIsCountriesLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // Compute the diff between the saved member and the current form so the
  // save call only carries fields the admin actually touched.
  const diff = useMemo<UpdateTeamMemberInput>(() => {
    const out: UpdateTeamMemberInput = {};
    if (form.name.trim() !== (initial.name ?? '').trim()) out.name = form.name.trim() || null;
    if (form.phone.trim() !== (initial.phone ?? '').trim()) out.phone = form.phone.trim() || null;
    if (!isOwner && form.role !== initial.role) out.role = form.role;
    if (form.address.trim() !== (initial.address ?? '').trim()) out.address = form.address.trim() || null;
    if (form.city.trim() !== (initial.city ?? '').trim()) out.city = form.city.trim() || null;
    if (form.postal_code.trim() !== (initial.postal_code ?? '').trim()) out.postal_code = form.postal_code.trim() || null;
    if ((form.country_id ?? null) !== (initial.country_id ?? null)) out.country_id = form.country_id ?? null;
    if (canSuspend && !isOwner && form.disabled !== initial.disabled) out.disabled = form.disabled;
    return out;
  }, [form, initial, isOwner, canSuspend]);

  const hasChanges = Object.keys(diff).length > 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!hasChanges || isSaving) return;
    setError(null);
    setIsSaving(true);
    try {
      await onSave(diff);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Edit member ${member.name || member.email}`}
        className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-gray-100 px-6 py-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[14px] font-bold text-gray-900 truncate">Edit member, {member.name || member.email}</h3>
            <p className="text-[11px] text-gray-500 mt-0.5 truncate">{member.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="Close"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5 flex-1">
          {/* Identity */}
          <section className="space-y-3">
            <h4 className="text-[11px] uppercase tracking-wider font-semibold text-gray-500">Identity</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS}>Full name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  className={INPUT_CLASS}
                  placeholder="e.g. Jane Doe"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Phone</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  className={INPUT_CLASS}
                  placeholder="+1 555 0123"
                />
              </div>
            </div>
          </section>

          {/* Role */}
          <section className="space-y-3">
            <h4 className="text-[11px] uppercase tracking-wider font-semibold text-gray-500">Role</h4>
            {isOwner ? (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-700">
                Owner role cannot be changed. Transfer ownership first if you need to demote this member.
              </div>
            ) : (
              <select
                value={form.role}
                onChange={(e) => setField('role', e.target.value)}
                className={INPUT_CLASS}
              >
                {assignableRoles.map((r) => {
                  const meta = roles.find((x) => x.name === r);
                  return <option key={r} value={r}>{meta?.label ?? r}</option>;
                })}
              </select>
            )}
            {!isOwner && (
              <p className="text-[11px] text-gray-500">
                {roles.find((r) => r.name === form.role)?.description || 'Pick a role to see what it can do.'}
              </p>
            )}
          </section>

          {/* Address */}
          <section className="space-y-3">
            <h4 className="text-[11px] uppercase tracking-wider font-semibold text-gray-500">Address</h4>
            <div>
              <label className={LABEL_CLASS}>Street address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setField('address', e.target.value)}
                className={INPUT_CLASS}
                placeholder="e.g. 123 Main St"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLASS}>City</label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setField('city', e.target.value)}
                  className={INPUT_CLASS}
                  placeholder="e.g. Springfield"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Postal code</label>
                <input
                  type="text"
                  value={form.postal_code}
                  onChange={(e) => setField('postal_code', e.target.value)}
                  className={INPUT_CLASS}
                  placeholder="12000"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Country</label>
                <select
                  value={form.country_id ?? ''}
                  onChange={(e) => setField('country_id', e.target.value ? Number(e.target.value) : null)}
                  className={INPUT_CLASS}
                  disabled={isCountriesLoading && countries.length === 0}
                >
                  <option value="">Select country…</option>
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji ? `${c.emoji} ${c.name}` : c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Access, only renders for callers who can suspend, and only for non-owners. */}
          {canSuspend && !isOwner && (
            <section className="space-y-3">
              <h4 className="text-[11px] uppercase tracking-wider font-semibold text-gray-500">Access</h4>
              <div className="flex items-start gap-3 rounded-lg border border-gray-200 px-3 py-2.5">
                <ToggleSwitch
                  checked={form.disabled}
                  onChange={(next) => setField('disabled', next)}
                  label="Disable this member's access"
                  className="mt-0.5"
                />
                <div>
                  <p className="text-[12px] font-semibold text-gray-900">Disable this member's access</p>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    They keep their account and history but can't act for this organization while disabled.
                    Re-enable any time.
                  </p>
                </div>
              </div>
            </section>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
              {error}
            </div>
          )}
        </form>

        <div className="border-t border-gray-100 px-6 py-3 flex items-center justify-end gap-2 bg-gray-50/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-[12px] font-semibold text-gray-600 hover:text-gray-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={(e) => { void handleSubmit(e); }}
            disabled={!hasChanges || isSaving}
            className="px-4 py-2 bg-[#2548AB] text-white text-[12px] font-semibold rounded-lg hover:bg-[#1e3d8f] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditMemberModal;
