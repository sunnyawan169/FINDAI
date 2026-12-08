import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { missingApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingState, { ErrorState } from '../components/States';
import type { MissingPerson } from '../types';

export default function MissingPersonDetail() {
  const { id } = useParams<{ id: string }>();
  const [person, setPerson] = useState<MissingPerson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await missingApi.get(id);
      setPerson(res.data);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Failed to load case.');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!person) return null;

  return (
    <div className="space-y-6">
      <Link to="/missing" className="flex items-center gap-2 text-sm text-teal-300 hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back to Missing Persons
      </Link>

      <div className="bg-ops-800 rounded-xl border border-ops-600 p-6">
        <div className="flex gap-6">
          <div className="w-48 h-48 rounded-xl bg-ops-700 overflow-hidden shrink-0">
            {person.photo_url ? (
              <img src={person.photo_url} alt={person.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-500 text-4xl">?</div>
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold text-slate-100">{person.name}</h1>
              <StatusBadge status={person.status} />
            </div>
            <p className="text-sm text-slate-400 mb-4">Case: <span className="font-mono tracking-wider text-amber-300">{person.case_id}</span></p>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><span className="text-slate-400">Age:</span> <span className="font-medium">{person.age || 'Unknown'}</span></div>
              <div><span className="text-slate-400">Gender:</span> <span className="font-medium">{person.gender || 'Unknown'}</span></div>
              <div><span className="text-slate-400">City:</span> <span className="font-medium">{person.city || 'Unknown'}</span></div>
              <div><span className="text-slate-400">Guardian:</span> <span className="font-medium">{person.guardian_name || 'N/A'}</span></div>
              <div className="col-span-2"><span className="text-slate-400">Last Seen:</span> <span className="font-medium">{person.last_seen_location || 'Unknown'}</span></div>
              <div className="col-span-2"><span className="text-slate-400">Description:</span> <span className="font-medium">{person.description || 'N/A'}</span></div>
              <div><span className="text-slate-400">Face Embedding:</span> <span className="font-medium">{person.has_embedding ? 'Generated' : 'None'}</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
