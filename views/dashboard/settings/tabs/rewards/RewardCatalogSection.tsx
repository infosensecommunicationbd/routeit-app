import React, { useEffect, useState } from 'react';
import RewardDialog from './RewardDialog';
import ActiveStatusBadge from '../../../../../components/common/ActiveStatusBadge';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { formatDiscount } from '../../../../tenant/customer/rewards/rewardsFormat';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import {
  fetchMerchantRewards,
  createMerchantReward,
  updateMerchantReward,
  deleteMerchantReward,
  type LoyaltyReward,
  type RewardInput,
} from '../../../../../services/loyalty';

/**
 * The reward catalog: offers a customer redeems with rewards. Owns
 * its own load / mutate state and the add-edit-delete dialog. Mirrors the rest
 * of the loyalty tab's card + feedback-line pattern.
 */

const primaryBtn =
  'px-5 py-2.5 bg-[#2548AB] text-white text-xs font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-50';

const RewardCatalogSection: React.FC = () => {
  // Format the fixed-amount branch in the merchant's own currency, sharing the
  // customer-facing formatDiscount so both surfaces read the same offer string.
  const { currency } = useMerchantBrand();
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LoyaltyReward | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  // Reward awaiting delete confirmation — replaces window.confirm so the
  // prompt matches the rest of the dashboard chrome.
  const [pendingDelete, setPendingDelete] = useState<LoyaltyReward | null>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchMerchantRewards();
      setRewards(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load rewards');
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

  const openEdit = (reward: LoyaltyReward) => {
    setEditing(reward);
    setMessage('');
    setDialogOpen(true);
  };

  const handleSave = async (input: RewardInput) => {
    if (editing) {
      const updated = await updateMerchantReward(editing.id, input);
      setRewards((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setMessage('Reward saved.');
    } else {
      const created = await createMerchantReward(input);
      setRewards((prev) => [...prev, created]);
      setMessage('Reward added.');
    }
    setDialogOpen(false);
    setEditing(null);
  };

  const handleDelete = async (reward: LoyaltyReward) => {
    setDeletingId(reward.id);
    setMessage('');
    setError('');
    try {
      await deleteMerchantReward(reward.id);
      setRewards((prev) => prev.filter((r) => r.id !== reward.id));
      setMessage('Reward deleted.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete reward');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
        <div>
          <h4 className="text-sm font-semibold text-gray-900">Reward catalog</h4>
          <p className="text-xs text-gray-500 mt-0.5">Offers customers redeem with their rewards balance</p>
        </div>
        <button type="button" onClick={openAdd} className={`${primaryBtn} shrink-0`}>
          Add reward
        </button>
      </div>

      <div className="p-6">
        {loading && (
          <p className="text-xs text-gray-500">Loading rewards...</p>
        )}

        {!loading && error && (
          <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && rewards.length === 0 && (
          <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-center">
            <p className="text-sm text-gray-600">No rewards yet — add one so customers can spend their rewards.</p>
            <button type="button" onClick={openAdd} className={`${primaryBtn} mt-4`}>
              Add reward
            </button>
          </div>
        )}

        {!loading && !error && rewards.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-medium uppercase tracking-wide text-gray-500">
                  <th className="pb-2 pr-4">Name</th>
                  <th className="pb-2 pr-4">Offer</th>
                  <th className="pb-2 pr-4">Cost</th>
                  <th className="pb-2 pr-4">Status</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rewards.map((reward) => (
                  <tr key={reward.id} className="text-gray-700">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-gray-900">{reward.name}</p>
                      {reward.description && (
                        <p className="text-[11px] text-gray-500">{reward.description}</p>
                      )}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">{formatDiscount(reward.discount_type, reward.discount_value, currency)}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{reward.cost_points} rewards</td>
                    <td className="py-3 pr-4">
                      <ActiveStatusBadge active={reward.is_active} />
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(reward)}
                        className="text-xs font-medium text-[#2548AB] hover:text-[#1a3278]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(reward)}
                        disabled={deletingId === reward.id}
                        className="ml-4 text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
                      >
                        {deletingId === reward.id ? 'Deleting…' : 'Delete'}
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
        <RewardDialog
          reward={editing}
          onClose={() => {
            setDialogOpen(false);
            setEditing(null);
          }}
          onSave={handleSave}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this reward?"
        message={pendingDelete ? `Customers will no longer be able to redeem "${pendingDelete.name}".` : undefined}
        confirmLabel="Delete reward"
        variant="danger"
        onConfirm={() => {
          if (!pendingDelete) return;
          const reward = pendingDelete;
          setPendingDelete(null);
          void handleDelete(reward);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};

export default RewardCatalogSection;
