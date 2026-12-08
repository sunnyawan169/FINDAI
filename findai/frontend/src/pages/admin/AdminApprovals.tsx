import { useEffect, useState } from 'react';
import { ShieldCheck, Check, X, Clock, IdCard, Phone, Mail } from 'lucide-react';
import { adminRequestApi } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/States';

interface PendingAdmin {
  id: string;
  email: string;
  name: string;
  role: string;
  phone: string | null;
  cnic: string | null;
  approval_status: string;
  created_at: string | null;
}

/**
 * Super-admin only: approve or reject admin account requests.
 * A request stays PENDING in the DB until acted upon — the requester
 * cannot sign in before approval.
 */
export default function AdminApprovals() {
  const { success, error: toastError } = useToast();
  const [pending, setPending] = useState<PendingAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminRequestApi.pending();
      setPending(res.data || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const act = async (userId: string, approve: boolean) => {
    setActionLoading(userId);
    try {
      if (approve) await adminRequestApi.approve(userId);
      else await adminRequestApi.reject(userId);
      success(approve ? 'Admin account approved — they can now sign in.' : 'Admin request rejected.');
      await load();
    } catch (e: any) {
      toastError(e?.response?.data?.detail || 'Action failed.');
    }
    setActionLoading(null);
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-amber-400" /> Admin Approvals
          </h1>
          <p className="text-sm text-slate-400">
            {pending.length} pending admin account request{pending.length === 1 ? '' : 's'}
          </p>
        </div>
        <button
          onClick={load}
          className="px-4 py-2 text-sm font-medium text-slate-400 bg-ops-800 border border-ops-600 rounded-lg hover:bg-ops-900 transition"
        >
          Refresh
        </button>
      </div>

      {pending.length === 0 ? (
        <div className="bg-ops-800 rounded-xl border border-ops-600 p-12 text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-teal-500/10 flex items-center justify-center mb-4">
            <Check className="w-7 h-7 text-teal-300" />
          </div>
          <p className="font-semibold text-slate-200">No pending requests</p>
          <p className="text-sm text-slate-400 mt-1">
            New admin account requests will appear here for your approval.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pending.map(req => (
            <div key={req.id} className="bg-ops-800 rounded-xl border border-amber-400/40 shadow-sm overflow-hidden">
              <div className="px-5 py-3 bg-amber-400/10 border-b border-amber-400/25 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider">Pending Approval</span>
                </div>
                <span className="text-xs font-mono text-slate-400">
                  Requested {req.created_at ? new Date(req.created_at).toLocaleString() : '—'}
                </span>
              </div>
              <div className="p-5 flex flex-col lg:flex-row lg:items-center gap-5">
                <div className="flex items-center gap-3 lg:w-1/3">
                  <div className="w-11 h-11 rounded-full bg-amber-400/15 ring-1 ring-amber-400/30 flex items-center justify-center shrink-0">
                    <span className="font-bold text-amber-300">{req.name?.charAt(0)?.toUpperCase() || '?'}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-100 truncate">{req.name}</p>
                    <p className="text-xs font-mono text-slate-400 truncate flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {req.email}
                    </p>
                  </div>
                </div>
                <div className="flex-1 grid sm:grid-cols-2 gap-2 text-sm text-slate-400">
                  <div className="flex items-center gap-2">
                    <IdCard className="w-4 h-4 text-slate-500" />
                    CNIC: <span className="font-mono font-medium text-slate-200">{req.cnic || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-slate-500" />
                    Phone: <span className="font-medium text-slate-200">{req.phone || '—'}</span>
                  </div>
                </div>
                <div className="flex gap-2 lg:shrink-0">
                  <button
                    onClick={() => act(req.id, true)}
                    disabled={actionLoading === req.id}
                    className="flex-1 lg:flex-none px-5 py-2.5 bg-teal-400 text-ops-950 rounded-lg text-sm font-semibold hover:bg-teal-300 disabled:opacity-50 transition flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Approve
                  </button>
                  <button
                    onClick={() => act(req.id, false)}
                    disabled={actionLoading === req.id}
                    className="flex-1 lg:flex-none px-5 py-2.5 bg-red-500/10 text-red-400 border border-red-500/40 rounded-lg text-sm font-semibold hover:bg-red-500/20 disabled:opacity-50 transition flex items-center justify-center gap-1.5"
                  >
                    <X className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-slate-500 text-center">
        Approved admins can sign in immediately and receive a success notification.
        Rejected requesters are blocked from signing in and notified of the decision.
      </p>
    </div>
  );
}
