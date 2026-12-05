import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Eye, FileText, ArrowLeft, ExternalLink } from 'lucide-react';
import Markdown from '../../components/common/Markdown';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import RequiredMark from '../../components/common/RequiredMark';
import {
  fetchAdminHelpDocuments,
  createHelpDocument,
  updateHelpDocument,
  deleteHelpDocument,
  HelpDocument,
  HelpDocumentDraft,
} from '../../services/helpCenter';

type EditorState =
  | { mode: 'list' }
  | { mode: 'new' }
  | { mode: 'edit'; doc: HelpDocument };

interface DraftForm {
  title: string;
  slug: string;
  category: string;
  summary: string;
  body: string;
  sort_order: number;
  is_published: boolean;
}

const EMPTY_DRAFT: DraftForm = {
  title: '',
  slug: '',
  category: '',
  summary: '',
  body: '',
  sort_order: 0,
  is_published: true,
};

const AdminHelpCenterView: React.FC = () => {
  const [docs, setDocs] = useState<HelpDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState<EditorState>({ mode: 'list' });

  const load = () => {
    setLoading(true);
    fetchAdminHelpDocuments()
      .then((data) => {
        setDocs(data);
        setError('');
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load documents'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const categories = useMemo(
    () => Array.from(new Set(docs.map((d) => d.category))).sort((a, b) => a.localeCompare(b)),
    [docs],
  );

  if (editor.mode !== 'list') {
    return (
      <HelpDocEditor
        key={editor.mode === 'edit' ? editor.doc.id : 'new'}
        doc={editor.mode === 'edit' ? editor.doc : null}
        knownCategories={categories}
        onCancel={() => setEditor({ mode: 'list' })}
        onSaved={() => {
          setEditor({ mode: 'list' });
          load();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Content management</p>
          <h2 className="mt-2 text-3xl font-bold text-slate-900">Help center</h2>
          <p className="mt-2 text-sm font-medium text-slate-600">
            Manage the articles shown on the public help center. Changes go live immediately.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/help-center"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" />
            View public page
          </a>
          <button
            type="button"
            onClick={() => setEditor({ mode: 'new' })}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New document
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <FileText className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-base font-bold text-slate-900">No documents yet</p>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Create your first article, or run the seeder to import from the docs.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-3 text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">Title</th>
                <th className="px-5 py-3 text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">Category</th>
                <th className="px-5 py-3 text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">Status</th>
                <th className="px-5 py-3 text-right text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3">
                    <p className="text-[13px] font-bold text-slate-900">{doc.title}</p>
                    <p data-no-sentence-case="true" className="text-[11px] font-medium text-slate-400">/{doc.slug}</p>
                  </td>
                  <td className="px-5 py-3 text-[13px] font-medium text-slate-600">{doc.category}</td>
                  <td className="px-5 py-3">
                    <StatusPill published={doc.is_published} />
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditor({ mode: 'edit', doc })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <DeleteButton
                        title={doc.title}
                        onConfirm={async () => {
                          await deleteHelpDocument(doc.id);
                          load();
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const StatusPill: React.FC<{ published: boolean }> = ({ published }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[11px] font-bold ${
      published
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
        : 'border-amber-200 bg-amber-50 text-amber-700'
    }`}
  >
    <span className={`h-[6px] w-[6px] rounded-full ${published ? 'bg-emerald-500' : 'bg-amber-500'}`} />
    {published ? 'Published' : 'Draft'}
  </span>
);

const DeleteButton: React.FC<{ title: string; onConfirm: () => Promise<void> }> = ({ title, onConfirm }) => {
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      setConfirmOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => { setError(''); setConfirmOpen(true); }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
      >
        <Trash2 className="h-3.5 w-3.5" />
        Delete
      </button>
      <ConfirmDialog
        open={confirmOpen}
        title="Delete document"
        message={
          <>
            Delete &ldquo;{title}&rdquo;? This cannot be undone.
            {error && <span className="mt-2 block font-semibold text-rose-600">{error}</span>}
          </>
        }
        confirmLabel="Delete"
        variant="danger"
        isBusy={busy}
        onConfirm={handleConfirm}
        onCancel={() => { if (!busy) { setConfirmOpen(false); setError(''); } }}
      />
    </>
  );
};

/* ------------------------------------------------------------------ */
/*  Editor                                                            */
/* ------------------------------------------------------------------ */

interface EditorProps {
  doc: HelpDocument | null;
  knownCategories: string[];
  onCancel: () => void;
  onSaved: () => void;
}

const HelpDocEditor: React.FC<EditorProps> = ({ doc, knownCategories, onCancel, onSaved }) => {
  const [form, setForm] = useState<DraftForm>(() =>
    doc
      ? {
          title: doc.title,
          slug: doc.slug,
          category: doc.category,
          summary: doc.summary || '',
          body: doc.body,
          sort_order: doc.sort_order,
          is_published: doc.is_published,
        }
      : EMPTY_DRAFT,
  );
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = <K extends keyof DraftForm>(key: K, value: DraftForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const canSave = form.title.trim() !== '' && form.body.trim() !== '' && form.category.trim() !== '' && !saving;

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const payload: HelpDocumentDraft = {
        title: form.title.trim(),
        category: form.category.trim(),
        summary: form.summary.trim() || null,
        body: form.body,
        sort_order: Number(form.sort_order) || 0,
        is_published: form.is_published,
      };
      if (form.slug.trim()) payload.slug = form.slug.trim();

      if (doc) {
        await updateHelpDocument(doc.id, payload);
      } else {
        await createHelpDocument(payload);
      }
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
            aria-label="Back to list"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Help center</p>
            <h2 className="text-2xl font-bold text-slate-900">{doc ? 'Edit document' : 'New document'}</h2>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={save}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save document'}
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        {/* Body */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="help-body" className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">
              Body
              <RequiredMark />
            </label>
            <div className="flex items-center gap-2">
              <TabButton active={tab === 'write'} onClick={() => setTab('write')} icon={<Pencil className="h-3.5 w-3.5" />}>
                Write
              </TabButton>
              <TabButton active={tab === 'preview'} onClick={() => setTab('preview')} icon={<Eye className="h-3.5 w-3.5" />}>
                Preview
              </TabButton>
            </div>
          </div>
          <p className="mb-3 text-[11px] font-medium text-amber-600">
            Published publicly and unauthenticated — do not include internal API paths, file paths, env vars, or auth details.
          </p>
          {tab === 'write' ? (
            <textarea
              id="help-body"
              value={form.body}
              onChange={(e) => set('body', e.target.value)}
              required
              placeholder="Write the article in markdown…"
              spellCheck
              className="h-[28rem] w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-[13px] leading-relaxed text-slate-800 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20"
            />
          ) : (
            <div className="h-[28rem] overflow-auto rounded-lg border border-slate-200 bg-white p-5">
              {form.body.trim() ? (
                <Markdown content={form.body} />
              ) : (
                <p className="text-sm font-medium text-slate-400">Nothing to preview yet.</p>
              )}
            </div>
          )}
        </div>

        {/* Meta */}
        <div className="space-y-4">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <Field label="Title" required>
              <input
                value={form.title}
                onChange={(e) => set('title', e.target.value)}
                required
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20"
              />
            </Field>

            <Field label="Slug" hint={doc ? undefined : 'Leave blank to auto-generate from the title.'}>
              <input
                value={form.slug}
                onChange={(e) => set('slug', e.target.value.replace(/[^A-Za-z0-9_-]/g, '-').toLowerCase())}
                placeholder="auto"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[13px] text-slate-800 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20"
              />
            </Field>

            <Field label="Category" required>
              <input
                value={form.category}
                onChange={(e) => set('category', e.target.value)}
                required
                list="help-categories"
                placeholder="e.g. Getting started"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20"
              />
              <datalist id="help-categories">
                {knownCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>

            <Field label="Summary" hint="Shown on the gallery card.">
              <textarea
                value={form.summary}
                onChange={(e) => set('summary', e.target.value)}
                rows={3}
                className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20"
              />
            </Field>

            <Field label="Sort order" hint="Lower numbers appear first within a category.">
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) => set('sort_order', Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20"
              />
            </Field>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-bold text-slate-900">Published</span>
                <span className="block text-[12px] font-medium text-slate-500">
                  {form.is_published ? 'Visible on the public help center.' : 'Hidden from visitors (draft).'}
                </span>
              </span>
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => set('is_published', e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 accent-emerald-600"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

const TabButton: React.FC<{ active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }> = ({
  active,
  onClick,
  icon,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
      active ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
    }`}
  >
    {icon}
    {children}
  </button>
);

const Field: React.FC<{ label: string; hint?: string; required?: boolean; children: React.ReactNode }> = ({
  label,
  hint,
  required,
  children,
}) => (
  <div>
    <label className="mb-1.5 block text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">
      {label}
      {required && <RequiredMark />}
    </label>
    {children}
    {hint && <p className="mt-1 text-[11px] font-medium text-slate-400">{hint}</p>}
  </div>
);

export default AdminHelpCenterView;
