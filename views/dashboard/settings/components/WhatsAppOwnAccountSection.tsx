import React from 'react';
import {
  checkWhatsAppAccount,
  connectWhatsAppAccount,
  createWhatsAppTemplates,
  disconnectWhatsAppAccount,
  fetchWhatsAppAccount,
  saveWhatsAppTemplates,
  sendWhatsAppTest,
  type WhatsAppAccountReport,
  type WhatsAppAccountStatus,
  type WhatsAppTemplateState,
} from '../../../../services/whatsappAccount';
import { can } from '../../../../services/team';
import RequiredMark from '../../../../components/common/RequiredMark';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { IconCheck } from './Icons';

const INPUT =
  'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all';
const PRIMARY =
  'w-full py-2 text-[12px] font-medium rounded-lg bg-[#2548AB] text-white hover:bg-[#1a3278] shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
const SECONDARY =
  'w-full py-2 text-[12px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

/** What each template state reads as, and how loudly. */
const STATE: Record<WhatsAppTemplateState, { text: string; tone: 'good' | 'wait' | 'bad' | 'quiet' }> = {
  approved: { text: 'Approved', tone: 'good' },
  pending: { text: 'Waiting for Meta', tone: 'wait' },
  rejected: { text: 'Rejected by Meta', tone: 'bad' },
  paused: { text: 'Paused by Meta', tone: 'bad' },
  missing: { text: 'Not on your account', tone: 'bad' },
  wrong_language: { text: 'Wrong language', tone: 'bad' },
  wrong_variables: { text: 'Wrong variables', tone: 'bad' },
  malformed: { text: 'Has a typo', tone: 'bad' },
  off: { text: 'Off', tone: 'quiet' },
  unknown: { text: 'Not checked', tone: 'quiet' },
};
/** Meta's own price list. Linked, not copied: the prices are Meta's and change. */
const META_PRICING_URL = 'https://business.whatsapp.com/products/platform-pricing';

const TONE = {
  good: 'text-emerald-600',
  wait: 'text-amber-600',
  bad: 'text-red-600',
  quiet: 'text-gray-400',
} as const;

/**
 * Connect a store's OWN WhatsApp Business account. Its alerts leave from that
 * number, and it is the only way they are sent: Routeit provides no number.
 * Self-contained: loads and saves its own state and tells the parent only
 * that something changed.
 *
 * The steps to take with Meta are written out here, because that is where a
 * store gets stuck; the two error-prone ones — wording eight templates and
 * knowing whether Meta has approved them — are done and shown from this
 * screen. The access token is typed once; the server keeps it and never
 * sends it back.
 */
