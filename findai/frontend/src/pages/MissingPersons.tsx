import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { missingApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingState, { EmptyState, ErrorState } from '../components/States';
import type { MissingPerson } from '../types';

export default function MissingPersons() {
  const [persons, setPersons] = useState<MissingPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const res = await missingApi.list();
      setPersons(res.data);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Failed to load missing persons.');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-slate-100">Missing Persons</h1>
        <Link to="/missing/new" className="flex items-center gap-2 px-5 py-2.5 bg-amber-400 text-ops-950 rounded-lg text-base font-semibold hover:bg-amber-300 transition shadow-sm">
          <Plus className="w-5 h-5" /> Register Missing Person
        </Link>
      </div>

      {persons.length === 0 ? (
        <EmptyState
          message="No missing persons registered yet."
          action={<Link to="/missing/new" className="text-teal-300 hover:underline text-base">Register the first case</Link>}
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {persons.map((p) => (
            <Link key={p.id} to={`/missing/${p.id}`} className="bg-ops-800 rounded-2xl border border-ops-600 p-5 hover:shadow-lg hover:border-ops-600 transition">
              <div className="flex gap-4">
                <div className="w-24 h-24 rounded-xl bg-ops-700 overflow-hidden shrink-0">
                  {p.photo_url ? (
                    <img src={p.photo_url} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-500 text-2xl">?</div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-lg font-semibold text-slate-100 truncate">{p.name}</h3>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="text-sm font-mono tracking-wider text-amber-300">{p.case_id}</p>
                  <p className="text-base text-slate-400 mt-1">Age: {p.age || 'Unknown'}</p>
                  <p className="text-base text-slate-400">{p.city || 'Unknown location'}</p>
                  <p className="text-sm text-slate-500 mt-1">Embedding: <span className="font-mono uppercase tracking-wider text-teal-400/90">{p.has_embedding ? 'Yes' : 'No'}</span></p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
