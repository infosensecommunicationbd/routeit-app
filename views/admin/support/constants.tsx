import type {
  PlatformTicketCategory,
  PlatformTicketPriority,
  PlatformTicketStatus,
} from '../../../services/platformSupport';
import { formatAdminDateTime } from '../formatters';

/** Admin-facing status labels — waiting_requester is the requester's turn. */
export const STATUS_LABELS: Record<PlatformTicketStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  waiting_requester: 'Waiting on requester',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const STATUS_OPTIONS: PlatformTicketStatus[] = ['open', 'in_progress', 'waiting_requester', 'resolved', 'closed'];

export const CATEGORY_LABELS: Record<PlatformTicketCategory, string> = {
  bug: 'Bug report',
  question: 'General question',
  billing: 'Billing',
  feature: 'Feature request',
  other: 'Other',
};

export const CATEGORY_OPTIONS: PlatformTicketCategory[] = ['bug', 'question', 'billing', 'feature', 'other'];

export const PRIORITY_LABELS: Record<PlatformTicketPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export const PRIORITY_OPTIONS: PlatformTicketPriority[] = ['low', 'medium', 'high', 'urgent'];

export const getStatusTone = (status: PlatformTicketStatus): string => {
  switch (status) {
    case 'open':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'in_progress':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'waiting_requester':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'resolved':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'closed':
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
};

export const getPriorityDot = (priority: PlatformTicketPriority): string => {
  switch (priority) {
    case 'urgent':
      return 'bg-rose-500';
    case 'high':
      return 'bg-orange-500';
    case 'medium':
      return 'bg-amber-400';
    case 'low':
    default:
      return 'bg-slate-300';
  }
};

export const formatRelativeTime = (iso: string | null): string => {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffMs = Date.now() - then;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatAdminDateTime(iso);
};

export const formatDateTime = (iso: string | null): string => formatAdminDateTime(iso, '—');

export const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const AVATAR_COLORS = ['bg-cyan-600', 'bg-indigo-600', 'bg-violet-600', 'bg-rose-600', 'bg-emerald-600', 'bg-amber-600'];

export const getAvatarColor = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};
