'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck } from 'lucide-react';
import { apiFetch, endpoints } from '@/lib/api';
import type { AppNotification } from '@/lib/types';
import { relativeTime } from '@/lib/utils';

export function NotificationBell() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  const load = () => {
    void apiFetch<AppNotification[]>(endpoints.notifications)
      .then(setItems)
      .catch(() => setItems([]));
  };

  useEffect(load, []);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (container.current && !container.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const unread = items.filter((item) => !item.is_read).length;

  const markAll = async () => {
    await apiFetch(endpoints.notifications + '/read-all', { method: 'PATCH' }).catch(() => undefined);
    load();
  };

  const markOne = async (id: string) => {
    await apiFetch(`${endpoints.notifications}/${id}/read`, { method: 'PATCH' }).catch(() => undefined);
    load();
  };

  return (
    <div className="relative" ref={container}>
      <button
        onClick={() => setOpen((value) => !value)}
        className="relative rounded-xl p-2 text-navy-800 hover:bg-slate-100"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-semibold text-navy-900">Notifications</p>
            <button onClick={() => void markAll()} className="flex items-center gap-1 text-xs font-semibold text-cyan-600 hover:text-cyan-500">
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">No notifications yet.</p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  onClick={() => { if (!item.is_read) void markOne(item.id); }}
                  className={`block w-full border-b border-slate-50 px-4 py-3 text-left transition hover:bg-slate-50 ${item.is_read ? '' : 'bg-cyan-50/50'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-navy-900">{item.title}</p>
                    {!item.is_read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-cyan-500" />}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{relativeTime(item.created_at)}</p>
                </button>
              ))
            )}
          </div>
          <Link href="/dashboard" onClick={() => setOpen(false)} className="block bg-slate-50 py-2.5 text-center text-xs font-semibold text-cyan-600 hover:bg-slate-100">
            View all updates
          </Link>
        </div>
      )}
    </div>
  );
}
