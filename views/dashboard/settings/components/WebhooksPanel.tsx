import React, { useCallback, useEffect, useState } from 'react';
import RequiredMark from '../../../../components/common/RequiredMark';
import {
  createWebhook,
  deleteWebhook,
  fetchWebhookDeliveries,
  fetchWebhooks,
  resendWebhookDelivery,
  rotateWebhookSecret,
  sendTestWebhook,
  updateWebhook,
  type WebhookDelivery,
  type WebhookEndpoint,
  type WebhookEventDefinition,
} from '../../../../services/webhooks';
import WebhookNotes from './WebhookNotes';

/**
 * Merchant settings → Integrations → Webhooks.
 *
 * ## The secret is shown once
 *
 * It is stored encrypted and there is no endpoint that reads it back, so the
 * banner after create and after rotate is the only chance the merchant gets.
 * That is deliberate — a secret support can read off a screen is not a secret
 * — but it means this panel has to be emphatic about copying it.
 */

const isHttps = (address: string): boolean => /^https:\/\//i.test(address.trim());

const statusChip: Record<string, string> = {
  delivered: 'bg-emerald-50 text-emerald-700',
  pending: 'bg-amber-50 text-amber-700',
  failed: 'bg-rose-50 text-rose-700',
};

interface Props {
  /** The Integrations tab owns the toast strip; this panel reports through it
   *  rather than raising its own, so notices stack in one place. */
  postToast: (message: string, kind?: 'success' | 'error') => void;
}

