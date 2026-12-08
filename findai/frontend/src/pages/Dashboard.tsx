import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { dashboardApi, alertApi, notificationApi, myReportsApi } from '../services/api';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/States';
import type { DashboardStats, CameraAlert, Notification } from '../types';
import {
  Users, UserCheck, ShieldCheck, AlertTriangle, Camera, Bell, CheckCircle,
  FileText, ArrowRight, PlusCircle, MapPin, Clock, Inbox,
} from 'lucide-react';

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [alerts, setAlerts] = useState<CameraAlert[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [myMissingCount, setMyMissingCount] = useState(0);
  const [myFoundCount, setMyFoundCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) return; // Wait for auth to be ready
    setLoading(true);
    try {
      const promises: Promise<any>[] = [
        dashboardApi.stats(),
        alertApi.list().catch(() => ({ data: [] })),
        notificationApi.list(false).catch(() => ({ data: [] })),
      ];

      if (!isAdmin) {
        promises.push(myReportsApi.missing().catch(() => ({ data: [] })));
        promises.push(myReportsApi.found().catch(() => ({ data: [] })));
      }

      const results = await Promise.all(promises);
      setStats(results[0].data);
      setAlerts((results[1].data || []).slice(0, 5));
      setNotifications(results[2].data || []);

      if (!isAdmin && results.length > 3) {
        setMyMissingCount(results[3].data?.length || 0);
        setMyFoundCount(results[4].data?.length || 0);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [user, isAdmin]);

  if (loading) return <LoadingState />;

  // If admin visits /, redirect suggestion
  if (isAdmin) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-ops-800 via-ops-900 to-ops-800 border border-ops-700 rounded-2xl p-8 text-slate-100">
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="w-6 h-6 text-amber-400" />
            <span className="text-[10px] font-mono font-semibold uppercase tracking-wider bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/40 px-2 py-0.5 rounded">Admin Panel</span>
          </div>
          <h1 className="text-3xl font-bold">Welcome back, {user?.name?.split(' ')[0] || 'Admin'}</h1>
          <p className="text-slate-400 mt-1.5 text-xl font-medium">Manage the FindAI platform and monitor all activities.</p>
          <div className="flex gap-3 mt-5">
            <Link to="/admin" className="px-4 py-2 bg-amber-400 text-ops-950 rounded-lg text-sm font-semibold hover:bg-amber-300 transition flex items-center gap-2">
              <ArrowRight className="w-4 h-4" /> Open Admin Dashboard
            </Link>
            <Link to="/admin/live-camera" className="px-4 py-2 bg-ops-700/70 text-teal-300 rounded-lg text-sm font-medium hover:bg-ops-700 transition flex items-center gap-2">
              <Camera className="w-4 h-4" /> Live Camera
            </Link>
          </div>
        </div>

        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
            <StatCard label="Missing Cases" value={stats.total_missing} icon={<Users className="w-6 h-6" />} color="text-amber-400" />
            <StatCard label="Found Reports" value={stats.total_found} icon={<UserCheck className="w-6 h-6" />} color="text-sky-300" />
            <StatCard label="Potential Matches" value={stats.potential_matches} icon={<AlertTriangle className="w-6 h-6" />} color="text-amber-300" />
            <StatCard label="Verified" value={stats.verified_matches} icon={<CheckCircle className="w-6 h-6" />} color="text-teal-300" />
            <StatCard label="Active Cameras" value={stats.active_cameras} icon={<Camera className="w-6 h-6" />} color="text-slate-300" />
            <StatCard label="Active Alerts" value={stats.active_alerts} icon={<Bell className="w-6 h-6" />} color="text-red-400" />
            <StatCard label="Resolved" value={stats.resolved_cases} icon={<ShieldCheck className="w-6 h-6" />} color="text-teal-200" />
          </div>
        )}
      </div>
    );
  }

  // ── User Dashboard ─────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="bg-gradient-to-r from-amber-400 to-amber-500 rounded-2xl p-8 text-ops-950">
        <h1 className="text-4xl font-bold">Welcome, {user?.name?.split(' ')[0] || 'User'}</h1>
        <p className="text-ops-900/80 mt-1.5 text-xl font-medium">FindAI — "Every Face Matters. Every Second Counts."</p>
        <p className="text-ops-900/70 mt-2.5 text-base max-w-xl">
          Report missing persons, help identify found individuals, and contribute to humanitarian recovery efforts.
        </p>
        <div className="flex gap-3 mt-5">
          <Link to="/missing/new" className="px-5 py-2.5 bg-ops-950 text-amber-300 rounded-lg text-base font-semibold hover:bg-ops-900 transition flex items-center gap-2 shadow-sm">
            <PlusCircle className="w-5 h-5" /> Report Missing Person
          </Link>
          <Link to="/found/new" className="px-5 py-2.5 border border-ops-950/30 text-ops-950 rounded-lg text-base font-semibold hover:bg-ops-950/10 transition flex items-center gap-2 shadow-sm">
            <MapPin className="w-5 h-5" /> Report Found Person
          </Link>
        </div>
      </div>

      {/* User's Report Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Link to="/my-reports" className="bg-ops-800 rounded-2xl border border-ops-600 p-6 hover:shadow-lg hover:border-ops-600 transition">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-amber-400/10 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <p className="text-3xl font-bold text-slate-100">{myMissingCount}</p>
              <p className="text-sm text-slate-400">My Missing Reports</p>
            </div>
          </div>
        </Link>
        <Link to="/my-reports" className="bg-ops-800 rounded-2xl border border-ops-600 p-6 hover:shadow-lg hover:border-ops-600 transition">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-ops-700/60 rounded-lg flex items-center justify-center">
              <UserCheck className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <p className="text-3xl font-bold text-slate-100">{myFoundCount}</p>
              <p className="text-sm text-slate-400">My Found Reports</p>
            </div>
          </div>
        </Link>
        <Link to="/alerts" className="bg-ops-800 rounded-2xl border border-ops-600 p-6 hover:shadow-lg hover:border-ops-600 transition">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-red-500/10 rounded-lg flex items-center justify-center">
              <Bell className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <p className="text-3xl font-bold text-slate-100">{alerts.length}</p>
              <p className="text-sm text-slate-400">Recent Alerts</p>
            </div>
          </div>
        </Link>
        <Link to="/inbox" className="bg-ops-800 rounded-2xl border border-ops-600 p-6 hover:shadow-lg hover:border-ops-600 transition">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-teal-500/10 rounded-lg flex items-center justify-center">
              <Inbox className="w-5 h-5 text-teal-300" />
            </div>
            <div>
              <p className="text-3xl font-bold text-slate-100">{notifications.filter(n => !n.read).length}</p>
              <p className="text-sm text-slate-400">Unread Inbox Messages</p>
            </div>
          </div>
        </Link>
      </div>

      {/* Global Stats */}
      {stats && (
        <div className="bg-ops-800 rounded-2xl border border-ops-600 p-6">
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-teal-300" /> Platform Overview
          </h2>
          <div className="grid grid-cols-3 md:grid-cols-7 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-amber-300">{stats.total_missing}</p>
              <p className="text-xs text-slate-400">Missing</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-sky-300">{stats.total_found}</p>
              <p className="text-xs text-slate-400">Found</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-amber-300">{stats.potential_matches}</p>
              <p className="text-xs text-slate-400">Potential</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-teal-300">{stats.verified_matches}</p>
              <p className="text-xs text-slate-400">Verified</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-slate-200">{stats.active_cameras}</p>
              <p className="text-xs text-slate-400">Cameras</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-red-400">{stats.active_alerts}</p>
              <p className="text-xs text-slate-400">Alerts</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-teal-200">{stats.resolved_cases}</p>
              <p className="text-xs text-slate-400">Resolved</p>
            </div>
          </div>
        </div>
      )}

      {/* Recent Alerts + Matches */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-ops-800 rounded-2xl border border-ops-600 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-100">Recent Alerts</h2>
            <Link to="/alerts" className="text-sm text-teal-300 hover:underline">View all</Link>
          </div>
          {alerts.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No alerts yet</p>
          ) : (
            <div className="space-y-3">
              {alerts.map((a) => (
                <div key={a.id} className="flex items-center justify-between p-3 rounded-lg bg-ops-900">
                  <div>
                    <p className="text-base font-semibold text-slate-100">{a.missing_person?.name || 'Unknown'}</p>
                    <p className="text-sm text-slate-400">{a.camera?.camera_name} — {a.camera?.location}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-amber-300">{((a.similarity_score || 0) * 100).toFixed(1)}%</p>
                    <StatusBadge status={a.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-ops-800 rounded-2xl border border-ops-600 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-100">Inbox — Recent Notifications</h2>
            <Link to="/inbox" className="text-sm text-teal-300 hover:underline">View all</Link>
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No notifications yet</p>
          ) : (
            <div className="space-y-3">
              {notifications.slice(0, 5).map((n) => (
                <Link key={n.id} to="/inbox" className="flex items-start gap-3 p-3 rounded-lg bg-ops-900 hover:bg-ops-700/50 transition">
                  {!n.read && <span className="w-2 h-2 rounded-full bg-amber-400 mt-1.5 shrink-0" />}
                  <div className="min-w-0">
                    <p className={`text-base truncate ${n.read ? 'font-medium text-slate-300' : 'font-bold text-slate-100'}`}>{n.title}</p>
                    <p className="text-sm text-slate-400 line-clamp-2">{n.message}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-ops-800 rounded-2xl border border-ops-600 p-6">
        <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-2">
          <FileText className="w-4 h-4 text-teal-300" /> Quick Actions
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <Link to="/missing/new" className="flex items-center gap-3 p-4 rounded-lg border border-dashed border-ops-500 hover:border-amber-400/70 hover:bg-amber-400/5 transition">
            <PlusCircle className="w-8 h-8 text-amber-400" />
            <div>
              <p className="font-semibold text-slate-100 text-base">Report Missing</p>
              <p className="text-sm text-slate-400">File a new missing person case</p>
            </div>
          </Link>
          <Link to="/found/new" className="flex items-center gap-3 p-4 rounded-lg border border-dashed border-ops-500 hover:border-teal-400/70 hover:bg-teal-400/5 transition">
            <MapPin className="w-8 h-8 text-teal-300" />
            <div>
              <p className="font-semibold text-slate-100 text-base">Report Found</p>
              <p className="text-sm text-slate-400">Report a found individual</p>
            </div>
          </Link>
          <Link to="/my-reports" className="flex items-center gap-3 p-4 rounded-lg border border-dashed border-ops-500 hover:border-sky-400/70 hover:bg-sky-400/5 transition">
            <FileText className="w-8 h-8 text-sky-300" />
            <div>
              <p className="font-semibold text-slate-100 text-base">My Reports</p>
              <p className="text-sm text-slate-400">Track your submitted reports</p>
            </div>
          </Link>
        </div>
      </div>

      {/* Responsible AI notice */}
      <div className="bg-ops-700/60 border border-ops-600 rounded-xl p-4 text-center">
        <p className="text-sm text-teal-300">
          <strong>Responsible AI Notice:</strong> AI results are candidate matches, not proof of identity.
          Authorized personnel must verify every match.
        </p>
      </div>
    </div>
  );
}
