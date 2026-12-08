import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Users, UserCheck } from 'lucide-react';
import { missingApi, foundApi, myReportsApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingState, { EmptyState } from '../components/States';
import type { MissingPerson, FoundPerson } from '../types';

export default function MyReports() {
  const [tab, setTab] = useState<'missing' | 'found'>('missing');
  const [missing, setMissing] = useState<MissingPerson[]>([]);
  const [found, setFound] = useState<FoundPerson[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [m, f] = await Promise.all([
        myReportsApi.missing().then(r => r.data),
        myReportsApi.found().then(r => r.data),
      ]);
      setMissing(m);
      setFound(f);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-slate-100">My Reports</h1>
        <div className="flex gap-2">
          <Link to="/missing/new" className="px-5 py-2.5 bg-amber-400 text-ops-950 rounded-lg text-base font-semibold hover:bg-amber-300 shadow-sm">Report Missing</Link>
          <Link to="/found/new" className="px-5 py-2.5 bg-accent-600 text-white rounded-lg text-base font-semibold hover:bg-accent-700 shadow-sm">Report Found</Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-ops-700 rounded-lg p-1 w-fit">
        <button onClick={() => setTab('missing')} className={`flex items-center gap-2 px-4 py-2.5 rounded-md text-base font-medium transition ${tab === 'missing' ? 'bg-ops-800 text-slate-100 shadow-sm' : 'text-slate-400 hover:text-slate-300'}`}>
          <Users className="w-4 h-4" /> Missing ({missing.length})
        </button>
        <button onClick={() => setTab('found')} className={`flex items-center gap-2 px-4 py-2.5 rounded-md text-base font-medium transition ${tab === 'found' ? 'bg-ops-800 text-slate-100 shadow-sm' : 'text-slate-400 hover:text-slate-300'}`}>
          <UserCheck className="w-4 h-4" /> Found ({found.length})
        </button>
      </div>

      {tab === 'missing' && (
        missing.length === 0 ? (
          <EmptyState message="You haven't reported any missing persons yet." action={<Link to="/missing/new" className="text-teal-300 hover:underline text-base">Report a missing person</Link>} />
        ) : (
          <div className="space-y-3">
            {missing.map(p => (
              <Link key={p.id} to={`/missing/${p.id}`} className="block bg-ops-800 rounded-2xl border border-ops-600 p-5 hover:shadow-lg hover:border-ops-600 transition">
                <div className="flex gap-4">
                  <div className="w-20 h-20 rounded-xl bg-ops-700 overflow-hidden shrink-0">
                    {p.photo_url ? <img src={p.photo_url} alt={p.name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500 text-xl">?</div>}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-lg font-semibold text-slate-100">{p.name}</h3>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="text-sm text-slate-400"><span className="font-mono tracking-wider text-amber-300">{p.case_id}</span> • {p.city || 'Unknown city'}</p>
                    <p className="text-base text-slate-400 mt-1">Age: {p.age || 'Unknown'} • {p.gender || 'Unknown'}</p>
                  </div>
                  <div className="text-right text-sm text-slate-500">
                    {p.created_at ? new Date(p.created_at).toLocaleDateString() : ''}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )
      )}

      {tab === 'found' && (
        found.length === 0 ? (
          <EmptyState message="You haven't reported any found persons yet." action={<Link to="/found/new" className="text-teal-300 hover:underline text-base">Report a found person</Link>} />
        ) : (
          <div className="space-y-3">
            {found.map(p => (
              <div key={p.id} className="bg-ops-800 rounded-2xl border border-ops-600 p-5 shadow-sm">
                <div className="flex gap-4">
                  <div className="w-20 h-20 rounded-xl bg-ops-700 overflow-hidden shrink-0">
                    {p.photo_url ? <img src={p.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500 text-xl">?</div>}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="text-base text-slate-400">Age: {p.age_estimate || 'Unknown'} • {p.gender || 'Unknown'}</p>
                    <p className="text-base text-slate-400">{p.found_location || 'Unknown location'}</p>
                  </div>
                  <div className="text-right text-sm text-slate-500">
                    {p.created_at ? new Date(p.created_at).toLocaleDateString() : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