const WebhooksPanel: React.FC<Props> = ({ postToast }) => {
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([]);
  const [events, setEvents] = useState<WebhookEventDefinition[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loading, setLoading] = useState(true);
  // Null when webhooks are not on this merchant's plan — the panel then
  // explains that rather than showing an empty list that looks broken.
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [freshSecret, setFreshSecret] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchWebhooks();
      setEndpoints(data.endpoints);
      setEvents(data.events);
      setUnavailable(null);
      try {
        setDeliveries(await fetchWebhookDeliveries());
      } catch {
        // The log is secondary; endpoints still render without it.
      }
    } catch (err) {
      setUnavailable(err instanceof Error ? err.message : 'Webhooks are unavailable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // A delivery is sent a moment after it is queued, so the log read straight
  // after "send test" still shows it as pending. Read it again shortly after,
  // without the loading state, so the result appears by itself.
  const refreshQuietly = useCallback(async () => {
    try {
      const [data, log] = await Promise.all([fetchWebhooks(), fetchWebhookDeliveries()]);
      setEndpoints(data.endpoints);
      setDeliveries(log);
    } catch {
      // The next action reloads the panel anyway.
    }
  }, []);

  const sendTest = (endpointId: number) => act('Test event sent. The result shows under recent deliveries.', async () => {
    const queued = await sendTestWebhook(endpointId);
    if (queued === 0) {
      throw new Error('Nothing was sent. This endpoint is paused or suspended: resume it first.');
    }
    window.setTimeout(() => { void refreshQuietly(); }, 3000);
  });

  // Same delivery, same id: the receiver can tell it is a repeat. It is sent a
  // moment after it is queued, so read the log again shortly after.
  const resend = (deliveryId: number) => act('Delivery queued again', async () => {
    await resendWebhookDelivery(deliveryId);
    window.setTimeout(() => { void refreshQuietly(); }, 3000);
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !url.trim()) return;
    if (!isHttps(url)) {
      // The address comes last: a sentence after it is taken for part of
      // the address by the sentence-case pass and shown in lower case.
      postToast('Order details are only sent over an encrypted connection. Use an address that starts with https://', 'error');
      return;
    }

    setBusy(true);
    try {
      const result = await createWebhook({
        url: url.trim(),
        description: description.trim() || null,
        // No selection means every event: leave the list out altogether.
        // Sending an empty array would subscribe them to nothing.
        ...(selectedEvents.length > 0 ? { events: selectedEvents } : {}),
      });
      setFreshSecret(result.secret);
      setUrl('');
      setDescription('');
      setSelectedEvents([]);
      setShowForm(false);
      await load();
      postToast('Webhook endpoint created');
    } catch (err) {
      postToast(err instanceof Error ? err.message : 'Could not create the endpoint', 'error');
    } finally {
      setBusy(false);
    }
  };

  const act = async (label: string, run: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await run();
      await load();
      postToast(label);
    } catch (err) {
      postToast(err instanceof Error ? err.message : 'Something went wrong', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleEvent = (key: string) => {
    setSelectedEvents((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  // Event buttons under their group heading, in the order the API lists them.
  // An API that sends no group falls back to one plain list.
  const eventGroups: { name: string | null; items: WebhookEventDefinition[] }[] = [];
  for (const event of events) {
    const name = event.group ?? null;
    const existing = eventGroups.find((g) => g.name === name);
    if (existing) existing.items.push(event);
    else eventGroups.push({ name, items: [event] });
  }

  if (loading) {
    return <div className="rounded-xl border border-gray-100 bg-white p-6 text-[13px] text-gray-400">Loading webhooks…</div>;
  }

  if (unavailable) {
    return (
      <div className="rounded-xl border border-gray-100 bg-white p-6">
        <h3 className="text-[14px] font-bold text-gray-900">Webhooks</h3>
        <p className="mt-1.5 text-[12px] text-gray-500">{unavailable}</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-100 bg-white">
      <div className="flex items-start justify-between gap-4 border-b border-gray-50 px-5 py-4">
        <div>
          <h3 className="text-[14px] font-bold text-gray-900">Webhooks</h3>
          <p className="mt-0.5 text-[12px] text-gray-500">
            We post order events to your systems as they happen, signed so you can verify they came from us.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="shrink-0 rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-medium text-white transition-colors hover:bg-[#1a3278]"
        >
          {showForm ? 'Cancel' : 'Add endpoint'}
        </button>
      </div>

      <WebhookNotes />

      {freshSecret && (
        <div className="border-b border-amber-100 bg-amber-50 px-5 py-4">
          <p className="text-[12px] font-bold text-amber-900">Copy your signing secret now</p>
          <p className="mt-0.5 text-[11px] text-amber-800">
            This is the only time it is shown. Use it to verify the signature on every request we send.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-gray-800">
              {freshSecret}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(freshSecret);
                postToast('Secret copied');
              }}
              className="shrink-0 rounded-lg border border-amber-300 px-3 py-1.5 text-[11px] font-medium text-amber-900 hover:bg-amber-100"
            >
              Copy
            </button>
            <button
              type="button"
              onClick={() => setFreshSecret(null)}
              className="shrink-0 rounded-lg px-2 py-1.5 text-[11px] font-medium text-amber-700 hover:bg-amber-100"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={submit} className="space-y-3 border-b border-gray-50 px-5 py-4">
          <div>
            <label htmlFor="webhook-url" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Endpoint URL<RequiredMark />
            </label>
            <input
              id="webhook-url"
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-system.example.com/routeit"
              aria-describedby="webhook-url-hint"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none"
            />
            <p id="webhook-url-hint" className="mt-1.5 text-[11px] text-gray-400">
              Must start with <span data-no-sentence-case="true">https://</span> and be reachable on the public internet.
            </p>
          </div>

          <div>
            <label htmlFor="webhook-description" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Description
            </label>
            <input
              id="webhook-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What listens here"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none"
            />
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">Events</p>
            <div className="space-y-2.5">
              {eventGroups.map((group) => (
                <div key={group.name ?? 'all'}>
                  {group.name && (
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">{group.name}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map((event) => (
                      <button
                        key={event.key}
                        type="button"
                        onClick={() => toggleEvent(event.key)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                          selectedEvents.includes(event.key)
                            ? 'bg-[#2548AB] text-white'
                            : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        {event.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-gray-400">
              Select none to receive every event, including ones added later.
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy || !url.trim()}
              className="rounded-lg bg-[#2548AB] px-5 py-2 text-[12px] font-medium text-white hover:bg-[#1a3278] disabled:opacity-50"
            >
              {busy ? 'Creating…' : 'Create endpoint'}
            </button>
          </div>
        </form>
      )}

      {endpoints.length === 0 ? (
        <p className="px-5 py-8 text-center text-[12px] text-gray-400">No endpoints yet.</p>
      ) : (
        <ul className="divide-y divide-gray-50">
          {endpoints.map((endpoint) => (
            <li key={endpoint.id} className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[12px] font-semibold text-gray-900">{endpoint.url}</p>
                  <p className="mt-0.5 text-[11px] text-gray-500">
                    {endpoint.description || 'No description'} ·{' '}
                    {endpoint.events === null ? 'All events' : `${endpoint.events.length} ${endpoint.events.length === 1 ? 'event' : 'events'}`}
                  </p>
                  {!isHttps(endpoint.url) && (
                    <p className="mt-1 text-[11px] font-medium text-amber-700">
                      This address is not encrypted, so order details sent to it can be read on the way. Delete it and
                      add it again with an address that starts with <span data-no-sentence-case="true">https://</span>.
                    </p>
                  )}
                  {endpoint.is_suspended && (
                    <p className="mt-1 text-[11px] font-medium text-rose-600">
                      Suspended after {endpoint.consecutive_failures} consecutive failures. Fix the endpoint, then re-enable it.
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${endpoint.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                    {endpoint.is_active ? 'Active' : 'Paused'}
                  </span>
                  <button
                    type="button"
                    onClick={() => sendTest(endpoint.id)}
                    className="rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-50"
                  >
                    Send test
                  </button>
                  <button
                    type="button"
                    onClick={() => act(endpoint.is_active ? 'Endpoint paused' : 'Endpoint resumed', async () => {
                      await updateWebhook(endpoint.id, { is_active: !endpoint.is_active });
                    })}
                    className="rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-50"
                  >
                    {endpoint.is_active ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => act('Secret rotated', async () => {
                      setFreshSecret(await rotateWebhookSecret(endpoint.id));
                    })}
                    className="rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-50"
                  >
                    Rotate secret
                  </button>
                  <button
                    type="button"
                    onClick={() => act('Endpoint deleted', async () => { await deleteWebhook(endpoint.id); })}
                    className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {deliveries.length > 0 && (
        <div className="border-t border-gray-50">
          <div className="px-5 py-3">
            <h4 className="text-[12px] font-bold text-gray-900">Recent deliveries</h4>
          </div>
          <div className="max-h-64 overflow-y-auto">
            <ul className="divide-y divide-gray-50">
              {deliveries.slice(0, 30).map((delivery) => (
                <li key={delivery.id} className="flex items-center gap-3 px-5 py-2">
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${statusChip[delivery.status] ?? 'bg-gray-100 text-gray-500'}`}>
                    {delivery.status}
                  </span>
                  {/* Event keys ("order.created") are identifiers, shown as code so they keep their case. */}
                  <code data-no-sentence-case="true" className="min-w-0 flex-1 truncate font-mono text-[11px] text-gray-700">{delivery.event}</code>
                  {delivery.error && (
                    <span className="min-w-0 max-w-[40%] truncate text-[11px] text-rose-600" title={delivery.error}>{delivery.error}</span>
                  )}
                  {delivery.response_code !== null && (
                    <span className="shrink-0 text-[11px] tabular-nums text-gray-400">HTTP {delivery.response_code}</span>
                  )}
                  <span className="shrink-0 text-[11px] text-gray-400">
                    {delivery.attempts} {delivery.attempts === 1 ? 'try' : 'tries'}
                  </span>
                  {delivery.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => resend(delivery.id)}
                      disabled={busy}
                      className="shrink-0 rounded-lg border border-gray-200 px-2 py-0.5 text-[11px] font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Resend
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export default WebhooksPanel;
