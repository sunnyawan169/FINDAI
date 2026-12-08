import { useEffect, useState } from 'react';
import axios from 'axios';
import { Shield, User, Crown, UserPlus, X, Mail, Lock, Phone, IdCard, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/States';

interface UserData {
  id: string;
  email: string;
  name: string;
  role: string;
  phone: string | null;
  cnic: string | null;
  is_active: boolean;
  approval_status: string;
  created_at: string | null;
}

const inp =
  'w-full px-3.5 py-2.5 bg-ops-900 border border-ops-600 rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400 focus:bg-ops-800 transition';

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const { success, error: toastError } = useToast();
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'STAFF' | 'USER' | 'CITIZEN'>('ALL');

  // Create-account modal (accounts are created by admins only)
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    name: '', email: '', password: '', role: 'USER', phone: '', cnic: '',
  });
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/auth/users');
      setUsers(res.data);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const toggleRole = async (userId: string, currentRole: string) => {
    setActionLoading(userId);
    try {
      await axios.put(`/api/auth/users/${userId}/role`, {
        role: currentRole === 'ADMIN' ? 'USER' : 'ADMIN',
      });
      await load();
    } catch (e: any) {
      toastError(e?.response?.data?.detail || 'Failed to update role.');
    }
    setActionLoading(null);
  };

  const toggleActive = async (userId: string) => {
    setActionLoading(userId);
    try {
      await axios.put(`/api/auth/users/${userId}/toggle-active`);
      await load();
    } catch (e: any) {
      toastError(e?.response?.data?.detail || 'Failed to toggle user status.');
    }
    setActionLoading(null);
  };

  const resetForm = () => setForm({ name: '', email: '', password: '', role: 'USER', phone: '', cnic: '' });

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) return setFormError('Full name is required.');
    if (!/^[\w.-]+@[\w.-]+\.\w+$/.test(form.email)) return setFormError('Email format is invalid.');
    if (form.password.length < 8) return setFormError('Password must be at least 8 characters.');
    if (form.cnic && !/^\d{13}$/.test(form.cnic)) return setFormError('CNIC must be exactly 13 digits without dashes.');
    if (form.phone && !/^3\d{9}$/.test(form.phone)) return setFormError('Phone must be a 10-digit mobile number like 3XXXXXXXXX.');
    setCreating(true);
    try {
      await axios.post('/api/auth/users', {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        phone: form.phone ? `+92${form.phone}` : undefined,
        cnic: form.cnic || undefined,
      });
      success(`${form.role === 'ADMIN' ? 'Admin' : 'User'} account created for ${form.email.trim()}.`);
      setShowCreate(false);
      resetForm();
      await load();
    } catch (err: any) {
      setFormError(err?.response?.data?.detail || 'Failed to create account.');
    }
    setCreating(false);
  };

  if (loading) return <LoadingState />;

  const counts = {
    all: users.length,
    staff: users.filter(u => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN').length,
    user: users.filter(u => u.role === 'USER').length,
    citizen: users.filter(u => u.role === 'CITIZEN').length,
  };
  const visible = users.filter(u =>
    filter === 'STAFF' ? (u.role === 'ADMIN' || u.role === 'SUPER_ADMIN')
    : filter === 'USER' ? u.role === 'USER'
    : filter === 'CITIZEN' ? u.role === 'CITIZEN'
    : true
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">User Management</h1>
          <p className="text-sm text-slate-400">
            {counts.staff + counts.user} staff/user account{counts.staff + counts.user === 1 ? '' : 's'} · {counts.citizen} citizen{counts.citizen === 1 ? '' : 's'} from public complaints
          </p>
        </div>
        <button
          onClick={() => { setFormError(''); setShowCreate(true); }}
          className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 text-ops-950 rounded-xl text-sm font-semibold hover:from-amber-300 hover:to-amber-400 shadow-lg shadow-amber-500/20 transition"
        >
          <UserPlus className="w-4 h-4" /> Create Account
        </button>
      </div>

      {/* Role filter */}
      <div className="flex flex-wrap gap-2">
        {([
          ['ALL', 'All', counts.all],
          ['STAFF', 'Staff', counts.staff],
          ['USER', 'Users', counts.user],
          ['CITIZEN', 'Citizens', counts.citizen],
        ] as const).map(([key, label, n]) => (
          <button key={key} onClick={() => setFilter(key)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition border ${
              filter === key
                ? 'bg-amber-400 text-ops-950 border-amber-400 shadow-sm'
                : 'bg-ops-800 text-slate-400 border-ops-600 hover:bg-ops-900'
            }`}>
            {label} <span className="opacity-70">({n})</span>
          </button>
        ))}
      </div>

      <div className="bg-ops-800 rounded-xl border border-ops-600 overflow-hidden">
        <table className="w-full">
          <thead className="bg-ops-900 border-b border-ops-600">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">User</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Email</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Role</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Status</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Joined</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ops-700">
            {visible.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">No accounts in this view.</td></tr>
            )}
            {visible.map(u => (
              <tr key={u.id} className="hover:bg-ops-900">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-teal-400/10 flex items-center justify-center">
                      <span className="text-sm font-bold text-teal-300">{u.name.charAt(0)}</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-100">{u.name}</p>
                      <p className="text-xs text-slate-400">{u.phone || 'No phone'}</p>
                      {u.cnic && <p className="text-[11px] text-slate-500 font-mono">CNIC {u.cnic}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-slate-400">
                  {u.email.endsWith('@citizen.findai') ? <span className="text-slate-500">No email</span> : <span className="font-mono">{u.email}</span>}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider ${u.role === 'SUPER_ADMIN' ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/40' : u.role === 'ADMIN' ? 'bg-teal-400/10 text-teal-300 ring-1 ring-teal-400/30' : u.role === 'CITIZEN' ? 'bg-sky-400/10 text-sky-300 ring-1 ring-sky-400/30' : 'bg-ops-700 text-slate-300'}`}>
                    {u.role === 'SUPER_ADMIN' ? <Crown className="w-3 h-3" /> : u.role === 'ADMIN' ? <Shield className="w-3 h-3" /> : u.role === 'CITIZEN' ? <Users className="w-3 h-3" /> : <User className="w-3 h-3" />}
                    {u.role === 'SUPER_ADMIN' ? 'SUPER ADMIN' : u.role === 'CITIZEN' ? 'CITIZEN' : u.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider ${u.is_active ? 'bg-teal-400/10 text-teal-300' : 'bg-red-500/20 text-red-300'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                    {u.role === 'ADMIN' && u.approval_status !== 'APPROVED' && (
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider ${u.approval_status === 'PENDING' ? 'bg-amber-400/15 text-amber-300' : 'bg-ops-600 text-slate-400'}`}>
                        {u.approval_status === 'PENDING' ? 'Awaiting Approval' : 'Rejected'}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-slate-400">{u.created_at ? new Date(u.created_at).toLocaleDateString() : '-'}</td>
                <td className="px-4 py-3 text-right">
                  {u.role === 'SUPER_ADMIN' ? (
                    <span className="text-xs text-slate-500 pr-1" title="The super admin account cannot be modified">Protected</span>
                  ) : u.role === 'CITIZEN' ? (
                    <span className="text-xs text-sky-400 pr-1" title="Created automatically when this person filed a public complaint — citizens cannot sign in">Public citizen</span>
                  ) : u.id === currentUser?.id ? (
                    <span className="text-xs text-slate-500 pr-1" title="You cannot modify your own account">This is you</span>
                  ) : (
                  <div className="flex gap-2 justify-end">
                    <button
                      onClick={() => toggleRole(u.id, u.role)}
                      disabled={actionLoading === u.id}
                      className="px-3 py-1 text-xs bg-ops-700 text-slate-300 rounded-lg hover:bg-ops-600 disabled:opacity-50"
                    >
                      {u.role === 'ADMIN' ? 'Make User' : 'Make Admin'}
                    </button>
                    <button
                      onClick={() => toggleActive(u.id)}
                      disabled={actionLoading === u.id}
                      className={`px-3 py-1 text-xs rounded-lg disabled:opacity-50 ${u.is_active ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20' : 'bg-teal-500/10 text-teal-300 hover:bg-teal-400/10'}`}
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Create Account modal (admin-only) ── */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-ops-800 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-gradient-to-r from-ops-800 to-ops-700 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-5 h-5" />
                <h2 className="text-lg font-bold">Create New Account</h2>
              </div>
              <button onClick={() => { setShowCreate(false); resetForm(); }} className="p-1.5 hover:bg-ops-800/15 rounded-lg transition">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={createUser} className="p-6 space-y-4 overflow-y-auto" noValidate>
              <p className="text-xs text-slate-400 bg-ops-700/60 border border-ops-600 rounded-lg p-3">
                Public self-registration is disabled. As an admin you create accounts here — they can
                sign in immediately with the credentials you set.
              </p>
              {formError && (
                <div className="bg-red-500/10 border border-red-500/40 text-red-400 rounded-lg p-3 text-sm">{formError}</div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Full Name <span className="text-red-400">*</span></label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"><User className="w-4 h-4" /></span>
                  <input value={form.name} onChange={e => set('name', e.target.value)} className={`${inp} pl-10`} placeholder="Full name" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Email <span className="text-red-400">*</span></label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"><Mail className="w-4 h-4" /></span>
                  <input type="email" value={form.email} onChange={e => set('email', e.target.value)} className={`${inp} pl-10`} placeholder="name@example.com" />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Password <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"><Lock className="w-4 h-4" /></span>
                    <input type="text" value={form.password} onChange={e => set('password', e.target.value)} className={`${inp} pl-10`} placeholder="Min 8 characters" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Role <span className="text-red-400">*</span></label>
                  <select value={form.role} onChange={e => set('role', e.target.value)} className={inp}>
                    <option value="USER">User</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Phone</label>
                  <div className="flex">
                    <span className="shrink-0 px-3 flex items-center bg-ops-700 border border-r-0 border-ops-600 rounded-l-xl text-sm text-slate-400">+92</span>
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"><Phone className="w-4 h-4" /></span>
                      <input value={form.phone} maxLength={10} onChange={e => set('phone', e.target.value.replace(/\D/g, ''))} className={`${inp} rounded-l-none pl-10`} placeholder="3XXXXXXXXX" />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">CNIC</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"><IdCard className="w-4 h-4" /></span>
                    <input value={form.cnic} maxLength={13} onChange={e => set('cnic', e.target.value.replace(/\D/g, ''))} className={`${inp} pl-10`} placeholder="13 digits" />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => { setShowCreate(false); resetForm(); }}
                  className="flex-1 py-2.5 bg-ops-700 text-slate-300 rounded-xl font-medium hover:bg-ops-600 transition">
                  Cancel
                </button>
                <button type="submit" disabled={creating}
                  className="flex-1 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 text-ops-950 rounded-xl font-semibold hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 shadow-lg shadow-amber-500/20 transition">
                  {creating ? 'Creating…' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
