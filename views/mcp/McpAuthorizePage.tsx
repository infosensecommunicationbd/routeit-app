import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getAuthSession, hasSsoCookie, trySsoExchange } from '../../services/auth';
import { detectDomain } from '../../services/tenant';
import { issueMcpOauthCode } from '../../services/settings';

/**
 * OAuth consent page for the MCP server ("sign in and approve"). An AI
 * assistant (Claude, ChatGPT, …) sends the merchant here with the standard
 * authorization-request params; the merchant approves and we redirect back
 * to the assistant with a single-use code. The heavy lifting (client
 * validation, PKCE, token exchange) happens server-side.
 */

/** Best-effort client name from the signed client_id blob (display only —
 *  the server re-validates the real thing). */
function clientNameFromId(clientId: string): string {
  try {
    const blob = clientId.split('.')[0] ?? '';
    const json = JSON.parse(atob(blob.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof json?.n === 'string' && json.n ? json.n : 'AI assistant';
  } catch {
    return 'AI assistant';
  }
}

/**
 * Shared consent-screen shell: soft brand-tinted backdrop, a centered card
 * opening with the client ↔ Routeit "handshake" (pulsing connector dots —
 * stilled under prefers-reduced-motion), and a trust line under the card.
 */
const ConsentShell: React.FC<{ clientName: string; children: React.ReactNode }> = ({ clientName, children }) => (
  <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 p-4">
    {/* Backdrop wash — two soft brand glows, no hard shapes. */}
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute -top-32 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-[#2548AB]/[0.07] blur-3xl" />
      <div className="absolute -bottom-40 left-1/4 h-80 w-96 rounded-full bg-violet-400/[0.08] blur-3xl" />
    </div>

    <div className="relative w-full max-w-md">
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/[0.06]">
        {/* Handshake header */}
        <div className="border-b border-slate-100 bg-slate-50/60 px-7 pb-5 pt-7">
          <div className="flex items-center justify-center gap-3">
            <div className="flex flex-col items-center gap-1.5">
              <span data-no-sentence-case="true" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-violet-700 text-[18px] font-bold text-white shadow-md shadow-violet-500/25">
                {clientName.charAt(0).toUpperCase() || 'A'}
              </span>
              <span data-no-sentence-case="true" className="max-w-[7rem] truncate text-[10px] font-semibold tracking-wide text-slate-500">{clientName}</span>
            </div>
            <div className="mb-5 flex items-center gap-1.5" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2548AB]/50 motion-reduce:animate-none"
                  style={{ animationDelay: `${i * 220}ms` }}
                />
              ))}
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm">
                <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" /></svg>
              </span>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2548AB]/50 motion-reduce:animate-none"
                  style={{ animationDelay: `${(i + 3) * 220}ms` }}
                />
              ))}
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <span data-no-sentence-case="true" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2548AB] to-[#1a3278] text-[18px] font-bold text-white shadow-md shadow-[#2548AB]/25">
                R
              </span>
              <span data-no-sentence-case="true" className="text-[10px] font-semibold tracking-wide text-slate-500">Routeit</span>
            </div>
          </div>
        </div>

        <div className="px-7 py-6">{children}</div>
      </div>

      {/* Trust line */}
      <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
        <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
        Secure connection — you can revoke access anytime in settings
      </p>
    </div>
  </div>
);

