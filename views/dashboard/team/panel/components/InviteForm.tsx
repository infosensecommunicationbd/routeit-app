import React from 'react';
import type { RoleSummary, StaffRole } from '../../../../../services/team';
import type { WorldCountry } from '../../../../../services/world';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { INPUT_CLASS, LABEL_CLASS } from '../constants';

interface InviteFormProps {
  inviteEmail: string;
  setInviteEmail: (v: string) => void;
  inviteRole: StaffRole;
  setInviteRole: (v: StaffRole) => void;
  isInviting: boolean;
  assignableRoles: StaffRole[];
  roles: RoleSummary[];
  showInviteDetails: boolean;
  setShowInviteDetails: (fn: (prev: boolean) => boolean) => void;
  inviteName: string;
  setInviteName: (v: string) => void;
  invitePhone: string;
  setInvitePhone: (v: string) => void;
  inviteAddress: string;
  setInviteAddress: (v: string) => void;
  inviteCity: string;
  setInviteCity: (v: string) => void;
  invitePostal: string;
  setInvitePostal: (v: string) => void;
  inviteCountryId: number | '';
  setInviteCountryId: (v: number | '') => void;
  countries: WorldCountry[];
  lastInviteLink: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

const InviteForm: React.FC<InviteFormProps> = ({
  inviteEmail,
  setInviteEmail,
  inviteRole,
  setInviteRole,
  isInviting,
  assignableRoles,
  roles,
  showInviteDetails,
  setShowInviteDetails,
  inviteName,
  setInviteName,
  invitePhone,
  setInvitePhone,
  inviteAddress,
  setInviteAddress,
  inviteCity,
  setInviteCity,
  invitePostal,
  setInvitePostal,
  inviteCountryId,
  setInviteCountryId,
  countries,
  lastInviteLink,
  onSubmit,
}) => (
  <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
    <div className="px-6 py-4 border-b border-gray-100">
      <h3 className="text-[14px] font-bold text-gray-900">Invite team member</h3>
      <p className="text-[11px] text-gray-500 mt-0.5">Generate a tokenized signup link to share with your teammate. Expires after 7 days.</p>
    </div>
    <form onSubmit={onSubmit} className="px-6 py-5 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr_auto] gap-3 items-end">
        <div>
          <label className={LABEL_CLASS}>Email<RequiredMark /></label>
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="teammate@company.com"
            className={INPUT_CLASS}
            required
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Role<RequiredMark /></label>
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value)}
            className={INPUT_CLASS}
            required
          >
            {assignableRoles.length === 0 && <option value="">Loading…</option>}
            {assignableRoles.map((r) => {
              const meta = roles.find((x) => x.name === r);
              return <option key={r} value={r}>{meta?.label ?? r}</option>;
            })}
          </select>
        </div>
        <button
          type="submit"
          disabled={isInviting || !inviteRole}
          className="px-4 py-2 bg-[#2548AB] text-white text-[12px] font-semibold rounded-lg hover:bg-[#1e3d8f] disabled:opacity-50"
        >
          {isInviting ? 'Creating…' : 'Create invite'}
        </button>
      </div>
      <p className="text-[11px] text-gray-500">
        {roles.find((r) => r.name === inviteRole)?.description || 'Pick a role to see what it can do.'}
      </p>

      {/* Optional pre-fill expander. Anything entered here is
          stashed on the invitation row and copied onto the new
          member's profile when they accept. */}
      <button
        type="button"
        onClick={() => setShowInviteDetails((prev) => !prev)}
        className="text-[11px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] flex items-center gap-1"
      >
        <svg
          className={`w-3 h-3 transition-transform ${showInviteDetails ? 'rotate-90' : ''}`}
          fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
        </svg>
        {showInviteDetails ? 'Hide details' : 'Add details (optional)'}
      </button>

      {showInviteDetails && (
        <div className="space-y-3 pt-1 border-t border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3">
            <div>
              <label className={LABEL_CLASS}>Name</label>
              <input
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="e.g. Jane Doe"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Phone</label>
              <input
                type="tel"
                value={invitePhone}
                onChange={(e) => setInvitePhone(e.target.value)}
                placeholder="+1 555 0123"
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Street address</label>
            <input
              type="text"
              value={inviteAddress}
              onChange={(e) => setInviteAddress(e.target.value)}
              placeholder="e.g. 123 Main St"
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLASS}>City</label>
              <input
                type="text"
                value={inviteCity}
                onChange={(e) => setInviteCity(e.target.value)}
                placeholder="e.g. Springfield"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Postal code</label>
              <input
                type="text"
                value={invitePostal}
                onChange={(e) => setInvitePostal(e.target.value)}
                placeholder="12000"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Country</label>
              <select
                value={inviteCountryId}
                onChange={(e) => setInviteCountryId(e.target.value ? Number(e.target.value) : '')}
                className={INPUT_CLASS}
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
        </div>
      )}

      {lastInviteLink && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800 break-all">
          Invite link (show once, copy now): {lastInviteLink}
        </div>
      )}
    </form>
  </div>
);

export default InviteForm;
