import React, { useEffect, useState } from 'react';
import { useTranslator } from '../../../../services/i18n';

/*
 * Audit - Offline banner + queue primitive
 *   Listens to navigator.online/offline. When offline, renders a sticky banner
 *   at the top of the driver shell. A small offline queue helper at the
 *   bottom of this file buffers write-type requests and replays them when
 *   connectivity returns - components that mutate state while offline should
 *   call `enqueueOfflineAction` instead of calling the API directly.
 */

const OfflineBanner: React.FC = () => {
  const { t } = useTranslator();
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [queued, setQueued] = useState(getOfflineQueueLength());

  useEffect(() => {
    const on = () => { setOnline(true); void flushOfflineQueue().then(() => setQueued(getOfflineQueueLength())); };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const tick = window.setInterval(() => setQueued(getOfflineQueueLength()), 5000);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.clearInterval(tick);
    };
  }, []);

  if (online && queued === 0) return null;

  return (
    <div className={`sticky top-0 z-40 text-center text-[11px] font-semibold py-1.5 ${online ? 'bg-amber-50 text-amber-800' : 'bg-rose-600 text-white'}`}>
      {online
        ? `${queued} action${queued === 1 ? '' : 's'} will sync as soon as you're back online (${t('common.loading')})`
        : 'You are offline - changes will sync automatically when connection returns.'}
    </div>
  );
};

export default OfflineBanner;

/* ===================================================================
 * Offline queue - fire-and-forget persistence layer for write actions.
 * =================================================================== */

type QueuedAction = {
  id: string;
  method: string;
  url: string;
  body?: unknown;
  headers?: Record<string, string>;
  createdAt: number;
};

const QUEUE_KEY = 'routeit_driver_offline_queue';

function readQueue(): QueuedAction[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedAction[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedAction[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    /* quota exceeded - drop the queue */
  }
}

export function getOfflineQueueLength(): number {
  return readQueue().length;
}

export function enqueueOfflineAction(action: Omit<QueuedAction, 'id' | 'createdAt'>): void {
  const queue = readQueue();
  queue.push({ ...action, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, createdAt: Date.now() });
  writeQueue(queue);
}

export async function flushOfflineQueue(): Promise<void> {
  const queue = readQueue();
  if (queue.length === 0) return;
  const remaining: QueuedAction[] = [];
  for (const action of queue) {
    try {
      const res = await fetch(action.url, {
        method: action.method,
        headers: action.headers,
        body: action.body ? JSON.stringify(action.body) : undefined,
      });
      if (!res.ok) remaining.push(action);
    } catch {
      remaining.push(action);
    }
  }
  writeQueue(remaining);
}