const McpAuthorizePage: React.FC = () => {
  const [params] = useSearchParams();
  const clientId = params.get('client_id') ?? '';
  const redirectUri = params.get('redirect_uri') ?? '';
  const state = params.get('state') ?? '';
  const codeChallenge = params.get('code_challenge') ?? '';
  const codeChallengeMethod = params.get('code_challenge_method') ?? 'S256';
  const scope = params.get('scope') ?? 'mcp';

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tenants, setTenants] = useState<Array<{ id: string; name: string }> | null>(null);
  const [chosenTenant, setChosenTenant] = useState<string | null>(null);
  // Re-checked on "I've signed in" so a login in another tab is picked up.
  const [session, setSession] = useState(() => getAuthSession());
  const [checkingSession, setCheckingSession] = useState(false);
  const [sessionHint, setSessionHint] = useState('');

  /** Look for a session on THIS origin; if none, try the cross-subdomain SSO
   *  cookie (a merchant signed in on their subdomain lands here on the apex
   *  domain, where localStorage isn't shared — the cookie bridges it). */
  const refreshSession = async (): Promise<boolean> => {
    setCheckingSession(true);
    setSessionHint('');
    try {
      let s = getAuthSession();
      if (!s && hasSsoCookie()) {
        const domain = detectDomain();
        await trySsoExchange(domain.isTenantDomain ? 'tenant' : 'platform', domain.isTenantDomain ? domain.fullHost : undefined);
        s = getAuthSession();
      }
      setSession(s);
      if (!s) {
        setSessionHint("Still not seeing a signed-in session in this browser. Use “Open sign in”, finish signing in there, then press continue again.");
      }
      return !!s;
    } finally {
      setCheckingSession(false);
    }
  };

  // Silent first attempt — most merchants arrive already signed in somewhere
  // on Routeit, so the page should just show the Approve card.
  useEffect(() => {
    if (!session) void refreshSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clientName = useMemo(() => clientNameFromId(clientId), [clientId]);
  const paramsValid = clientId !== '' && redirectUri !== '' && codeChallenge !== '' && codeChallengeMethod === 'S256';

  const redirectBack = (query: Record<string, string>) => {
    const url = new URL(redirectUri);
    for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
    if (state) url.searchParams.set('state', state);
    window.location.replace(url.toString());
  };

  const approve = async (tenantId?: string) => {
    setBusy(true);
    setError('');
    try {
      const result = await issueMcpOauthCode({
        client_id: clientId,
        redirect_uri: redirectUri,
        code_challenge: codeChallenge,
        code_challenge_method: codeChallengeMethod,
        scope,
        ...(tenantId ? { tenant_id: tenantId } : {}),
      });
      if (result.kind === 'choose_tenant') {
        setTenants(result.tenants);
        setChosenTenant(result.tenants[0]?.id ?? null);
        setBusy(false);
        return;
      }
      redirectBack({ code: result.code });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not authorize the connection.');
      setBusy(false);
    }
  };

  if (!paramsValid) {
    return (
      <ConsentShell clientName={clientName}>
        <h1 className="text-center text-[17px] font-semibold text-slate-900">Connection request is incomplete</h1>
        <p className="mt-2 text-center text-[13px] leading-relaxed text-slate-600">
          This page is opened by an AI assistant connecting to your Routeit data. Start the connection from your assistant instead of opening this link directly.
        </p>
      </ConsentShell>
    );
  }

  if (!session) {
    return (
      <ConsentShell clientName={clientName}>
        <h1 className="text-center text-[17px] font-semibold text-slate-900">Sign in to continue</h1>
        <p data-no-sentence-case="true" className="mt-2 text-center text-[13px] leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-900">{clientName}</span> wants to connect to your Routeit business data. Sign in with your merchant account to review the request.
        </p>
        <div className="mt-6 space-y-2.5">
          <a
            href="/login"
            target="_blank"
            rel="noopener"
            className="flex w-full items-center justify-center rounded-xl bg-[#2548AB] px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1a3278]"
          >
            Open sign in
          </a>
          <button
            onClick={() => void refreshSession()}
            disabled={checkingSession}
            className="flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {checkingSession ? 'Checking…' : "I've signed in — continue"}
          </button>
        </div>
        {sessionHint && (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] font-medium leading-relaxed text-amber-800">
            {sessionHint}
          </p>
        )}
      </ConsentShell>
    );
  }

  const PERMISSIONS = [
    { label: 'Read orders, deliveries, and their statuses', d: 'M9 12h6m-6 4h6M9 8h6m-8.25 12h10.5A2.25 2.25 0 0019.5 17.75V6.25A2.25 2.25 0 0017.25 4H6.75A2.25 2.25 0 004.5 6.25v11.5A2.25 2.25 0 006.75 20z' },
    { label: 'Read drivers, customers, and business stats', d: 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0z' },
    { label: 'Use the tools listed in Settings → Integrations', d: 'M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085' },
  ];

  return (
    <ConsentShell clientName={clientName}>
      <h1 className="text-center text-[17px] font-semibold text-slate-900">Approve connection</h1>
      <p data-no-sentence-case="true" className="mt-1.5 text-center text-[13px] leading-relaxed text-slate-600">
        <span className="font-semibold text-slate-900">{clientName}</span> is asking to access your business data through the Routeit MCP server.
      </p>

      <ul className="mt-5 space-y-2">
        {PERMISSIONS.map((p) => (
          <li key={p.label} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#2548AB] shadow-sm">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d={p.d} /></svg>
            </span>
            <span className="text-[12px] font-medium text-slate-700">{p.label}</span>
          </li>
        ))}
      </ul>

      {tenants && (
        <div className="mt-5">
          <p className="mb-1.5 text-[12px] font-semibold text-slate-800">Which workspace should it access?</p>
          <div className="space-y-1.5">
            {tenants.map((t) => (
              <label key={t.id} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12px] font-medium transition-colors ${
                chosenTenant === t.id ? 'border-[#2548AB]/40 bg-[#2548AB]/5 text-slate-900' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}>
                <input
                  type="radio"
                  name="mcp-tenant"
                  className="accent-[#2548AB]"
                  checked={chosenTenant === t.id}
                  onChange={() => setChosenTenant(t.id)}
                />
                <span data-no-sentence-case="true">{t.name}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] font-medium text-red-700">{error}</p>
      )}

      <div className="mt-6 flex items-center gap-2.5">
        <button
          onClick={() => redirectBack({ error: 'access_denied' })}
          disabled={busy}
          className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          Deny
        </button>
        <button
          onClick={() => approve(tenants ? chosenTenant ?? undefined : undefined)}
          disabled={busy || (tenants !== null && !chosenTenant)}
          className="flex-1 rounded-xl bg-[#2548AB] px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1a3278] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? 'Approving…' : 'Approve'}
        </button>
      </div>
      <p data-no-sentence-case="true" className="mt-3 text-center text-[11px] text-slate-400">
        Signed in as {session.user?.email ?? session.user?.name ?? 'merchant'}
      </p>
    </ConsentShell>
  );
};

export default McpAuthorizePage;
