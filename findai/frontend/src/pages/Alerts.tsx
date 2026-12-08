import { useEffect, useState } from 'react';
import { alertApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import StatusBadge from '../components/StatusBadge';
import LoadingState, { EmptyState, ErrorState } from '../components/States';
import { Bell, XCircle, CheckCircle } from 'lucide-react';
import type { CameraAlert } from '../types';

export default function Alerts() {
  const { isAdmin } = useAuth();
  const [alerts, setAlerts] = useState<CameraAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try { const res = await alertApi.list(); setAlerts(res.data); }
    catch (e: any) { setError(e?.response?.data?.detail || 'Failed to load alerts.'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const handleDismiss = async (id: string) => {
    try { await alertApi.dismiss(id); await load(); }
    catch (e: any) { alert('Failed to dismiss.'); }
  };

  const handleVerify = async (id: string) => {
    try { await alertApi.verify(id); await load(); }
    catch (e: any) { alert('Failed to verify.'); }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-100">Alerts</h1>
      {alerts.length === 0 ? (
        <EmptyState message="No alerts yet. Camera detections will appear here." />
      ) : (
        <div className="space-y-3">
          {alerts.map(a => (
            <div key={a.id} className="bg-ops-800 rounded-xl border border-ops-600 p-5">
              <div className="flex items-start gap-4">
                {a.snapshot_url ? (
                  <img src={a.snapshot_url} className="w-28 h-20 rounded-lg object-cover border" />
                ) : (
                  <div className="w-28 h-20 rounded-lg bg-ops-700 flex items-center justify-center text-slate-500"><Bell className="w-6 h-6" /></div>
                )}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-slate-100">POTENTIAL MATCH DETECTED</h3>
                    <StatusBadge status={a.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm text-slate-400">
                    <div><span className="text-slate-400">Person:</span> {a.missing_person?.name || 'Unknown'}</div>
                    <div><span className="text-slate-400">Case:</span> <span className="font-mono tracking-wider text-amber-300">{a.missing_person?.case_id || 'N/A'}</span></div>
                    <div><span className="text-slate-400">Camera:</span> {a.camera?.camera_name || 'N/A'}</div>
                    <div><span className="text-slate-400">Location:</span> {a.camera?.location || 'N/A'}</div>
                    <div><span className="text-slate-400">Detected:</span> {a.detected_at ? new Date(a.detected_at).toLocaleString() : 'N/A'}</div>
                    <div><span className="text-slate-400">Score:</span> <span className="font-semibold text-amber-300">{((a.similarity_score || 0) * 100).toFixed(1)}%</span></div>
                  </div>
                  <p className="text-xs font-mono uppercase tracking-wider text-amber-400 mt-2 font-semibold">
                    {isAdmin ? 'HUMAN VERIFICATION REQUIRED' : 'Awaiting verification by an administrator'}
                  </p>
                </div>
                {isAdmin && a.status === 'NEW' && (
                  <div className="flex gap-2 shrink-0">
                    <button onClick={() => handleVerify(a.id)} className="p-2 text-teal-300 hover:bg-teal-500/10 rounded-lg" title="Verify"><CheckCircle className="w-5 h-5" /></button>
                    <button onClick={() => handleDismiss(a.id)} className="p-2 text-slate-500 hover:bg-ops-900 rounded-lg" title="Dismiss"><XCircle className="w-5 h-5" /></button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
