import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { missingApi } from '../services/api';
import LocationPicker from '../components/LocationPicker';
import LocationAutocomplete from '../components/LocationAutocomplete';

export default function RegisterMissing() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', age: '', gender: '', guardian_name: '', guardian_contact: '', city: '', last_seen_location: '', latitude: '', longitude: '', description: '' });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setPhoto(f);
      setPreview(URL.createObjectURL(f));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) { setError('Photo is required.'); return; }
    if (!form.name.trim()) { setError('Name is required.'); return; }

    setSubmitting(true); setError('');
    const fd = new FormData();
    fd.append('name', form.name);
    if (form.age) fd.append('age', form.age);
    if (form.gender) fd.append('gender', form.gender);
    if (form.guardian_name) fd.append('guardian_name', form.guardian_name);
    if (form.guardian_contact) fd.append('guardian_contact', form.guardian_contact);
    if (form.city) fd.append('city', form.city);
    if (form.last_seen_location) fd.append('last_seen_location', form.last_seen_location);
    if (form.latitude) fd.append('latitude', form.latitude);
    if (form.longitude) fd.append('longitude', form.longitude);
    if (form.description) fd.append('description', form.description);
    fd.append('photo', photo);

    try {
      const res = await missingApi.create(fd);
      setSuccess(true);
      setTimeout(() => navigate(`/missing/${res.data.data.id}`), 1500);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Registration failed.');
    }
    setSubmitting(false);
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <CheckCircle className="w-20 h-20 text-teal-300 mb-4" />
        <h2 className="text-3xl font-bold text-slate-100">Missing Person Registered</h2>
        <p className="text-slate-400 mt-2 text-lg">Face embedding generated successfully. Redirecting...</p>
      </div>
    );
  }

  const inp = 'w-full px-4 py-2.5 bg-ops-900 border border-ops-500 rounded-lg text-base text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link to="/missing" className="flex items-center gap-2 text-base font-medium text-teal-300 hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back
      </Link>
      <h1 className="text-3xl font-bold text-slate-100">Register Missing Person</h1>

      {error && <div className="bg-red-500/10 border border-red-500/40 text-red-400 rounded-lg p-3.5 text-base">{error}</div>}

      <form onSubmit={handleSubmit} className="bg-ops-800 rounded-2xl border border-ops-600 p-7 space-y-5 shadow-sm">
        {/* Photo */}
        <div>
          <label className="block text-base font-medium text-slate-300 mb-1.5">Photo *</label>
          <div className="flex gap-4 items-center">
            {preview ? (
              <img src={preview} className="w-28 h-28 rounded-xl object-cover border border-ops-600" />
            ) : (
              <div className="w-28 h-28 rounded-xl border-2 border-dashed border-ops-500 flex items-center justify-center text-slate-500">
                <Upload className="w-6 h-6" />
              </div>
            )}
            <input type="file" accept="image/*" onChange={handlePhoto} className="text-base text-slate-300 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-ops-700 file:text-sm file:text-slate-200 hover:file:bg-ops-600" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-5">
          <div className="col-span-2"><label className="block text-base font-medium text-slate-300 mb-1.5">Full Name *</label><input className={inp} value={form.name} onChange={e => setForm({...form, name: e.target.value})} required /></div>
          <div><label className="block text-base font-medium text-slate-300 mb-1.5">Age</label><input type="number" className={inp} value={form.age} onChange={e => setForm({...form, age: e.target.value})} /></div>
          <div><label className="block text-base font-medium text-slate-300 mb-1.5">Gender</label><select className={inp} value={form.gender} onChange={e => setForm({...form, gender: e.target.value})}><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select></div>
          <div><label className="block text-base font-medium text-slate-300 mb-1.5">Guardian Name</label><input className={inp} value={form.guardian_name} onChange={e => setForm({...form, guardian_name: e.target.value})} /></div>
          <div><label className="block text-base font-medium text-slate-300 mb-1.5">Guardian Contact</label><input className={inp} value={form.guardian_contact} onChange={e => setForm({...form, guardian_contact: e.target.value})} /></div>
          <div><label className="block text-base font-medium text-slate-300 mb-1.5">City</label><input className={inp} value={form.city} onChange={e => setForm({...form, city: e.target.value})} /></div>
          <div className="col-span-2"><label className="block text-base font-medium text-slate-300 mb-1.5">Last Seen Location</label>
            <LocationAutocomplete
              dark
              value={form.last_seen_location}
              inputClassName={inp}
              onChange={v => setForm(f => ({ ...f, last_seen_location: v }))}
              onSelect={p => setForm(f => ({ ...f, last_seen_location: p.label, latitude: p.lat.toFixed(6), longitude: p.lng.toFixed(6) }))}
              placeholder="Start typing an area, city or landmark…"
            />
          </div>
          <div className="col-span-2">
            <LocationPicker
              dark
              latitude={form.latitude !== '' ? parseFloat(form.latitude) : null}
              longitude={form.longitude !== '' ? parseFloat(form.longitude) : null}
              onChange={(lat, lng) => setForm({...form, latitude: lat.toFixed(6), longitude: lng.toFixed(6)})}
              label="Last seen / missing location — click the map to drop the pin"
            />
          </div>
          <div><label className="block text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-1.5">Latitude</label><input type="number" step="any" className={`${inp} font-mono`} value={form.latitude} onChange={e => setForm({...form, latitude: e.target.value})} /></div>
          <div><label className="block text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-1.5">Longitude</label><input type="number" step="any" className={`${inp} font-mono`} value={form.longitude} onChange={e => setForm({...form, longitude: e.target.value})} /></div>
          <div className="col-span-2"><label className="block text-base font-medium text-slate-300 mb-1.5">Description</label><textarea rows={3} className={inp} value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
        </div>

        <button type="submit" disabled={submitting} className="w-full py-3.5 bg-amber-400 text-ops-950 rounded-lg text-lg font-semibold hover:bg-amber-300 disabled:opacity-50 transition shadow-sm">
          {submitting ? 'Processing...' : 'Register Missing Person'}
        </button>
      </form>
    </div>
  );
}
