import React, { useEffect, useState } from 'react';
import PublicCodeDialog from './PublicCodeDialog';
import ActiveStatusBadge from '../../../../../components/common/ActiveStatusBadge';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { formatDiscount } from '../../../../tenant/customer/rewards/rewardsFormat';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import {
  fetchMerchantCodes,
  createMerchantCode,
  updateMerchantCode,
  deleteMerchantCode,
  type PublicCode,
  type PublicCodeInput,
} from '../../../../../services/loyalty';

/**
 * Public codes: shared promo codes the merchant can advertise on the customer
 * dashboard and apply at checkout (no rewards spent). Owns its own load / mutate
 * state and the add-edit-delete dialog, mirroring RewardCatalogSection.
 */

const primaryBtn =
  'px-5 py-2.5 bg-[#2548AB] text-white text-xs font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-50';

// "3 / 100" with a real limit, "3 / ∞" when unlimited.
const formatUsage = (code: PublicCode): string =>
  `${code.times_used} / ${code.usage_limit != null ? code.usage_limit : '∞'}`;

const PublicCodesSection: React.FC = () => {
  // Format the fixed-amount branch in the merchant's own currency, sharing the
  // customer-facing formatDiscount so both surfaces read the same offer string.
  const { currency } = useMerchantBrand();
  const [codes, setCodes] = useState<PublicCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PublicCode | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  // Code awaiting delete confirmation — replaces window.confirm so the
  // prompt matches the rest of the dashboard chrome.
  const [pendingDelete, setPendingDelete] = useState<PublicCode | null>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchMerchantCodes();
      setCodes(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load codes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const openAdd = () => {
    setEditing(null);
    setMessage('');
    setDialogOpen(true);
  };

  const openEdit = (code: PublicCode) => {
    setEditing(code);
    setMessage('');
    setDialogOpen(true);
  };

  const handleSave = async (input: PublicCodeInput) => {
    if (editing) {
      const updated = await updateMerchantCode(editing.id, input);
      setCodes((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setMessage('Code saved.');
    } else {
      const created = await createMerchantCode(input);
      setCodes((prev) => [...prev, created]);
      setMessage('Code added.');
    }
    setDialogOpen(false);
    setEditing(null);
  };

  const handleDelete = async (code: PublicCode) => {
    setDeletingId(code.id);
    setMessage('');
    setError('');
    try {
      await deleteMerchantCode(code.id);
      setCodes((prev) => prev.filter((c) => c.id !== code.id));
      setMessage('Code deleted.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete code');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
        <div>
          {/* "Coupon codes" is the one canonical name for these across the
              app — the checkout card, receipts, and the customer Rewards page
              all use it, so Settings must not introduce a different term. */}
          <h4 className="text-sm font-semibold text-gray-900">Coupon codes</h4>
          <p className="text-xs text-gray-500 mt-0.5">Shared coupon codes customers apply at checkout — no rewards spent</p>
        </div>
        <button type="button" onClick={openAdd} className={`${primaryBtn} shrink-0`}>
          Add code
        </button>
      </div>

      <div className="p-6">
        {loading && (
          <p className="text-xs text-gray-500">Loading codes...</p>
        )}

        {!loading && error && (
          <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && codes.length === 0 && (
          <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-center">
            <p className="text-sm text-gray-600">No coupon codes yet — add one to run a promotion you can share with customers.</p>
            <button type="button" onClick={openAdd} className={`${primaryBtn} mt-4`}>
              Add code
            </button>
          </div>
        )}

        {!loading && !error && codes.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-medium uppercase tracking-wide text-gray-500">
                  <th className="pb-2 pr-4">Code</th>
                  <th className="pb-2 pr-4">Offer</th>
                  <th className="pb-2 pr-4">Used</th>
                  <th className="pb-2 pr-4">Status</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {codes.map((code) => (
                  <tr key={code.id} className="text-gray-700">
                    <td className="py-3 pr-4">
                      <p className="font-mono font-medium tracking-wide text-gray-900">{code.code}</p>
                      {code.name && (
                        <p className="text-[11px] text-gray-500">{code.name}</p>
                      )}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">{formatDiscount(code.discount_type, code.discount_value, currency)}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{formatUsage(code)}</td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ActiveStatusBadge active={code.is_active} />
                        {code.is_public && (
                          <span className="inline-flex items-center rounded-full bg-[#2548AB]/10 px-2 py-0.5 text-[11px] font-medium text-[#2548AB]">
                            Advertised
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(code)}
                        className="text-xs font-medium text-[#2548AB] hover:text-[#1a3278]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(code)}
                        disabled={deletingId === code.id}
                        className="ml-4 text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
                      >
                        {deletingId === code.id ? 'Deleting…' : 'Delete'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {message && !loading && (
          <p className="mt-4 text-xs font-medium text-emerald-600">{message}</p>
        )}
      </div>

      {dialogOpen && (
        <PublicCodeDialog
          code={editing}
          onClose={() => {
            setDialogOpen(false);
            setEditing(null);
          }}
          onSave={handleSave}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this coupon code?"
        message={pendingDelete ? `Customers will no longer be able to apply "${pendingDelete.code}" at checkout.` : undefined}
        confirmLabel="Delete code"
        variant="danger"
        onConfirm={() => {
          if (!pendingDelete) return;
          const code = pendingDelete;
          setPendingDelete(null);
          void handleDelete(code);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};

export default PublicCodesSection;
