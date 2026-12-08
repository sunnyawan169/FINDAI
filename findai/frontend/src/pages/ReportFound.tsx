import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Upload, CheckCircle, Search } from 'lucide-react';
import { foundApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import LocationPicker from '../components/LocationPicker';
import LocationAutocomplete from '../components/LocationAutocomplete';
import StatusBadge from '../components/StatusBadge';

type Candidate = {
  match_id: string;
  missing_person_id: string;
  face_similarity: number;
  age_score: number;
  gender_score: number;
  overall_match_score: number;
  status: string;
  missing_person: { id: string; case_id: string; name: string; age: number | null; gender: string | null; photo_url: string | null; status: string; last_seen_location: string | null };
};

export default function ReportFound() {
  const { isAdmin } = useAuth();
  const [form, setForm] = useState({ age_estimate: '', gender: '', found_location: '', latitude: '', longitude: '', description: '' });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState('');
  const [error, setError] = useState('');
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [foundPerson, setFoundPerson] = useState<any>(null);

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (f) { setPhoto(f); setPreview(URL.createObjectURL(f)); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) { setError('Photo is required.'); return; }
    setSubmitting(true); setError('');
    const fd = new FormData();
    fd.append('photo', photo);
    if (form.age_estimate) fd.append('age_estimate', form.age_estimate);
    if (form.gender) fd.append('gender', form.gender);
    if (form.found_location) fd.append('found_location', form.found_location);
    if (form.latitude) fd.append('latitude', form.latitude);
    if (form.longitude) fd.append('longitude', form.longitude);
    if (form.description) fd.append('description', form.description);

    try {
      setStep('Detecting face...');
      await new Promise(r => setTimeout(r, 500));
      setStep('Generating biometric representation...');
      await new Promise(r => setTimeout(r, 500));
      setStep('Searching registered cases...');
      const res = await foundApi.create(fd);
      setStep('Ranking possible matches...');
      await new Promise(r => setTimeout(r, 300));
      setFoundPerson(res.data.data.found_person);
      setCandidates(res.data.data.matches || []);
      setStep('done');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to process.');
      setStep('');
    }
    setSubmitting(false);
  };

  const inp = 'w-full px-4 py-2.5 bg-ops-900 border border-ops-500 rounded-lg text-base text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400';

  if (step === 'done') {
    return (
      <div className="space-y-6">
        <Link to="/found" className="flex items-center gap-2 text-base font-medium text-teal-300 hover:underline"><ArrowLeft className="w-4 h-4" /> Back</Link>
        <div className="bg-teal-500/10 border border-teal-500/30 rounded-xl p-4 flex items-center gap-3">
          <CheckCircle className="w-10 h-10 text-teal-300" />
          <div>
            <h2 className="text-lg font-bold text-teal-300">Report Submitted</h2>
            <p className="text-base text-teal-300">{candidates.length} potential match{candidates.length !== 1 ? 'es' : ''} found.</p>
          </div>
        </div>

        {candidates.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">TOP POTENTIAL MATCHES</h2>
            <div className="space-y-4">
              {candidates.map((c, i) => (
                <div key={c.match_id} className="bg-ops-800 rounded-2xl border border-ops-600 p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-9 h-9 rounded-full bg-teal-400/10 text-amber-300 flex items-center justify-center font-bold text-base">#{i + 1}</span>
                    <h3 className="text-lg font-bold text-slate-100">{c.missing_person.name}</h3>
                    <StatusBadge status={c.status} />
                    <span className="ml-auto text-3xl font-bold text-teal-300">{(c.overall_match_score * 100).toFixed(1)}%</span>
                  </div>
                  <div className="flex gap-4">
                    <div className="text-center">
                      <p className="text-sm text-slate-400 mb-1">Missing</p>
                      <div className="w-28 h-28 rounded-xl bg-ops-700 overflow-hidden">
                        {c.missing_person.photo_url ? <img src={c.missing_person.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500">?</div>}
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-slate-400 mb-1">Found</p>
                      <div className="w-28 h-28 rounded-xl bg-ops-700 overflow-hidden">
                        {foundPerson?.photo_url ? <img src={foundPerson.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500">?</div>}
                      </div>
                    </div>
                    <div className="flex-1 grid grid-cols-2 gap-2.5 text-base ml-4">
                      <div><span className="text-slate-400">Case:</span> <span className="font-mono tracking-wider text-amber-300">{c.missing_person.case_id}</span></div>
                      <div><span className="text-slate-400">Face:</span> <span className="font-mono text-teal-300">{(c.face_similarity * 100).toFixed(1)}%</span></div>
                      <div><span className="text-slate-400">Age:</span> <span className="font-mono text-sky-300">{(c.age_score * 100).toFixed(0)}%</span></div>
                      <div><span className="text-slate-400">Gender:</span> <span className="font-mono text-slate-300">{(c.gender_score * 100).toFixed(0)}%</span></div>
                      <div><span className="text-slate-400">Status:</span> {c.missing_person.status}</div>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2 items-center">
                    {isAdmin ? (
                      <Link to={`/verification`} className="px-4 py-2 bg-amber-400 text-ops-950 rounded-lg text-base font-medium hover:bg-amber-300">Open Verification</Link>
                    ) : (
                      <p className="text-sm text-slate-400">An administrator will review this match. You'll be notified in your Inbox once confirmed.</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {candidates.length === 0 && (
          <div className="text-center py-12 text-slate-400 text-lg">
            <p>No strong candidate match found.</p>
            <p className="text-base mt-1">The case has been registered for future comparison.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link to="/found" className="flex items-center gap-2 text-base font-medium text-teal-300 hover:underline"><ArrowLeft className="w-4 h-4" /> Back</Link>
      <h1 className="text-3xl font-bold text-slate-100">Report Found Person</h1>
      {error && <div className="bg-red-500/10 border border-red-500/40 text-red-400 rounded-lg p-3.5 text-base">{error}</div>}
      {submitting && step && (
        <div className="bg-ops-700/60 border border-ops-600 rounded-xl p-4 flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-ops-500 border-t-amber-400 rounded-full animate-spin" />
          <p className="text-base text-teal-300 font-medium">{step}</p>
        </div>
      )}
      <form onSubmit={handleSubmit} className="bg-ops-800 rounded-2xl border border-ops-600 p-7 space-y-5 shadow-sm">
        <div>
          <label className="block text-base font-medium text-slate-300 mb-1.5">Photo *</label>
          <div className="flex gap-4 items-center">
            {preview ? <img src={preview} className="w-28 h-28 rounded-xl object-cover border border-ops-600" /> : <div className="w-28 h-28 rounded-xl border-2 border-dashed border-ops-500 flex items-center justify-center text-slate-500"><Upload className="w-6 h-6" /></div>}
            <input type="file" accept="image/*" onChange={handlePhoto} className="text-base text-slate-300 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-ops-700 file:text-sm file:text-slate-200 hover:file:bg-ops-600" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-5">
          <div><label className="block text-base font-medium text-slate-300 mb-1.5">Approx. Age</label><input type="number" className={inp} value={form.age_estimate} onChange={e => setForm({...form, age_estimate: e.target.value})} /></div>
          <div><label className="block text-base font-medium text-slate-300 mb-1.5">Gender</label><select className={inp} value={form.gender} onChange={e => setForm({...form, gender: e.target.value})}><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select></div>
          <div className="col-span-2"><label className="block text-base font-medium text-slate-300 mb-1.5">Found Location</label>
            <LocationAutocomplete
              dark
              value={form.found_location}
              inputClassName={inp}
              onChange={v => setForm(f => ({ ...f, found_location: v }))}
              onSelect={p => setForm(f => ({ ...f, found_location: p.label, latitude: p.lat.toFixed(6), longitude: p.lng.toFixed(6) }))}
              placeholder="Start typing an area, city or landmark…"
            />
          </div>
          <div className="col-span-2">
            <LocationPicker
              dark
              latitude={form.latitude !== '' ? parseFloat(form.latitude) : null}
              longitude={form.longitude !== '' ? parseFloat(form.longitude) : null}
              onChange={(lat, lng) => setForm({...form, latitude: lat.toFixed(6), longitude: lng.toFixed(6)})}
              label="Found location — click the map to drop the pin"
            />
          </div>
          <div><label className="block text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-1.5">Latitude</label><input type="number" step="any" className={`${inp} font-mono`} value={form.latitude} onChange={e => setForm({...form, latitude: e.target.value})} /></div>
          <div><label className="block text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-1.5">Longitude</label><input type="number" step="any" className={`${inp} font-mono`} value={form.longitude} onChange={e => setForm({...form, longitude: e.target.value})} /></div>
          <div className="col-span-2"><label className="block text-base font-medium text-slate-300 mb-1.5">Description</label><textarea rows={2} className={inp} value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
        </div>
        <button type="submit" disabled={submitting} className="w-full py-3.5 bg-amber-400 text-ops-950 rounded-lg text-lg font-semibold hover:bg-amber-300 disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm">
          <Search className="w-5 h-5" /> {submitting ? 'Analyzing...' : 'Submit & Search Matches'}
        </button>
      </form>
    </div>
  );
}
