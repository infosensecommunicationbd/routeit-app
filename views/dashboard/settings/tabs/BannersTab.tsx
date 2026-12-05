import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import RequiredMark from '../../../../components/common/RequiredMark';
import { formatMerchantDate } from '../../../../utils/date';
import { isHttpUrl, isInAppPath } from '../helpers';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import PromoBannerFrame, { resolvePromoImageUrl } from '../../../../components/common/PromoBannerFrame';
import {
  createMerchantPromotion,
  deleteMerchantPromotion,
  deleteMerchantPromotionImage,
  fetchMerchantPromotions,
  fetchMerchantPromotionsSettings,
  reorderMerchantPromotions,
  updateMerchantPromotion,
  updateMerchantPromotionsSettings,
  uploadMerchantPromotionImage,
  type MerchantPromotion,
  type MerchantPromotionDraft,
} from '../../../../services/promotions';

/**
 * Customer-dashboard banner manager. Lives in merchant Settings as
 * its own tab so merchants can:
 *   - publish new promo banners (title, body, CTA, schedule)
 *   - upload + replace the creative image
 *   - reorder, pause, or delete existing banners
 *   - see live impression + click counts per slide
 *
 * Edits propagate to the customer dashboard's PromoBanner immediately
 * on next load — the customer endpoint reads the same table.
 */

const emptyDraft = (): MerchantPromotionDraft => ({
  title: '',
  title_accent: '',
  body: '',
  badge: '',
  cta_label: '',
  cta_to: '',
  cta_href: '',
  valid_from: '',
  valid_until: '',
  sort_order: 0,
  is_active: true,
});

