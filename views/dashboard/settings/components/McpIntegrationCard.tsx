import React from 'react';
import {
  fetchMcpStatus,
  updateMcpEnabled,
  updateMcpAccess,
  generateMcpKey,
  revokeMcpKey,
  revokeMcpOauthConnections,
  type McpStatus,
} from '../../../../services/settings';
import { formatMerchantDateTime, parseServerDate } from '../../../../utils/date';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import ConnectionStatusBadge from '../../../../components/common/ConnectionStatusBadge';
import CollapseChevron from '../../../../components/common/CollapseChevron';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import McpAccessMode from './McpAccessMode';
import McpToolList from './McpToolList';

/** Sparkle mark for the AI card — local to this card, matches the outline set. */
const IconSparkle: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
  </svg>
);

const CopyButton: React.FC<{ value: string }> = ({ value }) => {
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch { /* clipboard unavailable */ }
      }}
      className="shrink-0 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors"
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
};

/** One-time secret reveal: shown only right after generation, never again. */
const SecretReveal: React.FC<{ rows: Array<{ label: string; value: string }>; onDismiss: () => void }> = ({ rows, onDismiss }) => (
  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
    <p className="text-[11px] font-semibold text-amber-800">Copy these now — they are shown only once</p>
    {rows.map(({ label, value }) => (
      <div key={label}>
        <p className="text-[10px] font-semibold text-amber-700 tracking-wide">{label}</p>
        <div className="flex items-center gap-2 mt-0.5">
          <code className="flex-1 text-[11px] bg-white border border-amber-200 rounded px-2 py-1.5 break-all select-all">{value}</code>
          <CopyButton value={value} />
        </div>
      </div>
    ))}
    <button type="button" onClick={onDismiss} className="text-[11px] font-medium text-amber-700 hover:underline">Done, I saved them</button>
  </div>
);

/**
 * MCP connect card — lets the merchant plug Claude, ChatGPT, or any MCP
 * client into their Routeit data. Two credential types (API key + secret, or
 * an account authentication token), each generated / rotated / revoked here;
 * secrets appear exactly once. The tool list mirrors the live server, so
 * Refresh picks up newly added tools automatically.
 */
