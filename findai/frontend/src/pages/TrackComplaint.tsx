import { useState } from 'react';
import { publicApi } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';
import PublicHeader, { PublicFooter } from '../components/PublicHeader';
import StatusBadge from '../components/StatusBadge';
import {
  Search, ClipboardList, IdCard, FileText, MapPin, Calendar, Users, User,
} from 'lucide-react';

type Complaint = {
  type: string;
  tracking_id: string | null;
  case_id: string | null;
  person_name: string | null;
  location: string | null;
  status: string;
  match_count?: number;
  filed_at: string | null;
  updated_at: string | null;
};

const inputCls =
  'w-full px-4 py-3 bg-ops-800 border border-ops-600 rounded-lg text-base text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400 transition';

export default function TrackComplaint() {
  const { t, altDir, fmtDate } = useLanguage();
  const [mode, setMode] = useState<'tracking' | 'cnic'>('tracking');
  const [trackingId, setTrackingId] = useState('');
  const [cnic, setCnic] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<Complaint[] | null>(null);

  const track = async () => {
    setError(''); setLoading(true); setResults(null);
    try {
      const payload = mode === 'tracking'
        ? { tracking_id: trackingId.trim() }
        : { cnic: cnic.trim(), phone: phone.trim() };
      const res = await publicApi.track(payload);
      setResults(res.data.complaints || []);
    } catch (e: any) {
      setError(e?.response?.data?.detail || t('track.errTrack'));
    }
    setLoading(false);
  };

  /** Backend reports the complaint kind in upper-case English. */
  const typeLabel = (raw: string) =>
    raw === 'MISSING PERSON' ? t('track.typeMissing')
      : raw === 'FOUND PERSON' ? t('track.typeFound')
        : raw;

  return (
    <div className="min-h-screen flex flex-col bg-ops-950 ops-grid">
      <PublicHeader active="track" />

      {/* Intro strip — the chosen language leads, the other stays as a hint. */}
      <div className="bg-ops-900/70 backdrop-blur-sm border-b border-ops-700 py-5 px-4 text-center">
        <p className="ops-micro text-[10px] text-amber-400 mb-2">{t('track.introMicro')}</p>
        <p className="text-base text-slate-100 font-medium">{t('track.introMain')}</p>
        <p dir={altDir} className="text-base text-slate-400 mt-1.5">{t('track.introAlt')}</p>
      </div>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-ops-900 rounded-2xl shadow-2xl shadow-ops-950/60 overflow-hidden ring-1 ring-ops-700">
          <div className="bg-gradient-to-r from-ops-900 to-ops-800 border-b border-ops-700 text-slate-100 px-6 py-5 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-amber-400 text-ops-950 flex items-center justify-center shrink-0">
              <Search className="w-5 h-5" />
            </span>
            <div>
              <p className="ops-micro text-[10px] text-slate-500">{t('track.headerMicro')}</p>
              <h2 className="text-xl sm:text-2xl font-bold leading-tight">{t('track.headerTitle')}</h2>
            </div>
          </div>

          <div className="bg-ops-900 p-6 sm:p-8">
            {/* Mode tabs */}
            <div className="flex rounded-xl border border-ops-700 bg-ops-800/60 p-1.5 text-base font-semibold mb-7 w-full sm:w-auto sm:inline-flex">
              <button onClick={() => setMode('tracking')}
                className={`flex-1 sm:flex-none px-5 py-2.5 rounded-lg transition flex items-center justify-center gap-2 ${mode === 'tracking' ? 'bg-amber-400 text-ops-950 shadow' : 'text-slate-400 hover:text-amber-300'}`}>
                <ClipboardList className="w-5 h-5 shrink-0" /> {t('track.tabTracking')}
              </button>
              <button onClick={() => setMode('cnic')}
                className={`flex-1 sm:flex-none px-5 py-2.5 rounded-lg transition flex items-center justify-center gap-2 ${mode === 'cnic' ? 'bg-amber-400 text-ops-950 shadow' : 'text-slate-400 hover:text-amber-300'}`}>
                <IdCard className="w-5 h-5 shrink-0" /> {t('track.tabCnic')}
              </button>
            </div>

            {mode === 'tracking' ? (
              <div>
                <label className="block text-base font-semibold text-slate-200 mb-2">{t('track.trackingId')} <span className="text-amber-400">*</span></label>
                <input value={trackingId} onChange={e => setTrackingId(e.target.value.toUpperCase())}
                  placeholder={t('track.trackingIdPlaceholder')} className={`${inputCls} font-mono tracking-wider text-teal-300 ltr-field`} />
                <p className="text-sm text-slate-400 mt-1.5">{t('track.trackingIdHint')}</p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-base font-semibold text-slate-200 mb-2">{t('common.cnicNumber')} <span className="text-amber-400">*</span></label>
                  <input value={cnic} maxLength={13} onChange={e => setCnic(e.target.value.replace(/\D/g, ''))}
                    placeholder={t('common.digits13')} className={`${inputCls} font-mono tracking-wider ltr-field`} />
                </div>
                <div>
                  <label className="block text-base font-semibold text-slate-200 mb-2">{t('common.phoneNumber')} <span className="text-amber-400">*</span></label>
                  <div className="flex">
                    <span className="shrink-0 px-3.5 flex items-center bg-ops-800 border border-e-0 border-ops-600 rounded-s-lg text-base font-mono text-slate-500 ltr-field">+92</span>
                    <input value={phone} maxLength={10} onChange={e => setPhone(e.target.value.replace(/\D/g, ''))}
                      placeholder="3XXXXXXXXX" className={`${inputCls} rounded-e-none font-mono tracking-wider ltr-field`} />
                  </div>
                </div>
              </div>
            )}

            {error && <div dir="auto" className="bg-red-500/10 border border-red-500/40 text-red-300 rounded-lg p-3.5 text-base mt-5">{error}</div>}

            <button onClick={track} disabled={loading}
              className="mt-7 w-full py-3.5 bg-amber-400 text-ops-950 rounded-xl text-lg font-bold hover:bg-amber-300 disabled:opacity-50 shadow-lg shadow-amber-500/25 transition flex items-center justify-center gap-2">
              <Search className="w-5 h-5 shrink-0" /> {loading ? t('track.searching') : t('track.trackStatus')}
            </button>
          </div>
        </div>

        {/* Results */}
        {results && (
          <div className="mt-7 space-y-4">
            {results.length === 0 ? (
              <div className="bg-ops-900 rounded-2xl border border-ops-700 p-8 text-center text-slate-400 text-base shadow-lg shadow-ops-950/40">
                {t('track.noResults')}
              </div>
            ) : (
              results.map(c => (
                <div key={`${c.type}-${c.tracking_id}`} className="bg-ops-900 rounded-2xl shadow-lg shadow-ops-950/40 border border-ops-700 overflow-hidden">
                  <div className="px-5 py-4 bg-ops-800/60 border-b border-ops-700 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${c.type === 'MISSING PERSON' ? 'bg-amber-400/15 text-amber-300' : 'bg-sky-400/15 text-sky-300'}`}>
                        {c.type === 'MISSING PERSON' ? <Users className="w-6 h-6" /> : <User className="w-6 h-6" />}
                      </span>
                      <div>
                        <p className="font-bold text-slate-100 text-base">{typeLabel(c.type)}</p>
                        <p className="font-mono text-sm tracking-wider text-amber-300 ltr-field">
                          {c.tracking_id}{c.case_id ? ` • ${c.case_id}` : ''}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={c.status} translate />
                  </div>
                  <div className="p-5 grid sm:grid-cols-2 gap-x-8 gap-y-3 text-base">
                    {c.person_name && (
                      <div className="flex items-center gap-2 text-slate-400"><FileText className="w-5 h-5 text-slate-500 shrink-0" /> {t('track.person')} <span className="font-medium text-slate-200">{c.person_name}</span></div>
                    )}
                    <div className="flex items-center gap-2 text-slate-400"><MapPin className="w-5 h-5 text-slate-500 shrink-0" /> {t('track.location')} <span className="font-medium text-slate-200">{c.location || '—'}</span></div>
                    <div className="flex items-center gap-2 text-slate-400"><Calendar className="w-5 h-5 text-slate-500 shrink-0" /> {t('track.filed')} <span className="font-medium text-slate-200 ltr-field">{fmtDate(c.filed_at)}</span></div>
                    {typeof c.match_count === 'number' && (
                      <div className="flex items-center gap-2 text-slate-400"><Search className="w-5 h-5 text-slate-500 shrink-0" /> {t('track.potentialMatches')} <span className="font-medium text-slate-200">{c.match_count}</span></div>
                    )}
                  </div>
                  <div className="px-5 py-3.5 bg-amber-400/5 border-t border-ops-700 text-sm text-slate-400">
                    {c.status === 'RESOLVED' || c.status === 'VERIFIED'
                      ? t('track.noteResolved')
                      : c.status === 'MATCHED'
                        ? t('track.noteMatched')
                        : t('track.noteDefault')}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