const formatDateInputValue = (iso: string | null | undefined): string => {
  if (!iso) return '';
  // The input[type=datetime-local] wants "YYYY-MM-DDTHH:mm".
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const isInWindow = (p: MerchantPromotion): boolean => {
  if (!p.is_active) return false;
  const now = Date.now();
  if (p.valid_from && new Date(p.valid_from).getTime() > now) return false;
  if (p.valid_until && new Date(p.valid_until).getTime() < now) return false;
  return true;
};

// Default seeded banners arrive with `image_url = 'illustration:<key>'`,
// a sentinel the customer-side PromoBanner resolves to an inline SVG
// scene. The merchant preview can't load those as <img src>, so render
// a labelled gradient placeholder so the merchant sees that the slot is
// populated (rather than a broken image icon) and knows to upload their
// own creative if they want a photo.
// Keep the client-side image guard in lockstep with the backend limit so
// we reject oversized / non-image files before the create call lands —
// otherwise a failed upload leaves an orphan promotion row behind.
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

const ILLUSTRATION_PREFIX = 'illustration:';
const ILLUSTRATION_LABELS: Record<string, string> = {
  truck: 'Truck',
  parcel: 'Parcel',
  support: 'Support',
};

const IllustrationPreview: React.FC<{ url: string }> = ({ url }) => {
  const key = url.slice(ILLUSTRATION_PREFIX.length);
  const label = ILLUSTRATION_LABELS[key] ?? key;
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-[#4060c4] via-[#2548AB] to-[#1e3d8f] text-white">
      <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 7a2 2 0 012-2h7v10H4V7zm9 2h4l3 3v3a2 2 0 01-2 2h-5V9zM7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z" />
      </svg>
      <span className="text-[9px] font-semibold uppercase tracking-wider text-white/85">Default · {label}</span>
    </div>
  );
};

const statusLabel = (p: MerchantPromotion, masterEnabled: boolean): { text: string; cls: string } => {
  if (!p.is_active) return { text: 'Paused', cls: 'bg-gray-100 text-gray-600' };
  const now = Date.now();
  if (p.valid_from && new Date(p.valid_from).getTime() > now) {
    return { text: 'Scheduled', cls: 'bg-violet-50 text-violet-700' };
  }
  if (p.valid_until && new Date(p.valid_until).getTime() < now) {
    return { text: 'Expired', cls: 'bg-rose-50 text-rose-700' };
  }
  // Active + in-window, but the master switch hides every banner from
  // customers — so a row that would otherwise read "Live" gets a neutral
  // "Hidden" pill instead of falsely claiming it's on screen.
  if (!masterEnabled) {
    return { text: 'Hidden', cls: 'bg-gray-100 text-gray-600' };
  }
  // Active and in-window, but with no creative the customer-side slide
  // has nothing to render — flag it amber so the merchant knows to
  // upload an image rather than assuming it's fully live.
  if (!p.image_url) {
    return { text: 'Live · no image', cls: 'bg-amber-50 text-amber-700' };
  }
  return { text: 'Live', cls: 'bg-emerald-50 text-emerald-700' };
};

export const BannersTab: React.FC = () => {
  const [promos, setPromos] = useState<MerchantPromotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [editing, setEditing] = useState<MerchantPromotion | 'new' | null>(null);
  const [draft, setDraft] = useState<MerchantPromotionDraft>(emptyDraft());
  const [draftImage, setDraftImage] = useState<File | null>(null);
  const [draftImagePreview, setDraftImagePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  // Serializes optimistic reorders. Without it, a rapid second move fires
  // while the first is still in flight; the second call's closure captures the
  // already-swapped `promos`, so its failure rollback restores that
  // intermediate order instead of the true pre-move one.
  const reorderingRef = useRef(false);
  const dialogTitleId = useId();
  // Tenant-level master switch. Distinct from the per-row pause:
  // turning this off hides the customer-dashboard banner entirely,
  // regardless of how many live rows below.
  const [enabled, setEnabled] = useState<boolean>(true);
  const [enabledSaving, setEnabledSaving] = useState(false);
  // Pending mutation awaiting the user's confirmation. Every consequential
  // action on this tab (master switch, pause/activate, delete, remove image)
  // routes through the shared ConfirmDialog before firing so a stray click
  // never changes what customers see.
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'toggle-enabled' }
    | { kind: 'toggle-active'; promo: MerchantPromotion }
    | { kind: 'delete'; promo: MerchantPromotion }
    | { kind: 'delete-image'; promo: MerchantPromotion }
    | null
  >(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [rows, settings] = await Promise.all([
        fetchMerchantPromotions(),
        fetchMerchantPromotionsSettings().catch(() => ({ enabled: true })),
      ]);
      setPromos(rows);
      setEnabled(settings.enabled);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load promotions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  // Move focus into the add/edit dialog when it opens, restoring it to the
  // trigger on close — mirrors the shared ActionModal accessibility pattern.
  useEffect(() => {
    if (editing === null) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const node = dialogRef.current;
    const firstFocusable = node?.querySelector<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    (firstFocusable ?? node)?.focus();
    return () => { previouslyFocused?.focus?.(); };
  }, [editing]);

  const handleDialogKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeDialog();
    }
  };

  const handleToggleEnabled = async () => {
    const next = !enabled;
    setEnabledSaving(true);
    // Optimistic update so the toggle feels instant; roll back on failure.
    setEnabled(next);
    try {
      const result = await updateMerchantPromotionsSettings(next);
      setEnabled(result.enabled);
    } catch (e) {
      setEnabled(!next);
      window.alert(e instanceof Error ? e.message : 'Failed to update banner visibility');
    } finally {
      setEnabledSaving(false);
    }
  };

  const liveCount = useMemo(() => promos.filter(isInWindow).length, [promos]);

  const openCreate = () => {
    setEditing('new');
    setDraft(emptyDraft());
    setDraftImage(null);
    setDraftImagePreview(null);
    setSaveError('');
  };

  const openEdit = (p: MerchantPromotion) => {
    setEditing(p);
    setDraft({
      title: p.title,
      title_accent: p.title_accent ?? '',
      body: p.body,
      badge: p.badge ?? '',
      cta_label: p.cta_label ?? '',
      cta_to: p.cta_to ?? '',
      cta_href: p.cta_href ?? '',
      image_alt: p.image_alt ?? '',
      valid_from: formatDateInputValue(p.valid_from),
      valid_until: formatDateInputValue(p.valid_until),
      sort_order: p.sort_order,
      is_active: p.is_active,
    });
    setDraftImage(null);
    setDraftImagePreview(null);
    setSaveError('');
  };

  const closeDialog = () => {
    setEditing(null);
    setDraft(emptyDraft());
    setDraftImage(null);
    setDraftImagePreview(null);
    setSaveError('');
  };

  const onPickFile = (file: File | null) => {
    setDraftImage(file);
    if (draftImagePreview) URL.revokeObjectURL(draftImagePreview);
    setDraftImagePreview(file ? URL.createObjectURL(file) : null);
  };

  const cleanDraft = (): MerchantPromotionDraft => ({
    title: draft.title?.trim() || '',
    title_accent: draft.title_accent?.trim() || null,
    body: draft.body?.trim() || '',
    badge: draft.badge?.trim() || null,
    cta_label: draft.cta_label?.trim() || null,
    cta_to: draft.cta_to?.trim() || null,
    cta_href: draft.cta_href?.trim() || null,
    image_alt: draft.image_alt?.trim() || null,
    valid_from: draft.valid_from || null,
    valid_until: draft.valid_until || null,
    sort_order: typeof draft.sort_order === 'number' ? draft.sort_order : 0,
    is_active: draft.is_active ?? true,
  });

  const handleSave = async () => {
    if (!draft.title?.trim() || !draft.body?.trim()) {
      setSaveError('Title and body are required.');
      return;
    }
    if (draft.cta_to?.trim() && !isInAppPath(draft.cta_to)) {
      setSaveError('The destination must be an in-app path starting with "/", for example /customer/dashboard/orders.');
      return;
    }
    if (draft.cta_href?.trim() && !isHttpUrl(draft.cta_href)) {
      setSaveError('The external link must be a full web address, for example https://example.com/promotion.');
      return;
    }
    if (draftImage) {
      if (!draftImage.type.startsWith('image/')) {
        setSaveError('Please choose an image file (PNG or JPG).');
        return;
      }
      if (draftImage.size > MAX_IMAGE_BYTES) {
        setSaveError('Image is too large. Choose a file under 4 MB.');
        return;
      }
    }
    setSaving(true);
    setSaveError('');
    try {
      let saved: MerchantPromotion;
      const payload = cleanDraft();
      if (editing === 'new') {
        saved = await createMerchantPromotion(payload);
      } else if (editing) {
        saved = await updateMerchantPromotion(editing.id, payload);
      } else {
        return;
      }
      if (draftImage) {
        saved = await uploadMerchantPromotionImage(saved.id, draftImage, payload.image_alt ?? undefined);
      }
      setPromos((prev) => {
        const i = prev.findIndex((p) => p.id === saved.id);
        if (i === -1) return [...prev, saved];
        const next = prev.slice();
        next[i] = saved;
        return next;
      });
      closeDialog();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Failed to save promotion');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: MerchantPromotion) => {
    setBusyId(p.id);
    try {
      await deleteMerchantPromotion(p.id);
      setPromos((prev) => prev.filter((row) => row.id !== p.id));
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Failed to delete promotion');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (p: MerchantPromotion) => {
    setBusyId(p.id);
    try {
      const updated = await updateMerchantPromotion(p.id, { is_active: !p.is_active });
      setPromos((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Failed to toggle promotion');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteImage = async (p: MerchantPromotion) => {
    setBusyId(p.id);
    try {
      const updated = await deleteMerchantPromotionImage(p.id);
      setPromos((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      // Keep the open editor in sync so its thumbnail + live preview drop the
      // image right away (this now only runs from inside the edit dialog).
      setEditing((cur) => (cur && cur !== 'new' && cur.id === updated.id ? updated : cur));
      if (draftImagePreview) URL.revokeObjectURL(draftImagePreview);
      setDraftImage(null);
      setDraftImagePreview(null);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Failed to remove image');
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (p: MerchantPromotion, direction: -1 | 1) => {
    // Drop overlapping reorders so each runs against a settled order and the
    // rollback snapshot below is always the true pre-move state.
    if (reorderingRef.current) return;
    const idx = promos.findIndex((row) => row.id === p.id);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= promos.length) return;
    const snapshot = promos; // True pre-move order, captured before the swap.
    const next = promos.slice();
    [next[idx], next[target]] = [next[target], next[idx]];
    reorderingRef.current = true;
    setPromos(next); // Optimistic.
    try {
      const refreshed = await reorderMerchantPromotions(next.map((row) => row.id));
      setPromos(refreshed);
    } catch (e) {
      // Roll back to the pre-move order on failure.
      setPromos(snapshot);
      window.alert(e instanceof Error ? e.message : 'Failed to reorder');
    } finally {
      reorderingRef.current = false;
    }
  };

  // Copy for the shared ConfirmDialog, derived from whichever action is
  // pending. Enable-style confirms use the primary variant; anything that
  // hides, pauses, or deletes uses the danger variant.
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    switch (pendingAction.kind) {
      case 'toggle-enabled':
        return enabled
          ? {
              title: 'Hide all banners?',
              message: 'Customers will stop seeing every promo banner on their dashboard. Individual banners below stay saved — flip the switch back on to publish them again.',
              confirmLabel: 'Hide banners',
              variant: 'danger' as const,
            }
          : {
              title: 'Show banners to customers?',
              message: 'Live banners below will appear on the customer dashboard again on their next page load.',
              confirmLabel: 'Show banners',
              variant: 'primary' as const,
            };
      case 'toggle-active':
        return pendingAction.promo.is_active
          ? {
              title: 'Pause this banner?',
              message: `Customers will stop seeing "${pendingAction.promo.title}" until you activate it again.`,
              confirmLabel: 'Pause banner',
              variant: 'danger' as const,
            }
          : {
              title: 'Activate this banner?',
              message: `"${pendingAction.promo.title}" will show to customers on the dashboard within its schedule.`,
              confirmLabel: 'Activate banner',
              variant: 'primary' as const,
            };
      case 'delete':
        return {
          title: 'Delete this banner?',
          message: `"${pendingAction.promo.title}" and its impression stats will be permanently deleted. This can't be undone.`,
          confirmLabel: 'Delete banner',
          variant: 'danger' as const,
        };
      case 'delete-image':
        return {
          title: 'Remove this image?',
          message: 'The banner keeps its text and settings, but the uploaded image is removed right away.',
          confirmLabel: 'Remove image',
          variant: 'danger' as const,
        };
    }
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'toggle-enabled':
        void handleToggleEnabled();
        break;
      case 'toggle-active':
        void handleToggleActive(action.promo);
        break;
      case 'delete':
        void handleDelete(action.promo);
        break;
      case 'delete-image':
        void handleDeleteImage(action.promo);
        break;
    }
  };

  // Live preview inputs for the add/edit dialog. A freshly picked file wins;
  // otherwise fall back to the promotion's existing (resolved) artwork. The
  // CTA pill mirrors the customer banner — it only shows when a label AND a
  // destination are set.
  const previewImageUrl =
    draftImagePreview ??
    (editing && editing !== 'new' ? resolvePromoImageUrl(editing.image_url) : null);
  const previewShowCta = !!(
    draft.cta_label?.trim() && (draft.cta_to?.trim() || draft.cta_href?.trim())
  );
  const previewIsEmpty = !(
    previewImageUrl ||
    draft.title?.trim() ||
    draft.title_accent?.trim() ||
    draft.body?.trim() ||
    draft.badge?.trim()
  );

  return (
    <div className="space-y-4">
      {/* Master switch — collapses the entire banner system on the
          customer dashboard with one click. Sits above the per-row
          editor so merchants who want the dashboard banner-free
          never have to wade through individual pauses. */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900">Show banners on customer dashboard</p>
          <p className="mt-0.5 text-xs text-gray-500">
            {enabled
              ? 'Banners below are visible to your customers. Toggle off to hide them all at once.'
              : 'Banners are hidden from your customers. Individual edits below stay saved — flip on to publish again.'}
          </p>
        </div>
        <ToggleSwitch
          checked={enabled}
          onChange={() => setPendingAction({ kind: 'toggle-enabled' })}
          disabled={enabledSaving || loading}
          label="Show banners on customer dashboard"
        />
      </div>

      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Customer dashboard banners</h3>
          <p className="mt-0.5 text-xs text-gray-500">
            {!enabled
              ? 'Master switch above is off — customers do not see the banner right now. Edits below are still saved.'
              : `${liveCount > 0 ? `${liveCount} live · ` : ''}Banners are shown to your customers on the dashboard hero strip. Changes appear on the next page load.`}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2548AB] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add banner
        </button>
      </div>

      {loading && (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-center text-xs text-gray-500 shadow-sm">
          Loading banners…
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">{error}</div>
      )}

      {!loading && !error && promos.length === 0 && (
        <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-8 text-center">
          <p className="text-sm font-medium text-gray-700">No banners yet</p>
          <p className="mt-1 text-xs text-gray-500">
            Add a banner with an image, headline, and CTA to promote services, sales, or announcements.
          </p>
        </div>
      )}

      {!loading && promos.length > 0 && (
        <div className="space-y-3">
          {promos.map((p, idx) => {
            const status = statusLabel(p, enabled);
            const ctr = p.impressions > 0 ? ((p.clicks / p.impressions) * 100).toFixed(1) : '-';
            return (
              <div
                key={p.id}
                className="flex items-stretch gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="truncate text-sm font-semibold text-gray-900">{p.title}</h4>
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${status.cls}`}>
                      {status.text}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-gray-500">{p.body}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-gray-500">
                    <span><strong className="text-gray-700">{p.impressions.toLocaleString()}</strong> impressions</span>
                    <span><strong className="text-gray-700">{p.clicks.toLocaleString()}</strong> clicks</span>
                    <span><strong className="text-gray-700">{ctr}{p.impressions > 0 ? '%' : ''}</strong> CTR</span>
                    {p.valid_from && <span>From {formatMerchantDate(p.valid_from)}</span>}
                    {p.valid_until && <span>Until {formatMerchantDate(p.valid_until)}</span>}
                  </div>
                </div>
                <div className="flex flex-col items-end justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Move up"
                      disabled={idx === 0 || busyId === p.id}
                      onClick={() => handleMove(p, -1)}
                      className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>
                    </button>
                    <button
                      type="button"
                      title="Move down"
                      disabled={idx === promos.length - 1 || busyId === p.id}
                      onClick={() => handleMove(p, 1)}
                      className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPendingAction({ kind: 'toggle-active', promo: p })}
                      disabled={busyId === p.id}
                      className="inline-flex h-7 items-center rounded-lg border border-gray-200 bg-white px-2 text-[11px] font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                    >
                      {p.is_active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      disabled={busyId === p.id}
                      className="inline-flex h-7 items-center rounded-lg border border-gray-200 bg-white px-2 text-[11px] font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingAction({ kind: 'delete', promo: p })}
                      disabled={busyId === p.id}
                      className="inline-flex h-7 items-center rounded-lg border border-rose-200 bg-rose-50 px-2 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / edit dialog */}
      {editing !== null && (
        <div
          onClick={closeDialog}
          onKeyDown={handleDialogKeyDown}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl outline-none"
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h3 id={dialogTitleId} className="text-sm font-semibold text-gray-900">
                {editing === 'new' ? 'Add banner' : 'Edit banner'}
              </h3>
              <button
                type="button"
                onClick={closeDialog}
                className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                aria-label="Close"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto px-5 py-4">
              <div className="grid grid-cols-1 gap-4">
                {/* Live preview — the exact banner customers see, rendered from
                    the same PromoBannerFrame as the storefront and updating as
                    the merchant edits. */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                      Preview
                    </label>
                    <span className="text-[10px] text-gray-400">Live · how customers see it</span>
                  </div>
                  <div className="mt-2 rounded-2xl border border-gray-200 bg-slate-50 p-3">
                    <PromoBannerFrame
                      slide={{
                        imageUrl: previewImageUrl,
                        imageAlt: draft.image_alt?.trim() || draft.title?.trim() || 'Promotional banner',
                        badge: draft.badge?.trim() || undefined,
                        title: draft.title?.trim() || undefined,
                        titleAccent: draft.title_accent?.trim() || undefined,
                        body: draft.body?.trim() || undefined,
                        ctaLabel: draft.cta_label?.trim() || undefined,
                      }}
                      showCta={previewShowCta}
                      imgLoading="eager"
                    />
                    {previewIsEmpty && (
                      <p className="mt-2 text-center text-[10px] text-gray-400">
                        Add an image, headline, and body to see your banner take shape.
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                    Image
                  </label>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      {draftImagePreview ? (
                        <img src={draftImagePreview} alt="" className="h-full w-full object-cover" />
                      ) : editing !== 'new' && editing.image_url ? (
                        editing.image_url.startsWith(ILLUSTRATION_PREFIX) ? (
                          <IllustrationPreview url={editing.image_url} />
                        ) : (
                          <img src={editing.image_url} alt={editing.image_alt ?? ''} className="h-full w-full object-cover" />
                        )
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] text-gray-400">No image</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => onPickFile(e.target.files?.[0] ?? null)}
                        className="hidden"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex h-8 items-center rounded-lg bg-[#2548AB] px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1a3278]"
                        >
                          {(draftImagePreview || (editing !== 'new' && editing.image_url)) ? 'Replace image' : 'Upload image'}
                        </button>
                        {editing !== 'new' && editing.image_url && !draftImagePreview && (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ kind: 'delete-image', promo: editing })}
                            disabled={busyId === editing.id}
                            className="inline-flex h-8 items-center rounded-lg border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                          >
                            Remove image
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400">PNG / JPG, up to 4 MB. Recommended 16:5 aspect ratio.</p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">Badge</label>
                  <input
                    type="text"
                    value={draft.badge ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, badge: e.target.value }))}
                    placeholder="NEW, Support, Sale…"
                    maxLength={40}
                    className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                  <p className="mt-1 text-[10px] text-gray-400">Small uppercase pill above the headline. Leave blank to hide.</p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">Title<RequiredMark /></label>
                    <input
                      type="text"
                      required
                      value={draft.title ?? ''}
                      onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                      placeholder="Faster deliveries,"
                      maxLength={200}
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                    />
                    <p className="mt-1 text-[10px] text-gray-400">First line, rendered in white.</p>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">Title accent</label>
                    <input
                      type="text"
                      value={draft.title_accent ?? ''}
                      onChange={(e) => setDraft((d) => ({ ...d, title_accent: e.target.value }))}
                      placeholder="every time."
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                    />
                    <p className="mt-1 text-[10px] text-gray-400">Optional second line, rendered in the accent shade.</p>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">Body<RequiredMark /></label>
                  <textarea
                    rows={2}
                    required
                    value={draft.body ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
                    placeholder="Reliable tracking. Real-time updates. Delivered with care."
                    maxLength={500}
                    className="mt-1 w-full resize-none rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">CTA label</label>
                    <input
                      type="text"
                      value={draft.cta_label ?? ''}
                      onChange={(e) => setDraft((d) => ({ ...d, cta_label: e.target.value }))}
                      placeholder="Add order"
                      maxLength={60}
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">CTA destination (internal route)</label>
                    <input
                      type="text"
                      value={draft.cta_to ?? ''}
                      onChange={(e) => setDraft((d) => ({ ...d, cta_to: e.target.value }))}
                      placeholder="/customer/dashboard/orders"
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">External URL (alternative to CTA route)</label>
                  <input
                    type="url"
                    value={draft.cta_href ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, cta_href: e.target.value }))}
                    placeholder="https://example.com/promotion"
                    className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">Image alt text</label>
                  <input
                    type="text"
                    value={draft.image_alt ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, image_alt: e.target.value }))}
                    placeholder="Describe the image for screen readers"
                    className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">Valid from</label>
                    <input
                      type="datetime-local"
                      value={draft.valid_from ?? ''}
                      onChange={(e) => setDraft((d) => ({ ...d, valid_from: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600">Valid until</label>
                    <input
                      type="datetime-local"
                      value={draft.valid_until ?? ''}
                      onChange={(e) => setDraft((d) => ({ ...d, valid_until: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-gray-900">Active</p>
                    <p className="text-[11px] text-gray-500">Toggle off to pause without deleting.</p>
                  </div>
                  <ToggleSwitch
                    checked={!!draft.is_active}
                    onChange={(v) => setDraft((d) => ({ ...d, is_active: v }))}
                    label="Banner active"
                  />
                </div>

                {saveError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{saveError}</div>
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-5 py-3">
              <button
                type="button"
                onClick={closeDialog}
                disabled={saving}
                className="inline-flex h-9 items-center rounded-xl border border-gray-200 bg-white px-4 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2548AB] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:opacity-50"
              >
                {saving ? 'Saving…' : (editing === 'new' ? 'Create banner' : 'Save changes')}
              </button>
            </div>
          </div>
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

export default BannersTab;