const McpIntegrationCard: React.FC = () => {
  const [status, setStatus] = React.useState<McpStatus | null>(null);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState('');
  const [note, setNote] = React.useState('');
  const [keyReveal, setKeyReveal] = React.useState<{ key_id: string; secret: string; bearer: string } | null>(null);
  // Pending mutation awaiting the user's confirmation — the access toggle,
  // OAuth disconnect-all, and key revoke all cut assistants off, so none of
  // them fire on a stray click.
  const [pendingAction, setPendingAction] = React.useState<
    | { kind: 'toggle-enabled'; next: boolean }
    | { kind: 'oauth-revoke' }
    | { kind: 'key-revoke' }
    | { kind: 'allow-changes' }
    | null
  >(null);

  const load = React.useCallback(async () => {
    try {
      setStatus(await fetchMcpStatus());
    } catch {
      // Card hides until the endpoint is reachable.
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  if (!status) return null;

  const oauthConnections = status.oauth?.connections ?? 0;
  // An API that predates the choice only ever let assistants read.
  const access = status.access === 'write' ? 'write' : 'read';
  // "Connected" means an assistant actually connected — an approved OAuth
  // connection, or a manual credential that has really been used against the
  // server (last_used_at is stamped on every authenticated MCP request).
  // Merely generating a key is NOT a connection.
  const connected = status.enabled && (
    oauthConnections > 0 ||
    ((!!status.api_key || !!status.auth_token) && !!status.last_used_at)
  );

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setNote('');
    try {
      await fn();
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setBusy('');
    }
  };

  // Copy for the shared ConfirmDialog, derived from whichever action is
  // pending. Turning access on is the only primary-variant confirm.
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    switch (pendingAction.kind) {
      case 'toggle-enabled':
        return pendingAction.next
          ? {
              title: 'Turn on MCP access?',
              message: 'AI assistants with valid credentials can connect to your Routeit data again.',
              confirmLabel: 'Turn on',
              variant: 'primary' as const,
            }
          : {
              title: 'Turn off MCP access?',
              message: 'All connected AI assistants lose access to your data immediately. Your credentials stay saved.',
              confirmLabel: 'Turn off',
              variant: 'danger' as const,
            };
      case 'oauth-revoke':
        return {
          title: 'Disconnect all assistants?',
          message: 'Every assistant connected by sign-in loses access immediately and must sign in and be approved again.',
          confirmLabel: 'Disconnect all',
          variant: 'danger' as const,
        };
      case 'key-revoke':
        return {
          title: 'Revoke the MCP API key?',
          message: "Connected AI assistants using this key lose access immediately. This can't be undone.",
          confirmLabel: 'Revoke key',
          variant: 'danger' as const,
        };
      case 'allow-changes':
        return {
          title: 'Let assistants make changes?',
          message:
            'Every connected AI assistant will be able to place, edit and cancel orders, assign drivers, move orders forward, add and edit customers, send messages to drivers and customers, and change alert settings. Refunds, payouts, deleting, staff and credentials stay in Routeit only. You can switch back to read only at any time.',
          confirmLabel: 'Allow changes',
          variant: 'primary' as const,
        };
    }
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'toggle-enabled':
        void run('enable', async () => setStatus(await updateMcpEnabled(action.next)));
        break;
      case 'oauth-revoke':
        void run('oauth-revoke', async () => setStatus(await revokeMcpOauthConnections()));
        break;
      case 'key-revoke':
        void run('key-revoke', async () => { setStatus(await revokeMcpKey()); setKeyReveal(null); });
        break;
      case 'allow-changes':
        void run('access', async () => setStatus(await updateMcpAccess('write')));
        break;
    }
  };

  return (
    <div className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all ${connected ? 'border-gray-200' : 'border-dashed border-gray-300'}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 p-5 text-left hover:bg-gray-50/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/30"
      >
        <span className="w-9 h-9 rounded-lg bg-violet-50 flex items-center justify-center shrink-0 text-violet-600"><IconSparkle /></span>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold text-gray-900">MCP server</p>
          <p className="text-[11px] text-gray-500 mt-0.5 truncate">Connect Claude, ChatGPT and other AI assistants to your data</p>
        </div>
        <ConnectionStatusBadge connected={connected} />
        <CollapseChevron open={open} />
      </button>

      {open && (
        <div className="px-5 pb-5 border-t border-gray-100 space-y-4">
          <div className="flex items-center justify-between pt-4">
            <span className="text-[12px] font-medium text-gray-700">Enable MCP access</span>
            <ToggleSwitch
              checked={status.enabled}
              onChange={(v) => setPendingAction({ kind: 'toggle-enabled', next: v })}
              label="Enable MCP access"
            />
          </div>

          {/* Server URL */}
          <div>
            <p className="text-[11px] font-semibold text-gray-700 tracking-wide mb-1">Server URL</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-[11px] bg-gray-50 border border-gray-200 rounded px-2 py-1.5 break-all select-all">{status.server_url}</code>
              <CopyButton value={status.server_url} />
            </div>
            <p className="text-[10px] text-gray-400 mt-1">Add this as a remote MCP server in your AI assistant, then connect with one of the two options below.</p>
          </div>

          {/* Option 1: OAuth — sign in and approve */}
          <div className="rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/[0.03] p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[12px] font-medium text-gray-800">
                  Sign in and approve
                  <span className="ml-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">Recommended</span>
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {oauthConnections > 0
                    ? `${oauthConnections} assistant${oauthConnections !== 1 ? 's' : ''} connected.`
                    : 'No keys to copy — just paste the server URL in your assistant.'}
                </p>
              </div>
              {oauthConnections > 0 && (
                <button
                  type="button"
                  disabled={busy !== ''}
                  onClick={() => setPendingAction({ kind: 'oauth-revoke' })}
                  className="shrink-0 px-3 py-1.5 text-[11px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  Disconnect all
                </button>
              )}
            </div>
            <ol className="mt-2 space-y-1 text-[11px] text-gray-600 list-decimal pl-4">
              <li>In your AI assistant, add the server URL above as a remote MCP server.</li>
              <li>Choose sign in when the assistant asks — a Routeit page opens.</li>
              <li>Sign in with your merchant account and press Approve. Done.</li>
            </ol>
          </div>

          {/* Option 2: API key + secret */}
          <div className="rounded-lg border border-gray-100 p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-gray-800">API key and secret</p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {status.api_key ? (
                    <>Key <span className="font-mono">{status.api_key.key_id}</span> · secret ending <span className="font-mono">{status.api_key.last4}</span></>
                  ) : 'For assistants that can\'t sign in — paste the bearer token manually'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy !== ''}
                  onClick={() => run('key', async () => {
                    const k = await generateMcpKey();
                    setKeyReveal(k);
                    await load();
                  })}
                  className="px-3 py-1.5 text-[11px] font-medium rounded-lg bg-[#2548AB] text-white hover:bg-[#1a3278] transition-colors disabled:opacity-50"
                >
                  {status.api_key ? 'Rotate' : 'Generate'}
                </button>
                {status.api_key && (
                  <button
                    type="button"
                    disabled={busy !== ''}
                    onClick={() => setPendingAction({ kind: 'key-revoke' })}
                    className="px-3 py-1.5 text-[11px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Revoke
                  </button>
                )}
              </div>
            </div>
            {keyReveal && (
              <div className="mt-3">
                <SecretReveal
                  rows={[
                    { label: 'API key', value: keyReveal.key_id },
                    { label: 'Secret key', value: keyReveal.secret },
                    { label: 'Bearer token (key.secret — paste this in your AI client)', value: keyReveal.bearer },
                  ]}
                  onDismiss={() => setKeyReveal(null)}
                />
              </div>
            )}
          </div>

          {/* Read only, or read and change. Allowing changes is confirmed first. */}
          <McpAccessMode
            access={access}
            disabled={busy !== ''}
            onChoose={(next) => {
              if (next === 'write') setPendingAction({ kind: 'allow-changes' });
              else void run('access', async () => setStatus(await updateMcpAccess('read')));
            }}
          />

          {/* Tools — mirrors the live server registry */}
          <McpToolList
            tools={status.tools}
            canChange={access === 'write'}
            refreshing={busy === 'refresh'}
            refreshDisabled={busy !== ''}
            onRefresh={() => run('refresh', load)}
          />

          {status.last_used_at && (
            <p className="text-[11px] text-gray-500">Last used: {formatMerchantDateTime(parseServerDate(status.last_used_at))}</p>
          )}
          {note && <p className="text-[11px] text-red-600">{note}</p>}
        </div>
      )}

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        confirmLabel={pendingCopy?.confirmLabel}
        variant={pendingCopy?.variant}
        onConfirm={runPendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};

export default McpIntegrationCard;
