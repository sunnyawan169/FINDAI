import { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicApi } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';
import LocationPicker from '../components/LocationPicker';
import LocationAutocomplete from '../components/LocationAutocomplete';
import CnicAutocomplete from '../components/CnicAutocomplete';
import LiveCameraScanner, { LiveCandidate } from '../components/LiveCameraScanner';
import PublicHeader, { PublicFooter } from '../components/PublicHeader';
import {
  AlertCircle, User, Users, IdCard, Phone, Mail, MapPin, Calendar, FileText,
  Camera, ArrowRight, ArrowLeft, CheckCircle2, Copy, Search, ClipboardList, UserCheck,
} from 'lucide-react';

type ComplaintType = 'missing' | 'found';

const inputCls =
  'w-full px-4 py-3 bg-ops-800 border border-ops-600 rounded-lg text-base text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400 transition';

/** Input with the NAVTTC-style icon square on the inline-end side (flips in Urdu). */
function GovInput({ icon: Icon, mono, ltrField, ...props }: any) {
  return (
    <div className="flex">
      <input
        {...props}
        className={`${inputCls} ${mono || ltrField ? 'font-mono tracking-wider' : ''} ${ltrField ? 'ltr-field' : ''} rounded-e-none`}
      />
      <span className="shrink-0 w-12 flex items-center justify-center bg-ops-800 border border-s-0 border-ops-600 rounded-e-lg text-slate-500">
        <Icon className="w-5 h-5" />
      </span>
    </div>
  );
}

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-base font-semibold text-slate-200 mb-2">
      {children} {required && <span className="text-amber-400">*</span>}
    </label>
  );
}

