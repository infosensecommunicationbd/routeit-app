import React, { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import RequiredMark from '../../components/common/RequiredMark';
import AdminPageHeader from './components/AdminPageHeader';
import { formatAdminDateTime } from './formatters';
import { adminCan } from '../../services/platformAdmin';
import {
  deleteBlogPost,
  fetchAdminPosts,
  saveBlogPost,
  type BlogPostFull,
} from '../../services/marketingContent';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

/** Published, scheduled, or draft — three states that look alike in a list. */
const postState = (post: BlogPostFull): { label: string; className: string } => {
  if (!post.is_published) return { label: 'Draft', className: 'bg-slate-100 text-slate-500' };
  if (post.published_at && new Date(post.published_at).getTime() > Date.now()) {
    return { label: 'Scheduled', className: 'bg-blue-50 text-blue-700' };
  }
  return { label: 'Live', className: 'bg-emerald-50 text-emerald-700' };
};

const AdminBlogView: React.FC = () => {
  const [posts, setPosts] = useState<BlogPostFull[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<BlogPostFull | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BlogPostFull | null>(null);

  // Editor fields
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [author, setAuthor] = useState('');
  const [publishedAt, setPublishedAt] = useState('');
  const [isPublished, setIsPublished] = useState(false);
  const [formError, setFormError] = useState('');

  const canManage = adminCan('platform.content.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPosts(await fetchAdminPosts());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load posts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditor = (post: BlogPostFull | null) => {
    setEditing(post);
    setCreating(post === null);
    setTitle(post?.title ?? '');
    setSlug(post?.slug ?? '');
    setExcerpt(post?.excerpt ?? '');
    setBody(post?.body ?? '');
    setCategory(post?.category ?? '');
    setCoverImage(post?.cover_image ?? '');
    setAuthor(post?.author_name ?? '');
    setPublishedAt(post?.published_at ? post.published_at.slice(0, 16) : '');
    setIsPublished(post?.is_published ?? false);
    setFormError('');
  };

  const closeEditor = () => {
    setEditing(null);
    setCreating(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!title.trim()) {
      setFormError('Give the post a title.');
      return;
    }
    if (!body.trim()) {
      setFormError('Write the post body.');
      return;
    }
    if (slug.trim() && !/^[a-z0-9-]+$/.test(slug.trim())) {
      setFormError('The slug can only use lowercase letters, numbers, and hyphens.');
      return;
    }

    setBusy(true);
    setFormError('');
    try {
      await saveBlogPost(
        {
          title: title.trim(),
          slug: slug.trim() || undefined,
          excerpt: excerpt.trim() || null,
          body: body.trim(),
          category: category.trim() || null,
          cover_image: coverImage.trim() || null,
          author_name: author.trim() || null,
          is_published: isPublished,
          published_at: publishedAt || null,
        },
        editing?.id,
      );
      await load();
      closeEditor();
      setNotice(editing ? 'Post saved.' : 'Post created.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the post.');
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteBlogPost(deleteTarget.id);
      await load();
      setNotice(`"${deleteTarget.title}" deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the post.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Content"
        title="Blog"
        description="Posts on the public site. Until one is published here, the blog keeps its built-in articles."
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => openEditor(null)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
            >
              Write post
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

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8">
            <InlineLoader message="Loading posts…" />
          </div>
        ) : posts.length === 0 ? (
          <div className="p-8">
            <EmptyState
              message="No posts yet."
              hint="The public blog is showing its built-in articles. Publishing here replaces them."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Post</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Category</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Views</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Published</th>
                  {canManage && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => {
                  const state = postState(post);
                  return (
                    <tr key={post.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3">
                        <div className="text-[13px] font-semibold text-slate-900">{post.title}</div>
                        <div className="font-mono text-[11px] text-slate-400">/{post.slug}</div>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-slate-600">{post.category ?? '-'}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${state.className}`}>
                          {state.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-600">
                        {post.view_count.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-[12px] text-slate-500">{formatDate(post.published_at)}</td>
                      {canManage && (
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditor(post)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(post)}
                              className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 transition hover:border-rose-400"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ModalShell
        open={editing !== null || creating}
        title={editing ? `Edit "${editing.title}"` : 'Write a post'}
        subtitle="The body is markdown, rendered the same way help centre articles are."
        maxWidthClass="max-w-3xl"
        isBusy={busy}
        onClose={closeEditor}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeEditor}
              disabled={busy}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="post-form"
              disabled={busy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {busy ? 'Saving…' : editing ? 'Save post' : 'Create post'}
            </button>
          </div>
        }
      >
        <form id="post-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
              {formError}
            </p>
          )}

          <div>
            <label htmlFor="post-title" className={labelClass}>
              Title<RequiredMark />
            </label>
            <input id="post-title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-slug" className={labelClass}>
                Slug
              </label>
              <input
                id="post-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder="derived from the title"
                className={`${inputClass} font-mono`}
              />
              <p className="mt-1 text-[11px] text-slate-400">Changing this breaks links people have already shared.</p>
            </div>

            <div>
              <label htmlFor="post-category" className={labelClass}>
                Category
              </label>
              <input
                id="post-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Technology"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="post-author" className={labelClass}>
                Author
              </label>
              <input id="post-author" type="text" value={author} onChange={(e) => setAuthor(e.target.value)} className={inputClass} />
            </div>

            <div>
              <label htmlFor="post-cover" className={labelClass}>
                Cover image
              </label>
              <input
                id="post-cover"
                type="text"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="/asset/images/img011.jpg"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="post-excerpt" className={labelClass}>
              Excerpt
            </label>
            <textarea
              id="post-excerpt"
              rows={2}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="One or two sentences for the list page and the meta description."
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="post-body" className={labelClass}>
              Body<RequiredMark />
            </label>
            <textarea
              id="post-body"
              rows={12}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={'## A heading\n\nMarkdown works here.'}
              className={`${inputClass} font-mono text-[13px]`}
            />
          </div>

          <div className="flex flex-wrap items-end gap-4 border-t border-slate-100 pt-4">
            <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="rounded border-slate-300"
              />
              Published
            </label>

            <div>
              <label htmlFor="post-date" className={labelClass}>
                Publish date
              </label>
              <input
                id="post-date"
                type="datetime-local"
                value={publishedAt}
                onChange={(e) => setPublishedAt(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-2 text-[13px] text-slate-800 focus:border-slate-900 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                A future date schedules it — nothing has to run to make it appear.
              </p>
            </div>
          </div>
        </form>
      </ModalShell>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete "${deleteTarget.title}"?` : ''}
        message="The post disappears from the public site. Its URL will 404 rather than resurrect if the slug is reused later."
        confirmLabel="Delete post"
        variant="danger"
        isBusy={busy}
        onConfirm={() => void runDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminBlogView;
