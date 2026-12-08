import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useEffect, useState } from 'react';
import { notificationApi } from '../services/api';
import {
  LayoutDashboard, Users, UserCheck, Camera, Bell, ShieldCheck, Brain, MapPin,
  LogOut, User, FileText, Shield, BarChart3, Video, Inbox, ClipboardCheck,
} from 'lucide-react';

const userNavItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/missing', label: 'Missing Persons', icon: Users },
  { to: '/found', label: 'Found Persons', icon: UserCheck },
  { to: '/my-reports', label: 'My Reports', icon: FileText },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/inbox', label: 'Inbox', icon: Inbox },
];

const adminNavItems = [
  { to: '/admin', label: 'Admin Dashboard', icon: BarChart3 },
  { to: '/missing', label: 'Missing Persons', icon: Users },
  { to: '/found', label: 'Found Persons', icon: UserCheck },
  { to: '/cameras', label: 'Cameras', icon: Camera },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/verification', label: 'Verification', icon: ShieldCheck },
  { to: '/admin/live-camera', label: 'Live Camera', icon: Video },
  { to: '/admin/users', label: 'Users', icon: Shield },
  { to: '/admin/approvals', label: 'Approvals', icon: ClipboardCheck },
  { to: '/ai', label: 'AI Assistant', icon: Brain },
  { to: '/inbox', label: 'Inbox', icon: Inbox },
];

export default function Layout() {
  const { user, logout, isAdmin, isSuperAdmin } = useAuth();
  const { success } = useToast();
  const navigate = useNavigate();
  // User management & admin approvals are exclusive to the super admin
  const superAdminOnlyPaths = ['/admin/users', '/admin/approvals'];
  const navItems = isAdmin
    ? (isSuperAdmin ? adminNavItems : adminNavItems.filter(i => !superAdminOnlyPaths.includes(i.to)))
    : userNavItems;
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotif, setShowNotif] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  // Load notification count
  useEffect(() => {
    const loadNotifs = async () => {
      try {
        const res = await notificationApi.list(true);
        const list = res.data || [];
        setUnreadCount(list.length);
        setNotifications(list.slice(0, 5));
      } catch {}
    };
    loadNotifs();
    const interval = setInterval(loadNotifs, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    logout();
    success('Logged out successfully.');
    navigate('/login');
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      setUnreadCount(0);
      setNotifications([]);
      success('All notifications marked as read.');
    } catch {}
  };

  return (
    <div className="ops-shell flex h-screen overflow-hidden bg-ops-950 text-slate-200">
      {/* Sidebar — dark command-center rail */}
      <aside className="w-64 bg-ops-900 border-r border-ops-700 flex flex-col shrink-0">
        {/* Logo */}
        <div className="p-5 border-b border-ops-700">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-400 text-ops-950 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-100 leading-none">FindAI</h1>
              <p className="text-[9px] font-mono tracking-widest text-slate-500 mt-1">MISSING PERSONS UNIT</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {isAdmin && (
            <div className="px-3 py-1 mb-2">
              <span className="text-[10px] font-mono font-semibold text-amber-400 uppercase tracking-wider">Admin Panel</span>
            </div>
          )}
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-ops-700 text-amber-300 shadow-inner'
                    : 'text-slate-400 hover:bg-ops-800 hover:text-slate-100'
                }`
              }
            >
              <item.icon className="w-[18px] h-[18px] shrink-0" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User info + logout */}
        <div className="p-4 border-t border-ops-700">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-teal-400/15 ring-1 ring-teal-400/40 flex items-center justify-center shrink-0">
              <span className="text-sm font-bold text-teal-300">{user?.name?.charAt(0)?.toUpperCase() || '?'}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-100 truncate">{user?.name || 'User'}</p>
              <p className="text-xs font-mono text-slate-500 truncate">{user?.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <NavLink
              to="/profile"
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-ops-800 rounded-lg hover:bg-ops-700 transition"
            >
              <User className="w-3.5 h-3.5" /> Profile
            </NavLink>
            <button
              onClick={handleLogout}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-400 bg-red-500/10 rounded-lg hover:bg-red-500/20 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
          <p className="text-[9px] font-mono text-slate-500 text-center mt-3 tracking-wide">
            AI RESULTS ARE CANDIDATE MATCHES, NOT PROOF OF IDENTITY.
          </p>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto bg-ops-950 ops-grid">
        {/* Top bar with notification bell */}
        <div className="sticky top-0 z-30 bg-ops-900/85 backdrop-blur-sm border-b border-ops-700 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isAdmin && (
              <span className="px-2 py-0.5 bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/40 rounded text-[10px] font-mono font-semibold uppercase tracking-wider">Admin</span>
            )}
            <span className="px-2 py-0.5 bg-teal-400/10 text-teal-300 ring-1 ring-teal-400/30 rounded text-[10px] font-mono font-semibold uppercase tracking-wider">
              {isSuperAdmin ? 'Super Admin' : isAdmin ? 'Operator' : 'Field User'}
            </span>
          </div>
          <div className="relative">
            <button
              onClick={() => setShowNotif(!showNotif)}
              className="relative p-2 text-slate-400 hover:text-amber-300 hover:bg-ops-800 rounded-lg transition"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-amber-400 text-ops-950 text-[10px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Notification dropdown */}
            {showNotif && (
              <div className="absolute right-0 top-12 w-80 bg-ops-800 rounded-xl border border-ops-600 shadow-xl shadow-ops-950/60 z-50">
                <div className="flex items-center justify-between p-3 border-b border-ops-700">
                  <h3 className="font-semibold text-sm text-slate-100">Notifications</h3>
                  {unreadCount > 0 && (
                    <button onClick={handleMarkAllRead} className="text-xs text-teal-300 hover:underline">Mark all read</button>
                  )}
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-8">No new notifications</p>
                  ) : (
                    notifications.map((n: any) => (
                      <div key={n.id} className="px-4 py-3 border-b border-ops-700 hover:bg-ops-700/50">
                        <p className="text-sm font-medium text-slate-200">{n.title}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{n.message}</p>
                        <p className="text-[10px] font-mono text-slate-500 mt-1">{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</p>
                      </div>
                    ))
                  )}
                </div>
                <button
                  onClick={() => { setShowNotif(false); navigate('/inbox'); }}
                  className="w-full p-2.5 text-xs font-medium text-teal-300 hover:bg-ops-700 border-t border-ops-700 rounded-b-xl transition"
                >
                  Open Inbox — view all notifications
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="p-6 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
