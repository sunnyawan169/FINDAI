import { useEffect, useMemo, useState } from 'react';
import { notificationApi } from '../services/api';
import LoadingState, { EmptyState, ErrorState } from '../components/States';
import {
  Inbox as InboxIcon, CheckCheck, UserCheck, Video, Info, Sparkles, ShieldCheck, FileText,
} from 'lucide-react';
import type { Notification } from '../types';

const TYPE_META: Record<string, { icon: any; classes: string }> = {
  CASE: { icon: FileText, classes: 'bg-ops-700/60 text-sky-300' },
  MATCH: { icon: UserCheck, classes: 'bg-amber-400/10 text-amber-300' },
  VERIFICATION: { icon: ShieldCheck, classes: 'bg-teal-500/10 text-teal-300' },
  ALERT: { icon: Video, classes: 'bg-red-500/10 text-red-400' },
  CAMERA: { icon: Video, classes: 'bg-red-500/10 text-red-400' },
  SUCCESS: { icon: CheckCheck, classes: 'bg-teal-500/10 text-teal-300' },
  AI: { icon: Sparkles, classes: 'bg-cyan-400/10 text-cyan-300' },
  INFO: { icon: Info, classes: 'bg-ops-700/60 text-sky-300' },
};

function timeAgo(iso: string | null): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function Inbox() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const res = await notificationApi.list(false);
      setNotifications(res.data || []);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Failed to load notifications.');
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const unreadCount = useMemo(() => notifications.filter(n => !n.read).length, [notifications]);

  const visible = useMemo(() => {
    // Unread first, newest first within each group
    const list = filter === 'unread' ? notifications.filter(n => !n.read) : notifications;
    return [...list].sort((a, b) => {
      if (a.read !== b.read) return a.read ? 1 : -1;
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
  }, [notifications, filter]);

  const handleOpen = async (n: Notification) => {
    if (n.read) return;
    try {
      await notificationApi.markRead(n.id);
      setNotifications(prev => prev.map(x => (x.id === n.id ? { ...x, read: true } : x)));
    } catch {}
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      setNotifications(prev => prev.map(x => ({ ...x, read: true })));
    } catch {}
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-100 flex items-center gap-2">
            <InboxIcon className="w-7 h-7 text-teal-300" /> Inbox
          </h1>
          <p className="text-base text-slate-400 mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-ops-600 bg-ops-800 p-0.5 text-xs font-medium">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-md transition ${filter === 'all' ? 'bg-ops-700/50 text-amber-300' : 'text-slate-400 hover:text-slate-300'}`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-3 py-1.5 rounded-md transition ${filter === 'unread' ? 'bg-ops-700/50 text-amber-300' : 'text-slate-400 hover:text-slate-300'}`}
            >
              Unread {unreadCount > 0 && <span className="ml-1 text-red-500">({unreadCount})</span>}
            </button>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-300 bg-ops-700/50 rounded-lg hover:bg-teal-400/10 transition"
            >
              <CheckCheck className="w-4 h-4" /> Mark all read
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState message={filter === 'unread' ? 'No unread notifications.' : 'Your inbox is empty. Updates about your cases will appear here.'} />
      ) : (
        <div className="space-y-2">
          {visible.map(n => {
            const meta = TYPE_META[n.type] || TYPE_META.INFO;
            const Icon = meta.icon;
            return (
              <div
                key={n.id}
                onClick={() => handleOpen(n)}
                className={`bg-ops-800 rounded-2xl border p-5 flex gap-3 cursor-pointer transition ${
                  n.read ? 'border-ops-600 opacity-75 hover:opacity-100' : 'border-ops-600 bg-ops-700/50/30 hover:shadow-md'
                }`}
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${meta.classes}`}>
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-base ${n.read ? 'font-medium text-slate-200' : 'font-bold text-slate-100'}`}>{n.title}</p>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">{timeAgo(n.created_at)}</span>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-amber-400" title="Unread" />}
                    </div>
                  </div>
                  {n.message && (
                    <p className="text-sm text-slate-400 mt-1 whitespace-pre-line">{n.message}</p>
                  )}
                  <p className="text-xs text-slate-500 mt-1.5 uppercase tracking-wide">{n.type}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