export default function PublicComplaint() {
  const { t, altDir, fmtDate } = useLanguage();
  const [step, setStep] = useState(0);
  const [type, setType] = useState<ComplaintType>('missing');
  const [personal, setPersonal] = useState({ cnic: '', phone: '', name: '', father: '', email: '' });
  const [details, setDetails] = useState({
    person_name: '', age: '', gender: '', location: '', latitude: '', longitude: '',
    when: '', description: '',
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ tracking_id: string; case_id?: string; matches?: number; matched?: { name: string; case_id: string; overall: number } | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const [liveMatch, setLiveMatch] = useState<LiveCandidate | null>(null);

  const STEPS = [t('complaint.step1'), t('complaint.step2'), t('complaint.step3')];

  const setP = (k: string, v: string) => setPersonal({ ...personal, [k]: v });
  const setD = (k: string, v: string) => setDetails({ ...details, [k]: v });

  const validateStep1 = () => {
    if (!/^\d{13}$/.test(personal.cnic)) return t('complaint.errCnic');
    if (!/^3\d{9}$/.test(personal.phone)) return t('complaint.errPhone');
    if (!personal.name.trim()) return t('complaint.errName');
    if (personal.email && !/^[\w.-]+@[\w.-]+\.\w+$/.test(personal.email)) return t('complaint.errEmail');
    return '';
  };

  const validateStep2 = () => {
    if (type === 'missing' && !details.person_name.trim()) return t('complaint.errMissingName');
    if (!details.location.trim()) return t('complaint.errLocation');
    if (!photo) return t('complaint.errPhoto');
    return '';
  };

  const next = () => {
    setError('');
    const err = step === 0 ? validateStep1() : validateStep2();
    if (err) { setError(err); return; }
    setStep(step + 1);
    window.scrollTo(0, 0);
  };

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) { setPhoto(f); setPreview(URL.createObjectURL(f)); }
  };

  /** Convert a webcam data-URL frame into a File so it submits like an upload. */
  const dataUrlToFile = (dataUrl: string, name: string): File => {
    const [meta, b64] = dataUrl.split(',');
    const mime = meta.match(/:(.*?);/)?.[1] || 'image/jpeg';
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new File([arr], name, { type: mime });
  };

  const submit = async () => {
    setError('');
    setSubmitting(true);
    const fd = new FormData();
    fd.append('cnic', personal.cnic);
    fd.append('phone', personal.phone);
    fd.append('complainant_name', personal.name);
    if (personal.father) fd.append('father_name', personal.father);
    if (personal.email) fd.append('complainant_email', personal.email);
    if (details.gender) fd.append('gender', details.gender);
    if (details.latitude) fd.append('latitude', details.latitude);
    if (details.longitude) fd.append('longitude', details.longitude);
    if (details.description) fd.append('description', details.description);
    if (details.when) fd.append(type === 'missing' ? 'last_seen_time' : 'found_time', details.when);
    fd.append('photo', photo!);
    if (type === 'missing') {
      fd.append('name', details.person_name);
      if (details.age) fd.append('age', details.age);
      fd.append('last_seen_location', details.location);
    } else {
      if (details.age) fd.append('age_estimate', details.age);
      fd.append('found_location', details.location);
    }
    try {
      const res = type === 'missing' ? await publicApi.fileMissing(fd) : await publicApi.fileFound(fd);
      const d = res.data.data;
      setResult({
        tracking_id: d.tracking_id,
        case_id: d.case_id,
        matches: d.total_candidates,
        matched: d.matches?.[0]
          ? { name: d.matches[0].missing_person.name, case_id: d.matches[0].missing_person.case_id, overall: d.matches[0].overall_match_score }
          : null,
      });
      window.scrollTo(0, 0);
    } catch (e: any) {
      setError(e?.response?.data?.detail || t('complaint.errSubmit'));
    }
    setSubmitting(false);
  };

  const copyId = async () => {
    if (!result) return;
    try { await navigator.clipboard.writeText(result.tracking_id); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };

  return (
    <div className="min-h-screen flex flex-col bg-ops-950 ops-grid">
      <PublicHeader active="complaint" />

      {/* Intro strip — the chosen language leads, the other stays as a hint. */}
      <div className="bg-ops-900/70 backdrop-blur-sm border-b border-ops-700 py-5 px-4 text-center">
        <p className="ops-micro text-[10px] text-amber-400 mb-2">{t('complaint.introMicro')}</p>
        <p className="text-base text-slate-100 font-medium">{t('complaint.introMain')}</p>
        <p dir={altDir} className="text-base text-slate-400 mt-1.5">{t('complaint.introAlt')}</p>
      </div>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-10">
        {result ? (
          /* ── Success: tracking ID ── */
          <div className="bg-ops-900 rounded-2xl shadow-2xl shadow-ops-950/60 overflow-hidden ring-1 ring-ops-700">
            <div className="bg-teal-400 text-ops-950 px-6 py-5 flex items-center gap-3">
              <CheckCircle2 className="w-7 h-7 shrink-0" />
              <h2 className="text-xl sm:text-2xl font-bold">{t('complaint.successTitle')}</h2>
            </div>
            <div className="p-8 text-center">
              <p className="text-slate-400 text-base">{t('complaint.successBody')}</p>
              <div className="mt-6 inline-flex items-center gap-3 bg-amber-400/5 border-2 border-dashed border-amber-400 rounded-2xl px-8 py-5">
                <ClipboardList className="w-8 h-8 text-amber-300 shrink-0" />
                <span className="text-2xl sm:text-3xl font-mono font-bold tracking-wider text-amber-300 ltr-field">{result.tracking_id}</span>
                <button onClick={copyId} className="p-2 text-amber-300 hover:bg-ops-700 rounded-lg" title={t('common.copyTracking')}>
                  <Copy className="w-5 h-5" />
                </button>
              </div>
              {copied && <p className="text-sm text-amber-300 mt-2">{t('common.copied')}</p>}
              {result.case_id && (
                <p className="text-sm text-slate-400 mt-3">
                  {t('complaint.internalCaseRef')} <span className="font-mono tracking-wider text-teal-300 ltr-field">{result.case_id}</span>
                </p>
              )}
              {typeof result.matches === 'number' && result.matches > 0 && (
                <div className="mt-4 bg-amber-400/10 border border-amber-400/30 text-amber-300 rounded-lg p-3.5 text-base max-w-md mx-auto">
                  {t('complaint.matchesFound', { count: result.matches })}
                </div>
              )}
              {result.matched && (
                <div className="mt-4 bg-teal-400/10 border border-teal-400/40 text-teal-200 rounded-xl p-4 text-base max-w-md mx-auto">
                  <p className="font-bold flex items-center justify-center gap-2">
                    <UserCheck className="w-5 h-5 shrink-0" /> {t('complaint.potentialMatch', { name: result.matched.name })}
                  </p>
                  <p className="text-sm mt-1">
                    {t('complaint.caseLabel')}{' '}
                    <span className="font-mono tracking-wider text-amber-300 ltr-field">{result.matched.case_id}</span>
                    {' — '}{t('complaint.matchDetail', { pct: (result.matched.overall * 100).toFixed(1) })}
                  </p>
                </div>
              )}
              <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                <Link to="/track" className="px-6 py-3.5 bg-amber-400 text-ops-950 rounded-xl font-semibold text-base hover:bg-amber-300 shadow-lg shadow-amber-500/25 transition flex items-center justify-center gap-2">
                  <Search className="w-5 h-5 shrink-0" /> {t('complaint.trackMine')}
                </Link>
                <button onClick={() => { setResult(null); setStep(0); setPhoto(null); setPreview(''); setLiveMatch(null); setDetails({ person_name: '', age: '', gender: '', location: '', latitude: '', longitude: '', when: '', description: '' }); }}
                  className="px-6 py-3.5 bg-ops-800 text-slate-300 rounded-xl font-semibold text-base hover:bg-ops-700 transition">
                  {t('complaint.fileAnother')}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ── Wizard ── */
          <div className="bg-ops-900 rounded-2xl shadow-2xl shadow-ops-950/60 overflow-hidden ring-1 ring-ops-700">
            <div className="bg-gradient-to-r from-ops-900 to-ops-800 border-b border-ops-700 text-slate-100 px-6 py-5 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-amber-400 text-ops-950 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </span>
              <div>
                <p className="ops-micro text-[10px] text-slate-500">{t('complaint.formMicro')}</p>
                <h2 className="text-xl sm:text-2xl font-bold leading-tight">{t('complaint.formTitle')}</h2>
              </div>
            </div>

            {/* Step indicator */}
            <div className="px-6 sm:px-10 pt-8 pb-2 bg-ops-900 border-b border-ops-700">
              <div className="flex items-center">
                {STEPS.map((label, i) => (
                  <div key={i} className={`flex items-center ${i < STEPS.length - 1 ? 'flex-1' : ''}`}>
                    <div className="flex flex-col items-center">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-base font-bold transition shrink-0 ${
                        i < step ? 'bg-amber-400 text-ops-950' : i === step ? 'bg-amber-400 text-ops-950 ring-4 ring-amber-400/20' : 'bg-ops-700 text-slate-400'
                      }`}>
                        {i < step ? '✓' : i + 1}
                      </div>
                      <span className={`mt-2 text-xs sm:text-sm font-medium text-center ${i === step ? 'text-amber-300' : 'text-slate-400'}`}>{label}</span>
                    </div>
                    {i < STEPS.length - 1 && (
                      <div className={`flex-1 h-0.5 mx-2 sm:mx-4 mb-6 ${i < step ? 'bg-amber-400' : 'bg-ops-700'}`} />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-ops-900 p-6 sm:p-10">
              {error && (
                <div dir="auto" className="bg-red-500/10 border border-red-500/40 text-red-300 rounded-lg p-3.5 text-base mb-6">{error}</div>
              )}

              {/* ── Step 1: Personal Info ── */}
              {step === 0 && (
                <div className="space-y-6">
                  <h3 className="flex items-center gap-2 text-xl font-bold text-slate-100">
                    <User className="w-6 h-6 text-amber-400 shrink-0" /> {t('complaint.personalInfo')}
                  </h3>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <Label required>{t('common.cnicNumber')}</Label>
                      <CnicAutocomplete
                        iconSquare
                        value={personal.cnic}
                        inputClassName={inputCls}
                        onChange={(v) => setP('cnic', v)}
                        onSelect={(p) => setPersonal(prev => ({
                          ...prev,
                          cnic: p.cnic,
                          name: p.name || prev.name,
                          father: p.father_name || prev.father,
                          phone: p.phone || prev.phone,
                          email: p.email || prev.email,
                        }))}
                        placeholder={t('complaint.cnicPlaceholder')}
                      />
                      <p className="text-sm text-slate-500 mt-1.5">{t('complaint.cnicHint')}</p>
                    </div>
                    <div>
                      <Label required>{t('common.phoneNumber')}</Label>
                      <div className="flex">
                        <span className="shrink-0 px-3.5 flex items-center bg-ops-800 border border-e-0 border-ops-600 rounded-s-lg text-base font-mono text-slate-500 ltr-field">+92</span>
                        <input value={personal.phone} maxLength={10}
                          onChange={(e: any) => setP('phone', e.target.value.replace(/\D/g, ''))}
                          placeholder="3XXXXXXXXX" className={`${inputCls} rounded-e-none font-mono tracking-wider ltr-field`} />
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label required>{t('common.fullName')}</Label>
                    <GovInput icon={User} value={personal.name} onChange={(e: any) => setP('name', e.target.value)} placeholder={t('common.asPerCnic')} />
                  </div>
                  <div>
                    <Label>{t('common.fatherName')}</Label>
                    <GovInput icon={Users} value={personal.father} onChange={(e: any) => setP('father', e.target.value)} placeholder={t('common.asPerCnic')} />
                  </div>
                  <div>
                    <Label>{t('common.emailAddress')}</Label>
                    <GovInput icon={Mail} mono ltrField type="email" value={personal.email} onChange={(e: any) => setP('email', e.target.value)} placeholder="abc@gmail.com" />
                  </div>
                </div>
              )}

              {/* ── Step 2: Complaint Details ── */}
              {step === 1 && (
                <div className="space-y-6">
                  <h3 className="flex items-center gap-2 text-xl font-bold text-slate-100">
                    <FileText className="w-6 h-6 text-amber-400 shrink-0" /> {t('complaint.detailsHeading')}
                  </h3>
                  <div>
                    <Label required>{t('complaint.needHelp')}</Label>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {([
                        { key: 'missing', title: t('complaint.typeMissing'), desc: t('complaint.typeMissingDesc') },
                        { key: 'found', title: t('complaint.typeFound'), desc: t('complaint.typeFoundDesc') },
                      ] as const).map(opt => (
                        <button key={opt.key} type="button" onClick={() => setType(opt.key)}
                          className={`text-start rounded-2xl border-2 p-5 transition ${
                            type === opt.key ? 'border-amber-400 bg-amber-400/10 shadow-lg shadow-amber-500/10' : 'border-ops-700 bg-ops-800/60 hover:border-amber-400/60 hover:bg-ops-800'
                          }`}>
                          <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-3 ${type === opt.key ? 'bg-amber-400 text-ops-950' : 'bg-ops-800 text-slate-400'}`}>
                            {opt.key === 'missing' ? <Users className="w-7 h-7" /> : <User className="w-7 h-7" />}
                          </div>
                          <p className="font-bold text-slate-100 text-lg">{opt.title}</p>
                          <p className="text-sm text-slate-400 mt-0.5">{opt.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <Label required={type === 'missing'}>{type === 'missing' ? t('complaint.missingPersonName') : t('complaint.foundAgeEstimate')}</Label>
                      {type === 'missing' ? (
                        <GovInput icon={User} value={details.person_name} onChange={(e: any) => setD('person_name', e.target.value)} placeholder={t('complaint.missingNamePlaceholder')} />
                      ) : (
                        <GovInput icon={User} type="number" min={0} max={120} value={details.age} onChange={(e: any) => setD('age', e.target.value)} placeholder={t('complaint.agePlaceholder')} />
                      )}
                    </div>
                    <div>
                      <Label>{type === 'missing' ? t('complaint.ageIfKnown') : t('complaint.genderIfKnown')}</Label>
                      {type === 'missing' ? (
                        <GovInput icon={Calendar} type="number" min={0} max={120} value={details.age} onChange={(e: any) => setD('age', e.target.value)} placeholder={t('complaint.ageInYears')} />
                      ) : (
                        <select value={details.gender} onChange={(e: any) => setD('gender', e.target.value)} className={inputCls}>
                          <option value="">{t('common.selectGender')}</option>
                          <option value="MALE">{t('common.male')}</option>
                          <option value="FEMALE">{t('common.female')}</option>
                          <option value="OTHER">{t('common.other')}</option>
                        </select>
                      )}
                    </div>
                  </div>
                  {type === 'missing' && (
                    <div>
                      <Label>{t('complaint.genderIfKnown')}</Label>
                      <select value={details.gender} onChange={(e: any) => setD('gender', e.target.value)} className={inputCls}>
                        <option value="">{t('common.selectGender')}</option>
                        <option value="MALE">{t('common.male')}</option>
                        <option value="FEMALE">{t('common.female')}</option>
                        <option value="OTHER">{t('common.other')}</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <Label required>{type === 'missing' ? t('complaint.lastSeenLocation') : t('complaint.foundLocation')}</Label>
                    <LocationAutocomplete
                      dark
                      iconSquare
                      translate
                      value={details.location}
                      inputClassName={inputCls}
                      onChange={(v) => setD('location', v)}
                      onSelect={(p) => setDetails(d => ({ ...d, location: p.label, latitude: p.lat.toFixed(6), longitude: p.lng.toFixed(6) }))}
                      placeholder={t('complaint.locationPlaceholder')}
                    />
                  </div>
                  <div>
                    <Label>{t('complaint.pickOnMap')}</Label>
                    <LocationPicker
                      dark
                      translate
                      latitude={details.latitude !== '' ? parseFloat(details.latitude) : null}
                      longitude={details.longitude !== '' ? parseFloat(details.longitude) : null}
                      onChange={(lat, lng) => setDetails({ ...details, latitude: lat.toFixed(6), longitude: lng.toFixed(6) })}
                      label={type === 'missing' ? t('complaint.mapLabelMissing') : t('complaint.mapLabelFound')}
                    />
                  </div>
                  <div>
                    <Label>{type === 'missing' ? t('complaint.lastSeenDateTime') : t('complaint.foundDateTime')}</Label>
                    <GovInput icon={Calendar} type="datetime-local" ltrField value={details.when} onChange={(e: any) => setD('when', e.target.value)} />
                  </div>
                  <div>
                    <Label>{t('complaint.description')}</Label>
                    <textarea rows={4} value={details.description} onChange={(e: any) => setD('description', e.target.value)}
                      className={inputCls} placeholder={t('complaint.descriptionPlaceholder')} />
                  </div>
                  {type === 'found' && (
                    <div className="space-y-4">
                      <LiveCameraScanner
                        onMatch={(c, dataUrl) => {
                          setLiveMatch(c);
                          setPhoto(dataUrlToFile(dataUrl, 'live-capture.jpg'));
                          setPreview(dataUrl);
                        }}
                        onCapture={(dataUrl) => {
                          setLiveMatch(null);
                          setPhoto(dataUrlToFile(dataUrl, 'camera-capture.jpg'));
                          setPreview(dataUrl);
                        }}
                      />
                      {liveMatch && (
                        <div className="bg-teal-400/10 border border-teal-400/40 rounded-2xl p-5 flex items-center gap-4">
                          {liveMatch.photo_url ? (
                            <img src={liveMatch.photo_url} alt={liveMatch.name} className="w-20 h-20 rounded-xl object-cover border border-ops-600 shrink-0" />
                          ) : (
                            <div className="w-20 h-20 rounded-xl bg-teal-400/15 flex items-center justify-center shrink-0"><UserCheck className="w-9 h-9 text-teal-300" /></div>
                          )}
                          <div>
                            <p className="text-lg font-bold text-teal-200 flex items-center gap-2"><UserCheck className="w-5 h-5 shrink-0" /> {t('complaint.potentialMatch', { name: liveMatch.name })}</p>
                            <p className="text-base text-teal-300">
                              {t('complaint.caseLabel')}{' '}
                              <span className="font-mono tracking-wider text-amber-300 ltr-field">{liveMatch.case_id}</span>
                              {' · '}
                              {t('complaint.scoreFaceOverall', {
                                face: (liveMatch.face_similarity * 100).toFixed(1),
                                overall: (liveMatch.overall_match_score * 100).toFixed(1),
                              })}
                            </p>
                            <p className="text-sm text-teal-300 mt-1">{t('complaint.liveMatchAttached')}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <div>
                    <Label required>{t('complaint.photoLabel')}</Label>
                    <div className="flex flex-col sm:flex-row gap-4 items-start">
                      <label className="flex-1 w-full cursor-pointer flex items-center gap-4 border-2 border-dashed border-ops-600 hover:border-amber-400 hover:bg-amber-400/5 rounded-2xl p-5 bg-ops-800/50 transition">
                        <Camera className="w-9 h-9 text-amber-300 shrink-0" />
                        <div>
                          <p className="text-base font-medium text-slate-200">{photo ? photo.name : t('complaint.photoCta')}</p>
                          <p className="text-sm text-slate-400">{t('complaint.photoHint')}</p>
                        </div>
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} className="hidden" />
                      </label>
                      {preview && <img src={preview} alt="preview" className="w-28 h-28 rounded-xl object-cover border border-ops-600 shrink-0" />}
                    </div>
                  </div>
                </div>
              )}

              {/* ── Step 3: Review & Submit ── */}
              {step === 2 && (
                <div className="space-y-6">
                  <h3 className="flex items-center gap-2 text-xl font-bold text-slate-100">
                    <CheckCircle2 className="w-6 h-6 text-teal-400 shrink-0" /> {t('complaint.reviewHeading')}
                  </h3>
                  <div className="bg-ops-800/50 border border-ops-700 rounded-2xl divide-y divide-ops-700 text-base">
                    {[
                      [t('complaint.reviewType'), type === 'missing' ? t('complaint.typeMissing') : t('complaint.typeFound')],
                      [t('complaint.reviewCnic'), personal.cnic, true],
                      [t('complaint.reviewPhone'), `+92${personal.phone}`, true],
                      [t('complaint.reviewComplainant'), personal.father ? t('complaint.sonOf', { name: personal.name, father: personal.father }) : personal.name],
                      [t('complaint.reviewEmail'), personal.email || '—', !!personal.email],
                      [type === 'missing' ? t('complaint.typeMissing') : t('complaint.reviewFoundPerson'), type === 'missing' ? details.person_name : (details.age || '—')],
                      [t('complaint.reviewGender'), details.gender === 'MALE' ? t('common.male') : details.gender === 'FEMALE' ? t('common.female') : details.gender === 'OTHER' ? t('common.other') : '—'],
                      [type === 'missing' ? t('complaint.lastSeenLocation') : t('complaint.foundLocation'), details.location],
                      [t('complaint.reviewCoordinates'), details.latitude ? `${details.latitude}, ${details.longitude}` : '—', true],
                      [type === 'missing' ? t('complaint.reviewLastSeenTime') : t('complaint.reviewFoundTime'), details.when ? fmtDate(details.when) : '—'],
                      [t('complaint.description'), details.description || '—'],
                      ...(type === 'found' && liveMatch
                        ? [[t('complaint.reviewLiveMatch'), t('complaint.liveMatchSummary', {
                            name: liveMatch.name,
                            case: liveMatch.case_id,
                            pct: (liveMatch.overall_match_score * 100).toFixed(1),
                          }), true]]
                        : []),
                    ].map(([k, v, mono], idx) => (
                      <div key={idx} className="grid grid-cols-3 gap-3 px-5 py-3">
                        <span className="ops-micro text-[11px] text-slate-500 self-center">{k as string}</span>
                        <span dir={mono ? 'ltr' : undefined} className={`col-span-2 font-medium text-slate-200 break-words ${mono ? 'font-mono tracking-wider text-teal-300' : ''}`}>{v as string}</span>
                      </div>
                    ))}
                    {preview && (
                      <div className="px-5 py-4 flex items-center gap-4">
                        <span className="ops-micro text-[11px] text-slate-500">{t('complaint.reviewPhoto')}</span>
                        <img src={preview} alt="upload" className="w-24 h-24 rounded-xl object-cover border border-ops-600" />
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-slate-400">{t('complaint.disclaimer')}</p>
                </div>
              )}

              {/* Nav buttons */}
              <div className="mt-8 flex gap-3">
                {step > 0 && (
                  <button onClick={() => { setError(''); setStep(step - 1); }}
                    className="px-6 py-3.5 bg-ops-700 text-slate-300 rounded-xl font-semibold text-base hover:bg-ops-600 transition flex items-center gap-2">
                    <ArrowLeft className="w-5 h-5 rtl:rotate-180 shrink-0" /> {t('common.back')}
                  </button>
                )}
                {step < 2 ? (
                  <button onClick={next}
                    className="flex-1 py-3.5 bg-amber-400 text-ops-950 rounded-xl text-lg font-bold hover:bg-amber-300 shadow-lg shadow-amber-500/25 transition flex items-center justify-center gap-2">
                    {t('common.next')} <ArrowRight className="w-5 h-5 rtl:rotate-180 shrink-0" />
                  </button>
                ) : (
                  <button onClick={submit} disabled={submitting}
                    className="flex-1 py-3.5 bg-amber-400 text-ops-950 rounded-xl text-lg font-bold hover:bg-amber-300 disabled:opacity-50 shadow-lg shadow-amber-500/25 transition flex items-center justify-center gap-2">
                    {submitting ? t('common.submitting') : t('complaint.submit')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
