import { useEffect, useState } from 'react';
import { matchApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingState, { EmptyState, ErrorState } from '../components/States';
import { CheckCircle, XCircle, ShieldCheck } from 'lucide-react';
import type { Match } from '../types';

export default function VerificationCenter() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [confirmAction, setConfirmAction] = useState<'verify' | 'reject' | null>(null);
  const [notes, setNotes] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const res = await matchApi.list();
      setMatches(res.data.filter((m: Match) => m.status === 'POTENTIAL' || m.status === 'UNDER_REVIEW'));
    } catch (e: any) { setError(e?.response?.data?.detail || 'Failed to load.'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const handleAction = async (action: 'verify' | 'reject') => {
    if (!selectedMatch) return;
    try {
      if (action === 'verify') {
        await matchApi.verify(selectedMatch.id, { verified_by: 'System User', notes });
      } else {
        await matchApi.reject(selectedMatch.id, { verified_by: 'System User', notes });
      }
      setSelectedMatch(null);
      setConfirmAction(null);
      setNotes('');
      await load();
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Action failed.');
    }
  };

  if (loading) return <LoadingState />;

  // Detail view
  if (selectedMatch) {
    const mp = selectedMatch.missing_person;
    const fp = selectedMatch.found_person;
    return (
      <div className="space-y-6">
        <button onClick={() => { setSelectedMatch(null); setConfirmAction(null); }} className="text-sm text-teal-300 hover:underline">&larr; Back to list</button>

        <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-3">
          <ShieldCheck className="w-7 h-7 text-teal-300" /> Verification Center
        </h1>

        {/* Side by side */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-ops-800 rounded-xl border border-ops-600 p-5 text-center">
            <p className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-3">MISSING PERSON</p>
            <div className="w-40 h-40 mx-auto rounded-xl bg-ops-700 overflow-hidden mb-3">
              {mp?.photo_url ? <img src={mp.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500 text-3xl">?</div>}
            </div>
            <h3 className="font-bold text-slate-100">{mp?.name || 'Unknown'}</h3>
            <p className="text-sm font-mono tracking-wider text-amber-300">{mp?.case_id}</p>
            <p className="text-sm text-slate-400">Age: {mp?.age || 'Unknown'} | {mp?.gender || 'Unknown'}</p>
          </div>

          <div className="bg-ops-800 rounded-xl border border-ops-600 p-5 text-center">
            <p className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-3">FOUND / DETECTED PERSON</p>
            <div className="w-40 h-40 mx-auto rounded-xl bg-ops-700 overflow-hidden mb-3">
              {fp?.photo_url ? <img src={fp.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500 text-3xl">?</div>}
            </div>
            <h3 className="font-bold text-slate-100">{fp ? 'Found Person' : (selectedMatch.camera ? 'Camera Detection' : 'Unknown')}</h3>
            <p className="text-sm text-slate-400">{fp?.found_location || selectedMatch.camera?.location || ''}</p>
          </div>
        </div>

        {/* Scores */}
        <div className="bg-ops-800 rounded-xl border border-ops-600 p-5">
          <h3 className="font-semibold text-slate-100 mb-3">Match Analysis</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div><p className="text-2xl font-bold text-teal-300">{((selectedMatch.face_similarity || 0) * 100).toFixed(1)}%</p><p className="text-xs text-slate-400">Face Similarity</p></div>
            <div><p className="text-2xl font-bold text-sky-300">{((selectedMatch.age_score || 0) * 100).toFixed(0)}%</p><p className="text-xs text-slate-400">Age Compatibility</p></div>
            <div><p className="text-2xl font-bold text-amber-300">{((selectedMatch.overall_match_score || 0) * 100).toFixed(1)}%</p><p className="text-xs text-slate-400">Overall Match Score</p></div>
          </div>
          <div className="mt-3 text-center"><StatusBadge status={selectedMatch.status} /></div>
        </div>

        {/* Actions */}
        {!confirmAction ? (
          <div className="flex gap-4 justify-center">
            <button onClick={() => setConfirmAction('verify')} className="px-8 py-3 bg-teal-400 text-ops-950 rounded-lg font-medium hover:bg-teal-300 flex items-center gap-2">
              <CheckCircle className="w-5 h-5" /> VERIFY MATCH
            </button>
            <button onClick={() => setConfirmAction('reject')} className="px-8 py-3 bg-red-500 text-white rounded-lg font-medium hover:bg-red-400 flex items-center gap-2">
              <XCircle className="w-5 h-5" /> REJECT MATCH
            </button>
          </div>
        ) : (
          <div className="bg-ops-900 rounded-xl border border-ops-600 p-6 max-w-lg mx-auto">
            <h3 className="font-semibold text-slate-100 mb-2">Confirm {confirmAction === 'verify' ? 'Verification' : 'Rejection'}</h3>
            <p className="text-sm text-slate-400 mb-3">Are you sure? This action will be logged in the audit trail.</p>
            <textarea rows={2} placeholder="Notes (optional)" className="w-full px-3 py-2 bg-ops-800 border border-ops-500 rounded-lg text-sm text-slate-100 placeholder-slate-500 mb-3" value={notes} onChange={e => setNotes(e.target.value)} />
            <div className="flex gap-3">
              <button onClick={() => handleAction(confirmAction)} className={`px-6 py-2 rounded-lg text-sm font-medium ${confirmAction === 'verify' ? 'bg-teal-400 text-ops-950 hover:bg-teal-300' : 'bg-red-500 text-white hover:bg-red-400'}`}>
                Confirm
              </button>
              <button onClick={() => { setConfirmAction(null); setNotes(''); }} className="px-6 py-2 bg-ops-600 text-slate-300 rounded-lg text-sm hover:bg-ops-500">Cancel</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // List view
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-100">Verification Center</h1>
      {error && <ErrorState message={error} onRetry={load} />}
      {matches.length === 0 ? (
        <EmptyState message="No matches pending verification." />
      ) : (
        <div className="space-y-3">
          {matches.map(m => (
            <button key={m.id} onClick={() => setSelectedMatch(m)} className="w-full text-left bg-ops-800 rounded-xl border border-ops-600 p-5 hover:shadow-md transition">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-lg bg-ops-700 overflow-hidden">
                  {m.missing_person?.photo_url ? <img src={m.missing_person.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500">?</div>}
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-100">{m.missing_person?.name || 'Unknown'}</h3>
                  <p className="text-sm font-mono tracking-wider text-amber-300">{m.missing_person?.case_id}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-teal-300">{((m.overall_match_score || 0) * 100).toFixed(1)}%</p>
                  <StatusBadge status={m.status} />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