const WhatsAppOwnAccountSection: React.FC<{ onChange?: () => void; title?: string }> = ({
  onChange,
  title = 'Your WhatsApp Business number',
}) => {
  const [account, setAccount] = React.useState<WhatsAppAccountStatus | null>(null);
  const [report, setReport] = React.useState<WhatsAppAccountReport | null>(null);
  const [token, setToken] = React.useState('');
  const [phoneId, setPhoneId] = React.useState('');
  const [names, setNames] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);
  const [note, setNote] = React.useState('');
  const [showSteps, setShowSteps] = React.useState(true);
  const [testTo, setTestTo] = React.useState('');
  const [testEvent, setTestEvent] = React.useState('order_created');
  const [confirmDisconnect, setConfirmDisconnect] = React.useState(false);
  const canManage = can('notifications.manage');

  const apply = React.useCallback((next: WhatsAppAccountStatus) => {
    setAccount(next);
    setNames(Object.fromEntries(next.templates.map((t) => [t.event, t.template])));
    if (next.report !== undefined) setReport(next.report ?? null);
    if (!next.connected) setReport(null);
  }, []);

  /** Run one action: its own sentence on success, the server's reason on failure. */
  const run = React.useCallback(async (
    action: () => Promise<{ status: WhatsAppAccountStatus; message: string }>,
    failure: string,
    done?: (result: { status: WhatsAppAccountStatus; message: string }) => string,
  ) => {
    setBusy(true);
    setNote('');
    try {
      const result = await action();
      apply(result.status);
      setNote(done ? done(result) : result.message);
      return result;
    } catch (e) {
      setNote(e instanceof Error && e.message ? e.message : failure);
      return null;
    } finally {
      setBusy(false);
    }
  }, [apply]);

  React.useEffect(() => {
    let cancelled = false;
    fetchWhatsAppAccount()
      .then(async ({ status }) => {
        if (cancelled) return;
        apply(status);
        // Connected: ask Meta how it stands straight away, so a blocked
        // account or an unapproved template is seen without pressing anything.
        if (status.connected && canManage) {
          try {
            const checked = await checkWhatsAppAccount();
            if (!cancelled) apply(checked.status);
          } catch (e) {
            // A token that was replaced or lost its access stops every alert,
            // so say why now rather than when somebody presses a button.
            if (!cancelled) setNote(e instanceof Error && e.message ? e.message : 'Could not check this account with Meta.');
          }
        }
      })
      .catch(() => {
        // Leave null — the section stays hidden when the state can't be loaded.
      });
    return () => { cancelled = true; };
  }, [apply, canManage]);

  if (!account) return null;

  const connect = (e: React.FormEvent) => {
    e.preventDefault();
    void (async () => {
      const result = await run(
        () => connectWhatsAppAccount(token.trim(), phoneId.trim()),
        'Could not connect the account',
        () => 'Connected. Next, create the message templates below.',
      );
      if (!result) return;
      setToken('');
      setPhoneId('');
      onChange?.();
      await run(() => checkWhatsAppAccount(), 'Could not check with Meta', () => 'Connected. Next, create the message templates below.');
    })();
  };

  const check = () => void run(() => checkWhatsAppAccount(), 'Could not check with Meta');

  const namesDirty = account.templates.some((t) => (names[t.event] ?? '') !== t.template);
  const saveNames = () => void (async () => {
    const saved = await run(() => saveWhatsAppTemplates(names), 'Could not save the names');
    if (saved) await run(() => checkWhatsAppAccount(), 'Could not check with Meta', () => 'Template names saved');
  })();

  const createTemplates = () => void (async () => {
    const result = await run(() => createWhatsAppTemplates(), 'Could not create the templates', ({ status, message }) =>
      (status.failed?.length ?? 0) > 0
        ? `${message}. ${status.failed!.map((f) => `${f.template}: ${f.reason}`).join(' ')}`
        : message);
    if (result) {
      const checked = await checkWhatsAppAccount().catch(() => null);
      if (checked) apply(checked.status);
    }
  })();

  const sendTest = (e: React.FormEvent) => {
    e.preventDefault();
    void run(() => sendWhatsAppTest(testTo.trim(), testEvent), 'Could not send the test message');
  };

  const disconnect = () => void (async () => {
    const result = await run(() => disconnectWhatsAppAccount(), 'Could not disconnect', () => 'WhatsApp account disconnected');
    if (result) onChange?.();
  })();

  const stateOf = (event: string) => report?.templates.find((t) => t.event === event) ?? null;
  const anyMissing = !!report && report.templates.some((t) => t.state === 'missing');
  const anyApproved = !!report && report.templates.some((t) => t.state === 'approved');

  return (
    <div>
      <p className="text-[12px] font-semibold text-gray-900">{title}</p>
      <p className="text-[11px] text-gray-500 mt-0.5 mb-3">
        Your alerts are sent from your own WhatsApp Business number. You set it up once with Meta, the company that
        runs WhatsApp, and Meta bills you for the messages.
      </p>

      <div data-no-sentence-case="true" className="mb-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2">
        <p className="text-[11px] font-semibold text-gray-700">What it costs</p>
        <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[11px] leading-relaxed text-gray-600">
          <li>Meta charges no monthly fee. You pay Meta for each alert that is delivered.</li>
          <li>The price depends on the country of the phone that receives the alert.</li>
          <li>
            Routeit's alerts are utility messages, the kind Meta prices for order, delivery and payment updates. They
            cost far less than marketing messages.
          </li>
          <li>You are not charged for a message that is not delivered.</li>
        </ul>
        <p className="mt-1.5 text-[11px] leading-relaxed text-gray-600">
          Meta sets these prices and can change them.{' '}
          <a
            href={META_PRICING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#2548AB] underline underline-offset-2 hover:text-[#1a3278]"
          >
            See Meta's current prices
          </a>
        </p>
      </div>

      {account.connected ? (
        <>
          <p className="text-[11px] text-emerald-600 mb-3 flex items-center gap-1">
            <IconCheck className="w-3.5 h-3.5" />
            <span data-no-sentence-case="true">
              Connected as {account.display_phone_number || 'your number'}
              {account.verified_name ? ` (${account.verified_name})` : ''}
            </span>
          </p>

          {report && report.can_send !== 'available' && report.can_send !== 'unknown' && (
            <div className={`mb-3 rounded-lg border px-3 py-2 ${report.can_send === 'blocked' ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50'}`}>
              <p className={`text-[11px] font-semibold ${report.can_send === 'blocked' ? 'text-red-800' : 'text-amber-900'}`}>
                {report.can_send === 'blocked'
                  ? 'Meta is not letting this account send messages right now.'
                  : 'Meta is limiting how many messages this account can send.'}
              </p>
              {report.problems.length > 0 && (
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {report.problems.map((problem) => (
                    <li key={problem} data-no-sentence-case="true" className="text-[11px] leading-relaxed text-gray-700">{problem}</li>
                  ))}
                </ul>
              )}
              <p data-no-sentence-case="true" className="mt-1 text-[10px] text-gray-500">Fix these in WhatsApp Manager, then press Check with Meta.</p>
            </div>
          )}

          <div className="mb-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2">
            <p className="text-[11px] font-semibold text-gray-700">Message templates</p>
            <p className="mt-0.5 mb-2 text-[10px] leading-relaxed text-gray-500">
              WhatsApp only lets a business start a conversation with a template Meta has approved, one for each alert.
              An alert is sent once its template shows Approved. Empty a name to switch that alert off on WhatsApp.
            </p>
            <ul className="space-y-2">
              {account.templates.map((t) => {
                const current = stateOf(t.event);
                const state = current && (names[t.event] ?? '') === current.template ? current.state : 'unknown';
                return (
                  <li key={t.event}>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor={`wa-template-${t.event}`} className="text-[11px] font-medium text-gray-700">{t.label}</label>
                      <span className={`text-[10px] font-semibold ${TONE[STATE[state].tone]}`}>{STATE[state].text}</span>
                    </div>
                    <input
                      id={`wa-template-${t.event}`}
                      type="text"
                      value={names[t.event] ?? ''}
                      onChange={(e) => setNames((prev) => ({ ...prev, [t.event]: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))}
                      disabled={!canManage || busy}
                      spellCheck={false}
                      autoComplete="off"
                      data-no-sentence-case="true"
                      className={`${INPUT} mt-1 font-mono disabled:opacity-60`}
                    />
                    {current?.detail && state !== 'unknown' && (
                      <p data-no-sentence-case="true" className="mt-0.5 text-[10px] leading-tight text-red-600">{current.detail}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {canManage && (
            <div className="flex flex-col gap-2">
              {namesDirty && (
                <button type="button" onClick={saveNames} disabled={busy} className={PRIMARY}>Save names</button>
              )}
              {anyMissing && !namesDirty && (
                <button type="button" onClick={createTemplates} disabled={busy} className={PRIMARY}>
                  {busy ? 'Working…' : 'Create missing templates'}
                </button>
              )}
              <button type="button" onClick={check} disabled={busy} className={SECONDARY}>
                {busy ? 'Working…' : 'Check with Meta'}
              </button>
            </div>
          )}

          {canManage && (
            <form onSubmit={sendTest} className="mt-3 rounded-lg border border-gray-100 px-3 py-2">
              <p className="text-[11px] font-semibold text-gray-700 mb-1">Send a test message</p>
              {!anyApproved && (
                <p className="mb-2 text-[10px] leading-relaxed text-gray-500">A test only arrives once at least one template is approved.</p>
              )}
              <label htmlFor="wa-test-to" className="block text-[11px] font-medium text-gray-700 mb-1">Send to<RequiredMark /></label>
              <input
                id="wa-test-to"
                type="tel"
                required
                value={testTo}
                onChange={(e) => setTestTo(e.target.value)}
                placeholder="+1 555 123 4567"
                className={INPUT}
              />
              <label htmlFor="wa-test-event" className="block text-[11px] font-medium text-gray-700 mt-2 mb-1">Alert</label>
              <select id="wa-test-event" value={testEvent} onChange={(e) => setTestEvent(e.target.value)} className={INPUT}>
                {account.templates.map((t) => (
                  <option key={t.event} value={t.event}>{t.label}</option>
                ))}
              </select>
              <button type="submit" disabled={busy || testTo.trim() === ''} className={`${SECONDARY} mt-2`}>
                Send test message
              </button>
            </form>
          )}

          {canManage && (
            <button type="button" onClick={() => setConfirmDisconnect(true)} disabled={busy} className={`${SECONDARY} mt-2`}>
              Disconnect my number
            </button>
          )}
        </>
      ) : !canManage ? (
        <p className="text-[11px] text-gray-500">Ask the account owner to connect it.</p>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setShowSteps((open) => !open)}
            aria-expanded={showSteps}
            className="mb-2 text-[11px] font-semibold text-[#2548AB] hover:text-[#1a3278]"
          >
            {showSteps ? 'Hide the steps' : 'Show the steps'}
          </button>

          {showSteps && (
            <div data-no-sentence-case="true" className="mb-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2">
              <p className="text-[11px] font-semibold text-gray-700">Before you start, have these ready</p>
              <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[11px] leading-relaxed text-gray-600">
                <li>A phone number for your business that is not in use in the WhatsApp app. Alerts are sent from it.</li>
                <li>A different phone that has WhatsApp, to receive the alerts.</li>
                <li>A payment card, for Meta's charges.</li>
                <li>About half an hour. Meta then reviews your message templates, usually within minutes.</li>
              </ul>
            </div>
          )}

          {showSteps && (
            <ol data-no-sentence-case="true" className="list-decimal pl-4 mb-3 space-y-1.5 text-[11px] leading-relaxed text-gray-600">
              <li>
                Go to <span className="font-medium text-gray-800">business.facebook.com</span> and create a Meta Business
                account for your store, or open the one you have.
              </li>
              <li>
                Go to <span className="font-medium text-gray-800">developers.facebook.com</span>, choose My apps, then
                Create app. Pick the Business type, then add the WhatsApp product to the app.
              </li>
              <li>
                In the app, open WhatsApp, then API setup. Add your own phone number and confirm it with the code Meta
                sends. The number must not already be in use in the WhatsApp or WhatsApp Business app on a phone.
              </li>
              <li>
                On the same page, copy the <span className="font-medium text-gray-800">Phone number ID</span>. It is a
                long number, not the phone number itself.
              </li>
              <li>
                In Meta Business settings, open Users, then System users. Add a system user with the Admin role and
                assign it your app and your WhatsApp account with full control.
              </li>
              <li>
                Press Generate token for that system user. Choose your app, set the token to never expire, and tick{' '}
                <span className="font-mono text-gray-800">whatsapp_business_messaging</span> and{' '}
                <span className="font-mono text-gray-800">whatsapp_business_management</span>. Copy the token and keep
                it private.
              </li>
              <li>
                In WhatsApp Manager, add a payment method. Meta charges for the messages a business starts, and blocks
                them until a payment method is in place.
              </li>
              <li>Paste the token and the phone number ID below and press Connect.</li>
              <li>
                Press Create missing templates. Routeit writes the eight alert templates on your account for you. Meta
                reviews them, usually within minutes, sometimes up to a day.
              </li>
              <li>When a template shows Approved, send yourself a test message from this screen.</li>
            </ol>
          )}

          <form onSubmit={connect}>
            <label htmlFor="wa-access-token" className="block text-[11px] font-semibold text-gray-700 mb-1 tracking-wide">
              Access token<RequiredMark />
            </label>
            <input
              id="wa-access-token"
              type="password"
              required
              autoComplete="off"
              spellCheck={false}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="EAA…"
              className={INPUT}
            />
            <p className="text-[10px] text-gray-400 mt-1 leading-tight">Stored encrypted and never shown again.</p>
            <label htmlFor="wa-phone-number-id" className="block text-[11px] font-semibold text-gray-700 mt-3 mb-1 tracking-wide">
              Phone number ID<RequiredMark />
            </label>
            <input
              id="wa-phone-number-id"
              type="text"
              inputMode="numeric"
              required
              autoComplete="off"
              value={phoneId}
              onChange={(e) => setPhoneId(e.target.value.replace(/\D/g, ''))}
              placeholder="123456789012345"
              className={INPUT}
            />
            <button type="submit" disabled={busy || token.trim() === '' || phoneId.trim() === ''} className={`${PRIMARY} mt-3`}>
              {busy ? 'Checking with Meta…' : 'Connect'}
            </button>
          </form>
        </>
      )}

      {note && <p data-no-sentence-case="true" className="text-[11px] text-gray-600 mt-3 leading-relaxed" role="status">{note}</p>}

      <ConfirmDialog
        open={confirmDisconnect}
        title="Disconnect your WhatsApp number?"
        message="WhatsApp alerts stop until a number is connected again. The token is removed here; your templates stay on your Meta account."
        confirmLabel="Disconnect"
        variant="danger"
        onConfirm={() => { setConfirmDisconnect(false); disconnect(); }}
        onCancel={() => setConfirmDisconnect(false)}
      />
    </div>
  );
};

export default WhatsAppOwnAccountSection;
