import React, { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import {
  deleteAdminPlatformTicket,
  fetchAdminPlatformTickets,
  replyAdminPlatformTicket,
  updateAdminPlatformTicket,
  updateAdminPlatformTicketStatus,
  type PlatformTicket,
  type PlatformTicketCategory,
  type PlatformTicketPriority,
  type PlatformTicketStatus,
} from '../../services/platformSupport';
import AdminTicketConversation from './support/components/AdminTicketConversation';
import AdminTicketList from './support/components/AdminTicketList';
import AdminTicketSidebar from './support/components/AdminTicketSidebar';
import { ADMIN_TIMES_CAPTION } from './formatters';
import { CATEGORY_LABELS, CATEGORY_OPTIONS, PRIORITY_LABELS, PRIORITY_OPTIONS, STATUS_LABELS, STATUS_OPTIONS } from './support/constants';

type StatusFilter = PlatformTicketStatus | 'all';

/** Statuses that count toward the "needs attention" header total (mirrors
 *  the backend ATTENTION_STATUSES). */
const ATTENTION_STATUSES: PlatformTicketStatus[] = ['open', 'in_progress'];
const needsAttention = (status: PlatformTicketStatus) => ATTENTION_STATUSES.includes(status);

const filterSelectClass =
  'rounded-lg border border-gray-200 bg-white px-2.5 py-[7px] text-[12px] font-semibold text-gray-700 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20';

/**
 * /admin/support-tickets — the super-admin inbox for the platform
 * support channel (Help Center requests from merchants and guests).
 * Filters are server-side; the list refetches when they change.
 */
const AdminSupportTicketsView: React.FC = () => {
  const [tickets, setTickets] = useState<PlatformTicket[]>([]);
  const [openCount, setOpenCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<PlatformTicketCategory | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<PlatformTicketPriority | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  // Dedicated flag so the header button only reads "Marking…" during an
  // actual resolve — not during sidebar status/priority changes or delete.
  const [resolveBusy, setResolveBusy] = useState(false);
  // Pending mutation awaiting the user's confirmation in the shared
  // ConfirmDialog: delete, a sidebar status change, or the one-click resolve.
  // Priority changes stay unconfirmed (deliberate).
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'delete' }
    | { kind: 'status'; status: PlatformTicketStatus }
    | { kind: 'resolve' }
    | null
  >(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Debounce the search box into the server-side filter.
  useEffect(() => {
    const handle = window.setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchAdminPlatformTickets({
      status: statusFilter,
      category: categoryFilter || undefined,
      priority: priorityFilter || undefined,
      search: search || undefined,
      per_page: 100,
    })
      .then((data) => {
        if (cancelled) return;
        setTickets(data.tickets);
        setOpenCount(data.open_count);
        setTotal(data.pagination.total);
        setError(null);
        setSelectedId((current) => {
          if (current && data.tickets.some((ticket) => ticket.id === current)) return current;
          return data.tickets[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load tickets');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [statusFilter, categoryFilter, priorityFilter, search]);

  const selected = useMemo(
    () => tickets.find((ticket) => ticket.id === selectedId) ?? null,
    [tickets, selectedId],
  );

  // Any server-side filter narrowing the result set — drives the
  // filtered-vs-generic empty state and the header count wording.
  const filtersActive = statusFilter !== 'all' || categoryFilter !== '' || priorityFilter !== '' || search !== '';

  const upsertTicket = (ticket: PlatformTicket) => {
    setTickets((current) => current.map((row) => (row.id === ticket.id ? ticket : row)));
  };

  const withBusy = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteAdminPlatformTicket(selected.id);
      setTickets((current) => current.filter((row) => row.id !== selected.id));
      setTotal((value) => Math.max(0, value - 1));
      if (needsAttention(selected.status)) setOpenCount((value) => Math.max(0, value - 1));
      setSelectedId(null);
      setPendingAction(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete ticket');
    } finally {
      setBusy(false);
    }
  };

  // Original status-change mutation — runs only after the ConfirmDialog.
  const applyStatusChange = (status: PlatformTicketStatus) => {
    if (!selected) return;
    void withBusy(async () => {
      const previous = selected.status;
      const updated = await updateAdminPlatformTicketStatus(selected.id, status);
      upsertTicket(updated);
      const delta = (needsAttention(updated.status) ? 1 : 0) - (needsAttention(previous) ? 1 : 0);
      if (delta !== 0) setOpenCount((value) => Math.max(0, value + delta));
    });
  };

  // Original one-click resolve — runs only after the ConfirmDialog.
  const performResolve = () => {
    if (!selected) return;
    setResolveBusy(true);
    const previous = selected.status;
    void withBusy(async () => {
      const updated = await updateAdminPlatformTicketStatus(selected.id, 'resolved');
      upsertTicket(updated);
      if (needsAttention(previous)) setOpenCount((value) => Math.max(0, value - 1));
    }).finally(() => setResolveBusy(false));
  };

  // Copy for the shared ConfirmDialog, derived from the pending action.
  // Closing gets danger wording (the requester can no longer reply); every
  // other status move is a routine primary confirm.
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    switch (pendingAction.kind) {
      case 'delete':
        return {
          title: 'Delete this ticket?',
          message: selected
            ? `${selected.ticket_number} — ${selected.subject}. This permanently removes the conversation for the requester too.`
            : undefined,
          confirmLabel: 'Delete ticket',
          variant: 'danger' as const,
        };
      case 'status':
        return pendingAction.status === 'closed'
          ? {
              title: 'Close this ticket?',
              message: 'The requester can no longer reply once it is closed.',
              confirmLabel: 'Close ticket',
              variant: 'danger' as const,
            }
          : {
              title: `Change status to "${STATUS_LABELS[pendingAction.status]}"?`,
              message: 'The requester sees the updated status on their ticket page.',
              confirmLabel: 'Change status',
              variant: 'primary' as const,
            };
      case 'resolve':
        return {
          title: 'Mark this ticket as solved?',
          message: 'The requester sees it as resolved. They can still reply if they need more help.',
          confirmLabel: 'Mark as solved',
          variant: 'primary' as const,
        };
    }
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    if (action.kind === 'delete') {
      // Keep the dialog open — handleDelete closes it on success and surfaces
      // the error inside the dialog on failure (existing behaviour).
      void handleDelete();
      return;
    }
    setPendingAction(null);
    if (action.kind === 'status') applyStatusChange(action.status);
    if (action.kind === 'resolve') performResolve();
  };

  return (
    <div className="flex flex-col lg:h-[calc(100vh-3rem)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Support tickets</h2>
          <p className="text-[12px] font-medium text-gray-500">
            {`Requests from merchants and help center visitors. ${openCount} need attention · ${total} ${filtersActive ? 'matching' : 'total'}.`}
          </p>
          <p className="text-[11px] text-gray-400">{ADMIN_TIMES_CAPTION}</p>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {(['all', ...STATUS_OPTIONS] as StatusFilter[]).map((filter) => {
          const active = statusFilter === filter;
          return (
            <button
              key={filter}
              type="button"
              onClick={() => setStatusFilter(filter)}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                active
                  ? 'border-[#2548AB] bg-[#2548AB] text-white'
                  : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
              }`}
            >
              {filter === 'all' ? 'All' : STATUS_LABELS[filter]}
            </button>
          );
        })}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as PlatformTicketCategory | '')}
            aria-label="Filter by category"
            className={filterSelectClass}
          >
            <option value="">All categories</option>
            {CATEGORY_OPTIONS.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as PlatformTicketPriority | '')}
            aria-label="Filter by priority"
            className={filterSelectClass}
          >
            <option value="">All priorities</option>
            {PRIORITY_OPTIONS.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search number, subject, requester…"
            aria-label="Search tickets"
            className="w-64 rounded-lg border border-gray-200 bg-white px-3 py-[7px] text-[12px] font-medium text-gray-800 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
          />
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-gray-200 bg-white p-12 text-center shadow-sm">
          <p className="text-[13px] font-semibold text-gray-400">Loading tickets…</p>
        </div>
      ) : tickets.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-gray-200 bg-white p-12 shadow-sm">
          {filtersActive ? (
            <EmptyState
              message="No tickets match"
              hint="Adjust the filters or search to widen the results."
            />
          ) : (
            <EmptyState
              message="No support tickets"
              hint="New requests from the help center will appear here."
            />
          )}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
          <div className="max-h-[55vh] shrink-0 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2.5 shadow-sm lg:max-h-none lg:w-[300px]">
            <AdminTicketList tickets={tickets} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
          <div className="flex h-[520px] min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm lg:h-auto lg:flex-1">
            {selected ? (
              <AdminTicketConversation
                key={selected.id}
                ticket={selected}
                onReply={async (text, images) => {
                  const previous = selected.status;
                  const updated = await replyAdminPlatformTicket(selected.id, text, images);
                  upsertTicket(updated);
                  const delta = (needsAttention(updated.status) ? 1 : 0) - (needsAttention(previous) ? 1 : 0);
                  if (delta !== 0) setOpenCount((value) => Math.max(0, value + delta));
                }}
                resolveBusy={resolveBusy}
                onResolve={() => setPendingAction({ kind: 'resolve' })}
              />
            ) : (
              <EmptyState message="Select a ticket" hint="Pick a request from the list to read it." />
            )}
          </div>
          <div className="shrink-0 overflow-y-auto lg:w-[280px]">
            {selected && (
              <AdminTicketSidebar
                ticket={selected}
                busy={busy}
                onStatusChange={(status) => {
                  // The select is controlled by ticket.status, so it keeps the
                  // current value until the change is confirmed and applied.
                  if (status !== selected.status) setPendingAction({ kind: 'status', status });
                }}
                onPriorityChange={(priority) =>
                  void withBusy(async () => {
                    const updated = await updateAdminPlatformTicket(selected.id, { priority });
                    upsertTicket(updated);
                  })
                }
                onDelete={() => {
                  setDeleteError(null);
                  setPendingAction({ kind: 'delete' });
                }}
              />
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        error={pendingAction?.kind === 'delete' ? deleteError : undefined}
        confirmLabel={pendingCopy?.confirmLabel}
        variant={pendingCopy?.variant}
        isBusy={busy}
        onConfirm={runPendingAction}
        onCancel={() => {
          if (!busy) setPendingAction(null);
        }}
      />
    </div>
  );
};

export default AdminSupportTicketsView;
