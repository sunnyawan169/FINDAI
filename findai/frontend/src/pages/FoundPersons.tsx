import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { foundApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingState, { EmptyState, ErrorState } from '../components/States';
import type { FoundPerson } from '../types';

export default function FoundPersons() {
  const [persons, setPersons] = useState<FoundPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try { const res = await foundApi.list(); setPersons(res.data); }
    catch (e: any) { setError(e?.response?.data?.detail || 'Failed to load.'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-slate-100">Found Persons</h1>
        <Link to="/found/new" className="flex items-center gap-2 px-5 py-2.5 bg-amber-400 text-ops-950 rounded-lg text-base font-semibold hover:bg-amber-300 transition shadow-sm">
          <Plus className="w-5 h-5" /> Report Found Person
        </Link>
      </div>
      {persons.length === 0 ? (
        <EmptyState message="No found persons reported yet." action={<Link to="/found/new" className="text-teal-300 hover:underline text-base">Report the first one</Link>} />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {persons.map(p => (
            <div key={p.id} className="bg-ops-800 rounded-2xl border border-ops-600 p-5 shadow-sm">
              <div className="flex gap-4">
                <div className="w-24 h-24 rounded-xl bg-ops-700 overflow-hidden shrink-0">
                  {p.photo_url ? <img src={p.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500">?</div>}
                </div>
                <div>
                  <StatusBadge status={p.status} />
                  <p className="text-base text-slate-400 mt-1">Age: {p.age_estimate || 'Unknown'}</p>
                  <p className="text-base text-slate-400">{p.found_location || 'Unknown location'}</p>
                  <p className="text-sm text-slate-500 mt-1">{p.created_at ? new Date(p.created_at).toLocaleDateString() : ''}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
