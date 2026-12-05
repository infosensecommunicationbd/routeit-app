import React from 'react';
import {
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../../../data/mockDashboardData';

// Single source for "5m ago / 2h ago" formatting — shared with the rest of the
// dashboard. Re-exported so support components can keep importing it from here.
export { formatRelativeTime } from '../../../utils/relativeTime';

/* ── Local types ── */
export type StatusFilter = SupportTicketStatus | 'all';

/* ── Static options ── */
export const statusOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'waiting_customer', label: 'Waiting' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export const categoryOptions: Array<{ value: SupportTicketCategory; label: string }> = [
  { value: 'technical', label: 'Technical issue' },
  { value: 'billing', label: 'Billing & payout' },
  { value: 'delivery', label: 'Delivery operations' },
  { value: 'order', label: 'Order' },
  { value: 'inventory', label: 'Inventory / products' },
  { value: 'account', label: 'Account access' },
  { value: 'integration', label: 'API / integrations' },
  { value: 'other', label: 'Other' },
];

export const priorityOptions: Array<{ value: SupportTicketPriority; label: string }> = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

/* ── Pure helpers ── */
export const getStatusTone = (status: SupportTicketStatus) => {
  switch (status) {
    case 'open': return 'text-blue-700 bg-blue-50 border-blue-200';
    case 'in_progress': return 'text-violet-700 bg-violet-50 border-violet-200';
    case 'waiting_customer': return 'text-amber-700 bg-amber-50 border-amber-200';
    case 'resolved': return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    case 'closed': return 'text-gray-500 bg-gray-100 border-gray-200';
    default: return 'text-gray-500 bg-gray-50 border-gray-200';
  }
};

/**
 * Structured status tone map — the single source for the support status
 * badge/dot styling and its sentence-case label. Shared across the merchant,
 * driver, and customer support surfaces (re-exported from their local
 * constants). `getStatusTone` above returns just the combined badge class
 * string; this keeps label + dot alongside it for tab bars and pills.
 */
export const statusTones: Record<SupportTicketStatus, { label: string; text: string; bg: string; border: string; dot: string }> = {
  open:              { label: 'Open',          text: 'text-blue-700',    bg: 'bg-blue-50',    border: 'border-blue-200',    dot: 'bg-blue-500' },
  in_progress:       { label: 'In progress',   text: 'text-violet-700',  bg: 'bg-violet-50',  border: 'border-violet-200',  dot: 'bg-violet-500' },
  waiting_customer:  { label: 'Waiting',       text: 'text-amber-700',   bg: 'bg-amber-50',   border: 'border-amber-200',   dot: 'bg-amber-500' },
  resolved:          { label: 'Resolved',      text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  closed:            { label: 'Closed',        text: 'text-gray-500',    bg: 'bg-gray-100',   border: 'border-gray-200',    dot: 'bg-gray-400' },
};

export const getPriorityDot = (priority: SupportTicketPriority) => {
  switch (priority) {
    case 'urgent': return 'bg-red-500';
    case 'high': return 'bg-orange-500';
    case 'medium': return 'bg-amber-400';
    case 'low': return 'bg-emerald-400';
    default: return 'bg-gray-300';
  }
};

export const getPriorityTone = (priority: SupportTicketPriority) => {
  switch (priority) {
    case 'urgent': return 'text-red-700 bg-red-50 border-red-200';
    case 'high': return 'text-orange-700 bg-orange-50 border-orange-200';
    case 'medium': return 'text-amber-700 bg-amber-50 border-amber-200';
    case 'low': return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    default: return 'text-gray-500 bg-gray-100 border-gray-200';
  }
};

export const getPriorityRowAccent = (priority: SupportTicketPriority) => {
  switch (priority) {
    case 'urgent': return 'border-l-2 border-l-red-500';
    case 'high': return 'border-l-2 border-l-orange-400';
    default: return 'border-l-2 border-l-transparent';
  }
};

export const prettifyStatus = (status: SupportTicketStatus) => status.replace(/_/g, ' ');

export const formatTimeUntil = (date: Date) => {
  const diff = date.getTime() - Date.now();
  if (diff <= 0) return 'overdue';
  const mins = Math.floor(diff / (1000 * 60));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
};

export const getInitials = (name: string) => name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

export const avatarColors: Record<string, string> = {
  A: 'bg-rose-500', B: 'bg-orange-500', C: 'bg-amber-500', D: 'bg-emerald-500',
  E: 'bg-teal-500', F: 'bg-cyan-500', G: 'bg-blue-500', H: 'bg-indigo-500',
  I: 'bg-violet-500', J: 'bg-purple-500', K: 'bg-fuchsia-500', L: 'bg-pink-500',
  M: 'bg-sky-500', N: 'bg-lime-600', O: 'bg-rose-600', Y: 'bg-[#2548AB]',
};

export const getAvatarColor = (name: string) => avatarColors[name.charAt(0).toUpperCase()] || 'bg-gray-500';

export const getCategoryIcon = (category: SupportTicketCategory) => {
  switch (category) {
    case 'billing': return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />;
    case 'delivery': return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 00-.879-2.121l-2.007-2.008a2.999 2.999 0 00-2.12-.879H14.25M2.25 6h9" />;
    case 'technical': return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.42 15.17l-5.1-5.1m0 0L3.07 12.32a2.25 2.25 0 003.182 3.182l2.25-2.25zM15.17 11.42l5.1 5.1m0 0l-2.25 2.25a2.25 2.25 0 01-3.182-3.182l2.25-2.25z" />;
    case 'integration': return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.25 9.75L16.5 12l-2.25 2.25m-4.5 0L7.5 12l2.25-2.25M6 20.25h12A2.25 2.25 0 0020.25 18V6A2.25 2.25 0 0018 3.75H6A2.25 2.25 0 003.75 6v12A2.25 2.25 0 006 20.25z" />;
    case 'order': return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" />;
    case 'inventory': return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />;
    case 'account': return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.75 5.25a3 3 0 11-6 0 3 3 0 016 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />;
    default: return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />;
  }
};

/* ------------------------------------------------------------------ */
/* "Ticket for" — the party a ticket belongs to                        */
/* ------------------------------------------------------------------ */

/** What the merchant picks when raising a ticket. Customer and driver name a
 *  party (and unlock the picker + order field); admin routes to the Routeit
 *  team; general is about nothing in particular. Values map straight onto the
 *  API's `source`, so a ticket a customer raised themselves already carries
 *  the same 'customer' tag with no extra plumbing. */
export const TICKET_FOR_OPTIONS: Array<{ value: 'customer' | 'driver' | 'admin' | 'other'; label: string }> = [
  { value: 'customer', label: 'Customer' },
  { value: 'driver', label: 'Driver' },
  { value: 'admin', label: 'Admin' },
  { value: 'other', label: 'General / other' },
];

/** Tag wording + tone per source. Shared so the list, the detail header and
 *  any future surface can never disagree about what a ticket is tagged. */
export const SOURCE_TAG: Record<string, { label: string; tone: string }> = {
  customer: { label: 'Customer', tone: 'bg-blue-50 text-blue-600' },
  driver:   { label: 'Driver',   tone: 'bg-purple-50 text-purple-600' },
  admin:    { label: 'Admin',    tone: 'bg-amber-50 text-amber-700' },
  merchant: { label: 'Merchant', tone: 'bg-slate-100 text-slate-600' },
  staff:    { label: 'Staff',    tone: 'bg-slate-100 text-slate-600' },
  system:   { label: 'System',   tone: 'bg-slate-100 text-slate-600' },
  other:    { label: 'General',  tone: 'bg-slate-100 text-slate-600' },
};

export const sourceTag = (source?: string) => (source ? SOURCE_TAG[source] : undefined);
