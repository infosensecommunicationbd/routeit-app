import React, { useCallback, useEffect, useMemo, useState } from 'react';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import RequiredMark from '../../components/common/RequiredMark';
import AdminPageHeader from './components/AdminPageHeader';
import { adminCan } from '../../services/platformAdmin';
import {
  deleteTemplate,
  fetchTemplates,
  saveTemplate,
  type NotificationTemplateRow,
  type TemplatesPayload,
} from '../../services/platformConfig';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

const humanise = (key: string): string =>
  key.replace(/_/g, ' ').replace(/^./, (character) => character.toUpperCase());

type Audience = 'merchant' | 'customer' | 'driver';

const AdminNotificationTemplatesView: React.FC = () => {
  const [data, setData] = useState<TemplatesPayload | null>(null);
  const [audience, setAudience] = useState<Audience>('customer');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Editor
  const [editing, setEditing] = useState<{ event: string; channel: string; existing: NotificationTemplateRow | null } | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState('');

  const canManage = adminCan('platform.settings.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchTemplates());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load templates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Templates for the selected audience, indexed by `event:channel`. */
  const index = useMemo(() => {
    const map = new Map<string, NotificationTemplateRow>();
    for (const template of data?.templates ?? []) {
      if (template.audience === audience) {
        map.set(`${template.event_key}:${template.channel}`, template);
      }
    }
    return map;
  }, [data, audience]);

  const openEditor = (event: string, channel: string) => {
    const existing = index.get(`${event}:${channel}`) ?? null;
    setEditing({ event, channel, existing });
    setSubject(existing?.subject ?? '');
    setBody(existing?.body ?? '');
    setFormError('');
  };

  const submit = async (formEvent: React.FormEvent) => {
    formEvent.preventDefault();
    if (!editing || busy) return;

    if (!body.trim()) {
      setFormError('Enter the message body.');
      return;
    }

    setBusy(true);
    setFormError('');
    try {
      await saveTemplate({
        event_key: editing.event,
        channel: editing.channel,
        audience,
        subject: subject.trim() || null,
        body: body.trim(),
      });
      await load();
      setEditing(null);
      setNotice(`${humanise(editing.event)} ${editing.channel} template saved.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the template.');
    } finally {
      setBusy(false);
    }
  };

  const removeTemplate = async () => {
    if (!editing?.existing) return;
    setBusy(true);
    try {
      await deleteTemplate(editing.existing.id);
      await load();
      setEditing(null);
      setNotice('Template removed. This notification falls back to the built-in copy.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not remove the template.');
    } finally {
      setBusy(false);
    }
  };

  const variables = data?.variables[audience] ?? [];

  /** Insert a variable at the end of the body — enough to be useful without
   *  needing a cursor-position editor. */
  const appendVariable = (variable: string) => {
    setBody((current) => `${current}{{ ${variable} }}`);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Platform"
        title="Notification templates"
        description="Override the copy sent for each event and channel. An event with no template uses the built-in wording."
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 p-0.5">
            {(data?.audiences ?? ['customer', 'merchant', 'driver']).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setAudience(option)}
                aria-pressed={audience === option}
                className={`rounded-md px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  audience === option ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        }
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-[12px] font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <InlineLoader message="Loading templates…" />
        </div>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Event</th>
                  {(data?.channels ?? []).map((channel) => (
                    <th
                      key={channel}
                      className="px-3 py-3 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500"
                    >
                      {channel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(data?.events ?? []).map((event) => (
                  <tr key={event} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <span className="text-[13px] font-medium text-slate-800">{humanise(event)}</span>
                      <div className="font-mono text-[11px] text-slate-400">{event}</div>
                    </td>
                    {(data?.channels ?? []).map((channel) => {
                      const template = index.get(`${event}:${channel}`);
                      return (
                        <td key={channel} className="px-3 py-3 text-center">
                          <button
                            type="button"
                            disabled={!canManage}
                            onClick={() => openEditor(event, channel)}
                            className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-60 ${
                              template
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-400'
                                : 'border-slate-200 text-slate-400 hover:border-slate-400 hover:text-slate-600'
                            }`}
                          >
                            {/* "Default" is the honest label for no row: the
                                notification still sends, using built-in copy. */}
                            {template ? 'Custom' : 'Default'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ModalShell
        open={editing !== null}
        title={editing ? `${humanise(editing.event)} · ${editing.channel}` : ''}
        subtitle={`Sent to the ${audience}. Leaving this unset uses the built-in copy.`}
        maxWidthClass="max-w-2xl"
        isBusy={busy}
        onClose={() => setEditing(null)}
        footer={
          <div className="flex justify-between gap-2">
            <div>
              {editing?.existing && (
                <button
                  type="button"
                  onClick={() => void removeTemplate()}
                  disabled={busy}
                  className="rounded-lg border border-rose-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-rose-600 transition hover:border-rose-400 disabled:opacity-50"
                >
                  Revert to default
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                disabled={busy}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="template-form"
                disabled={busy}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
              >
                {busy ? 'Saving…' : 'Save template'}
              </button>
            </div>
          </div>
        }
      >
        <form id="template-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
              {formError}
            </p>
          )}

          {editing?.channel === 'email' && (
            <div>
              <label htmlFor="template-subject" className={labelClass}>
                Subject
              </label>
              <input
                id="template-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Your order {{ order_number }} is on its way"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label htmlFor="template-body" className={labelClass}>
              Message<RequiredMark />
            </label>
            <textarea
              id="template-body"
              rows={7}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Hi {{ customer_name }}, your order is on its way. Track it at {{ tracking_url }}."
              className={`${inputClass} font-mono text-[13px]`}
            />
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Available variables</p>
            <div className="flex flex-wrap gap-1.5">
              {variables.map((variable) => (
                <button
                  key={variable}
                  type="button"
                  onClick={() => appendVariable(variable)}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
                >
                  {variable}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Click to append. Anything outside this list renders as literal braces in the recipient's inbox.
            </p>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};

export default AdminNotificationTemplatesView;
