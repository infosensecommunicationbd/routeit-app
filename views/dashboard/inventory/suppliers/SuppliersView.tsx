import React, { useCallback, useEffect, useState } from 'react';
import InventoryPageHeader from '../main/components/InventoryPageHeader';
import RequiredMark from '../../../../components/common/RequiredMark';
import { canDo, usePermissionsVersion } from '../../layout/permissions';
import {
  createSupplier,
  deleteSupplier,
  fetchSuppliers,
  restoreSupplier,
  updateSupplier,
  type ApiSupplier,
  type SupplierPayload,
} from '../../../../services/purchasing';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import EmptyState from '../../../../components/common/EmptyState';
import InlineLoader from '../../../../components/common/InlineLoader';

const inputCls = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm';
const labelCls = 'block text-[11px] font-medium uppercase tracking-wider text-gray-500';

interface SupplierFormState {
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  is_active: boolean;
}

const emptyForm: SupplierFormState = {
  name: '', contact_name: '', email: '', phone: '', address: '', notes: '', is_active: true,
};

function toForm(s: ApiSupplier): SupplierFormState {
  return {
    name: s.name,
    contact_name: s.contact_name ?? '',
    email: s.email ?? '',
    phone: s.phone ?? '',
    address: s.address ?? '',
    notes: s.notes ?? '',
    is_active: s.is_active,
  };
}

function toPayload(f: SupplierFormState): SupplierPayload {
  const blank = (v: string) => (v.trim() === '' ? null : v.trim());
  return {
    name: f.name.trim(),
    contact_name: blank(f.contact_name),
    email: blank(f.email),
    phone: blank(f.phone),
    address: blank(f.address),
    notes: blank(f.notes),
    is_active: f.is_active,
  };
}

/**
 * Supplier directory (Phase 3 purchasing). Suppliers are who purchase
 * orders are raised against and who a variant names as its preferred
 * source for reordering. Delete is a soft delete — the trash view
 * restores — because historical POs keep pointing at the supplier.
 */
const SuppliersView: React.FC = () => {
  usePermissionsVersion();
  const canManage = canDo('manageInventory');
  const [trashView, setTrashView] = useState(false);
  const [suppliers, setSuppliers] = useState<ApiSupplier[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ApiSupplier | null>(null);
  const [form, setForm] = useState<SupplierFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ApiSupplier | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(() => {
    setIsLoading(true);
    setError(null);
    fetchSuppliers(trashView ? 'only' : 'active')
      .then(({ suppliers }) => setSuppliers(suppliers))
      .catch((err: unknown) => {
        setSuppliers([]);
        setError(err instanceof Error ? err.message : 'Failed to load suppliers');
      })
      .finally(() => setIsLoading(false));
  }, [trashView]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setFormOpen(true); };
  const openEdit = (s: ApiSupplier) => { setEditing(s); setForm(toForm(s)); setFormOpen(true); };

  const handleSave = async () => {
    if (!form.name.trim()) { setError('Supplier name is required'); return; }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateSupplier(editing.id, toPayload(form));
        setFeedback(`Supplier "${form.name.trim()}" updated.`);
      } else {
        await createSupplier(toPayload(form));
        setFeedback(`Supplier "${form.name.trim()}" created.`);
      }
      setFormOpen(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save supplier');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setBusyId(pendingDelete.id);
    try {
      await deleteSupplier(pendingDelete.id);
      setFeedback(`Supplier "${pendingDelete.name}" moved to trash.`);
      setPendingDelete(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete supplier');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (s: ApiSupplier) => {
    setBusyId(s.id);
    try {
      await restoreSupplier(s.id);
      setFeedback(`Supplier "${s.name}" restored.`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore supplier');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="dashboard-page min-h-screen">
      <InventoryPageHeader
        title={trashView ? 'Suppliers trash' : 'Suppliers'}
        description="Who you buy stock from. Purchase orders and reorder suggestions are grouped by supplier."
      >
        {!trashView && canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[11px] font-medium text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Add supplier
          </button>
        )}
        <button
          type="button"
          onClick={() => setTrashView((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-1.5 text-[11px] font-medium text-gray-600 transition-all hover:bg-gray-50 hover:text-gray-700"
        >
          {trashView ? 'Back to active' : 'Trash'}
        </button>
      </InventoryPageHeader>

      {error && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button className="underline" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}
      {feedback && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{feedback}</span>
          <button className="underline" onClick={() => setFeedback(null)}>Dismiss</button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex justify-center py-14"><InlineLoader /></div>
        ) : suppliers.length === 0 ? (
          <EmptyState
            message={trashView ? 'Trash is empty.' : 'No suppliers yet.'}
            hint={trashView ? undefined : "Click 'Add supplier' to record who you buy stock from."}
          />
        ) : (
          <ul className="divide-y divide-gray-50">
            {suppliers.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <div className="min-w-[200px] flex-1">
                  <p className="text-sm font-medium text-gray-900" data-no-sentence-case="true">{s.name}</p>
                  <p className="text-[11px] text-gray-400">
                    {[s.contact_name, s.email, s.phone].filter(Boolean).join(' · ') || 'No contact details'}
                  </p>
                </div>
                {s.variant_count !== null && !trashView && (
                  <span className="text-xs text-gray-500">
                    {s.variant_count} preferred product{s.variant_count === 1 ? '' : 's'}
                  </span>
                )}
                <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  trashView ? 'bg-gray-100 text-gray-500' : s.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                }`}>
                  {trashView ? 'Deleted' : s.is_active ? 'Active' : 'Hidden'}
                </span>
                {canManage && (trashView ? (
                  <button
                    type="button"
                    disabled={busyId === s.id}
                    onClick={() => void handleRestore(s)}
                    className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#2548AB] hover:bg-blue-50 disabled:opacity-50"
                  >
                    Restore
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(s)}
                      className="rounded-lg px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold text-gray-900">{editing ? 'Edit supplier' : 'Add supplier'}</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelCls}>Name<RequiredMark /></label>
                <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Acme Supply Co." />
              </div>
              <div>
                <label className={labelCls}>Contact person</label>
                <input className={inputCls} value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Phone</label>
                <input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Email</label>
                <input className={inputCls} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Address</label>
                <input className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Notes</label>
                <textarea className={inputCls} rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Payment terms, delivery days…" />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                Active (shown in pickers)
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
              >
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Create supplier'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete supplier"
        message={pendingDelete
          ? `Delete supplier "${pendingDelete.name}"? Purchase orders already raised keep their history. You can restore it from the trash.`
          : undefined}
        confirmLabel="Delete"
        variant="danger"
        isBusy={pendingDelete ? busyId === pendingDelete.id : false}
        onConfirm={() => void handleDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};

export default SuppliersView;
