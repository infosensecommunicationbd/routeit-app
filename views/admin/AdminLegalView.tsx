import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import RequiredMark from '../../components/common/RequiredMark';
import AdminPageHeader from './components/AdminPageHeader';
import { formatAdminDateTime } from './formatters';
import { adminCan } from '../../services/platformAdmin';
import {
  createLegalVersion,
  fetchLegalDocuments,
  updateLegalVersion,
  type LegalDocumentRow,
} from '../../services/marketingContent';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

const SLUG_LABELS: Record<string, string> = {
  terms: 'Terms of service',
  privacy: 'Privacy policy',
  cookies: 'Cookie policy',
  'acceptable-use': 'Acceptable use policy',
  dpa: 'Data processing agreement',
};

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

const AdminLegalView: React.FC = () => {
  const [documents, setDocuments] = useState<LegalDocumentRow[]>([]);
  const [slugs, setSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<LegalDocumentRow | null>(null);

  // Create form
  const [slug, setSlug] = useState('terms');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [summary, setSummary] = useState('');
  const [effectiveAt, setEffectiveAt] = useState('');
  const [publishNow, setPublishNow] = useState(false);
  const [formError, setFormError] = useState('');

  const canManage = adminCan('platform.content.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchLegalDocuments();
      setDocuments(data.documents);
      setSlugs(data.slugs);
      if (data.slugs.length > 0) setSlug((current) => (data.slugs.includes(current) ? current : data.slugs[0]));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load legal documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Versions grouped by document, newest first. */
  const grouped = useMemo(() => {
    const map = new Map<string, LegalDocumentRow[]>();
    for (const document of documents) {
      const list = map.get(document.slug) ?? [];
      list.push(document);
      map.set(document.slug, list);
    }
    return Array.from(map.entries());
  }, [documents]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!title.trim() || !body.trim()) {
      setFormError('A version needs both a title and a body.');
      return;
    }

    setBusy(true);
    setFormError('');
    try {
      await createLegalVersion({
        slug,
        title: title.trim(),
        body: body.trim(),
        summary_of_changes: summary.trim() || null,
        is_published: publishNow,
        effective_at: effectiveAt || null,
      });
      await load();
      setCreating(false);
      setTitle('');
      setBody('');
      setSummary('');
      setEffectiveAt('');
      setPublishNow(false);
      setNotice('New version created.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create the version.');
    } finally {
      setBusy(false);
    }
  };

  const togglePublished = async (document: LegalDocumentRow) => {
    setBusy(true);
    setError('');
    try {
      await updateLegalVersion(document.id, { is_published: !document.is_published });
      await load();
      setNotice(`${document.slug} v${document.version} ${!document.is_published ? 'published' : 'unpublished'}.`);
    } catch (err) {
      // The API refuses to unpublish a version people have accepted, and that
      // refusal is the whole explanation.
      setError(err instanceof Error ? err.message : 'Could not update the version.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Content"
        title="Legal documents"
        description="Versioned terms, privacy, and policies. Publishing never overwrites — a new version is a new record, so what someone agreed to stays answerable."
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setCreating(true);
              }}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
            >
              New version
            </button>
          ) : undefined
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
          <InlineLoader message="Loading legal documents…" />
        </div>
      ) : grouped.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <EmptyState
            message="No legal documents published."
            hint="The public terms and privacy pages are showing their built-in copy. Publishing a version here replaces it."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([documentSlug, versions]) => (
            <section key={documentSlug} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-5 py-3">
                <h3 className="text-sm font-bold text-slate-900">{SLUG_LABELS[documentSlug] ?? documentSlug}</h3>
                <p className="mt-0.5 font-mono text-[11px] text-slate-400">/{documentSlug}</p>
              </div>

              <ul className="divide-y divide-slate-100">
                {versions.map((version) => (
                  <li key={version.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13px] font-bold text-slate-900">v{version.version}</span>
                        {/* Three distinct states: in force, published but not
                            yet effective, and draft. Collapsing them would
                            make an announcement look like the change. */}
                        {version.is_current ? (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                            In force
                          </span>
                        ) : version.is_published ? (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
                            {version.effective_at && new Date(version.effective_at).getTime() > Date.now()
                              ? 'Announced'
                              : 'Superseded'}
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Draft
                          </span>
                        )}
                        {(version.acceptance_count ?? 0) > 0 && (
                          <span className="text-[11px] text-slate-500">
                            {version.acceptance_count} acceptance{version.acceptance_count === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] text-slate-600">{version.title}</p>
                      {version.summary_of_changes && (
                        <p className="mt-0.5 text-[11px] text-slate-500">{version.summary_of_changes}</p>
                      )}
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Effective {formatDate(version.effective_at)} · created {formatDate(version.created_at)}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setViewing(version)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
                      >
                        Read
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void togglePublished(version)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
                        >
                          {version.is_published ? 'Unpublish' : 'Publish'}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Create */}
      <ModalShell
        open={creating}
        title="New version"
        subtitle="Published versions are never edited. Correcting one means publishing another."
        maxWidthClass="max-w-3xl"
        isBusy={busy}
        onClose={() => setCreating(false)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              disabled={busy}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="legal-form"
              disabled={busy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {busy ? 'Creating…' : 'Create version'}
            </button>
          </div>
        }
      >
        <form id="legal-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
              {formError}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="legal-slug" className={labelClass}>
                Document<RequiredMark />
              </label>
              <select id="legal-slug" required value={slug} onChange={(e) => setSlug(e.target.value)} className={inputClass}>
                {slugs.map((option) => (
                  <option key={option} value={option}>
                    {SLUG_LABELS[option] ?? option}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="legal-effective" className={labelClass}>
                Effective from
              </label>
              <input
                id="legal-effective"
                type="datetime-local"
                value={effectiveAt}
                onChange={(e) => setEffectiveAt(e.target.value)}
                className={inputClass}
              />
              <p className="mt-1 text-[11px] text-slate-400">
                A future date lets you announce a change before it applies.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="legal-title" className={labelClass}>
              Title<RequiredMark />
            </label>
            <input id="legal-title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
          </div>

          <div>
            <label htmlFor="legal-summary" className={labelClass}>
              What changed
            </label>
            <input
              id="legal-summary"
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Added the data-retention section; clarified refund timing."
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="legal-body" className={labelClass}>
              Body<RequiredMark />
            </label>
            <textarea
              id="legal-body"
              rows={14}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={`${inputClass} font-mono text-[13px]`}
            />
          </div>

          <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
            <input
              type="checkbox"
              checked={publishNow}
              onChange={(e) => setPublishNow(e.target.checked)}
              className="rounded border-slate-300"
            />
            Publish immediately
          </label>
        </form>
      </ModalShell>

      {/* Read */}
      <ModalShell
        open={viewing !== null}
        title={viewing ? `${viewing.title} · v${viewing.version}` : ''}
        subtitle={viewing ? `Effective ${formatDate(viewing.effective_at)}` : undefined}
        maxWidthClass="max-w-3xl"
        onClose={() => setViewing(null)}
      >
        <pre className="whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-slate-700">
          {viewing?.body}
        </pre>
      </ModalShell>
    </div>
  );
};

export default AdminLegalView;
