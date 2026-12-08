import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { User, Mail, Phone, FileText, Lock, CheckCircle } from 'lucide-react';
import axios from 'axios';

export default function Profile() {
  const { user, token } = useAuth();
  const { success, error: toastError } = useToast();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
  });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwError, setPwError] = useState('');

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await axios.put('/api/auth/profile', form);
      setMsg('Profile updated successfully.');
      success('Profile updated successfully.');
      window.location.reload();
    } catch (err: any) {
      setMsg(err?.response?.data?.detail || 'Update failed.');
    }
    setSaving(false);
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    setPwError('');
    if (pwForm.new_password !== pwForm.confirm) {
      setPwError('Passwords do not match.');
      return;
    }
    if (pwForm.new_password.length < 8) {
      setPwError('Password must be at least 8 characters.');
      return;
    }
    setPwSaving(true);
    try {
      await axios.post('/api/auth/change-password', {
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwMsg('Password changed successfully.');
      success('Password changed successfully.');
      setPwForm({ current_password: '', new_password: '', confirm: '' });
    } catch (err: any) {
      setPwError(err?.response?.data?.detail || 'Failed to change password.');
    }
    setPwSaving(false);
  };

  const inp = 'w-full px-3 py-2 bg-ops-900 border border-ops-500 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-100">My Profile</h1>

      {/* Profile Info */}
      <div className="bg-ops-800 rounded-xl border border-ops-600 p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-full bg-teal-400/10 flex items-center justify-center">
            <span className="text-2xl font-bold text-teal-300">{user.name.charAt(0).toUpperCase()}</span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-100">{user.name}</h2>
            <p className="text-sm font-mono text-slate-400">{user.email}</p>
            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider mt-1 ${user.role === 'SUPER_ADMIN' ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/40' : user.role === 'ADMIN' ? 'bg-teal-400/10 text-teal-300 ring-1 ring-teal-400/30' : 'bg-ops-700 text-slate-300'}`}>
              {user.role === 'SUPER_ADMIN' ? 'SUPER ADMIN' : user.role}
            </span>
          </div>
        </div>

        {msg && <div className="bg-teal-500/10 border border-teal-500/30 text-teal-300 rounded-lg p-3 text-sm mb-4 flex items-center gap-2"><CheckCircle className="w-4 h-4" /> {msg}</div>}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1"><User className="w-3.5 h-3.5 inline mr-1" />Name</label>
            <input className={inp} value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1"><Mail className="w-3.5 h-3.5 inline mr-1" />Email</label>
            <input className={inp} value={user.email} disabled />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1"><Phone className="w-3.5 h-3.5 inline mr-1" />Phone</label>
            <input className={inp} value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1"><FileText className="w-3.5 h-3.5 inline mr-1" />Bio</label>
            <textarea rows={3} className={inp} value={form.bio} onChange={e => setForm({...form, bio: e.target.value})} />
          </div>
          <button type="submit" disabled={saving} className="px-6 py-2 bg-amber-400 text-ops-950 rounded-lg text-sm font-medium hover:bg-amber-300 disabled:opacity-50">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      {/* Change Password */}
      <div className="bg-ops-800 rounded-xl border border-ops-600 p-6">
        <h3 className="text-lg font-bold text-slate-100 mb-4 flex items-center gap-2"><Lock className="w-5 h-5" /> Change Password</h3>
        {pwMsg && <div className="bg-teal-500/10 border border-teal-500/30 text-teal-300 rounded-lg p-3 text-sm mb-4">{pwMsg}</div>}
        {pwError && <div className="bg-red-500/10 border border-red-500/40 text-red-400 rounded-lg p-3 text-sm mb-4">{pwError}</div>}
        <form onSubmit={handlePassword} className="space-y-4">
          <input type="password" className={inp} placeholder="Current password" value={pwForm.current_password} onChange={e => setPwForm({...pwForm, current_password: e.target.value})} required />
          <input type="password" className={inp} placeholder="New password (min 8 chars)" value={pwForm.new_password} onChange={e => setPwForm({...pwForm, new_password: e.target.value})} required />
          <input type="password" className={inp} placeholder="Confirm new password" value={pwForm.confirm} onChange={e => setPwForm({...pwForm, confirm: e.target.value})} required />
          <button type="submit" disabled={pwSaving} className="px-6 py-2 bg-amber-400 text-ops-950 rounded-lg text-sm font-medium hover:bg-amber-300 disabled:opacity-50">
            {pwSaving ? 'Changing...' : 'Change Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
