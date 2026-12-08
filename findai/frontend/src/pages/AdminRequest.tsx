import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminRequestApi } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';
import PublicHeader, { PublicFooter } from '../components/PublicHeader';
import {
  ShieldCheck, User, Mail, Lock, IdCard, CheckCircle2, ArrowLeft, Clock,
} from 'lucide-react';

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
      <span className="shrink-0 w-11 flex items-center justify-center bg-ops-800 border border-s-0 border-ops-600 rounded-e-md text-slate-500">
        <Icon className="w-4 h-4" />
      </span>
    </div>
  );
}

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-sm font-semibold text-slate-200 mb-1.5">
      {children} {required && <span className="text-amber-400">*</span>}
    </label>
  );
}

/**
 * Public page for staff (government / field officers) to REQUEST an admin
 * account. The request is stored in the DB as PENDING and only becomes usable
 * after a SUPER ADMIN approves it — the requester cannot sign in before that.
 */
export default function AdminRequest() {
  const { t } = useLanguage();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', phone: '', cnic: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) return setError(t('complaint.errName'));
    if (!/^[\w.-]+@[\w.-]+\.\w+$/.test(form.email)) return setError(t('complaint.errEmail'));
    if (form.password.length < 8) return setError(t('admin.errPassword'));
    if (form.password !== form.confirm) return setError(t('admin.errMatch'));
    if (form.cnic && !/^\d{13}$/.test(form.cnic)) return setError(t('admin.errCnic'));
    if (form.phone && !/^3\d{9}$/.test(form.phone)) return setError(t('complaint.errPhone'));
    setLoading(true);
    try {
      await adminRequestApi.request({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone ? `+92${form.phone}` : undefined,
        cnic: form.cnic || undefined,
      });
      setSubmitted(true);
      window.scrollTo(0, 0);
    } catch (err: any) {
      setError(err?.response?.data?.detail || t('admin.errSubmit'));
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-ops-950 ops-grid">
      <PublicHeader />

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-8">
        {submitted ? (
          /* ── Success: awaiting super admin approval ── */
          <div className="bg-ops-900 rounded-2xl shadow-2xl shadow-ops-950/60 ring-1 ring-ops-700 overflow-hidden">
            <div className="bg-teal-400 text-ops-950 px-6 py-5 flex items-center gap-3">
              <CheckCircle2 className="w-7 h-7 shrink-0" />
              <h2 className="text-lg font-bold">{t('admin.successTitle')}</h2>
            </div>
            <div className="p-8 text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-amber-400/15 flex items-center justify-center mb-4">
                <Clock className="w-8 h-8 text-amber-400" />
              </div>
              <p className="text-slate-300 font-medium">{t('admin.successLead')}</p>
              <p className="text-slate-400 text-sm mt-2 max-w-md mx-auto">{t('admin.successBody')}</p>
              <div className="mt-6 bg-amber-400/10 border border-amber-400/30 text-amber-300 rounded-lg p-3 text-sm max-w-md mx-auto">
                {t('admin.statusLabel')} <span className="font-mono font-bold uppercase tracking-wider">{t('admin.statusPending')}</span> {t('admin.statusNote')}
              </div>
              <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                <Link to="/login" className="px-6 py-3 bg-amber-400 text-ops-950 rounded-xl font-semibold hover:bg-amber-300 shadow-lg shadow-amber-500/25 transition flex items-center justify-center gap-2">
                  {t('admin.goSignIn')}
                </Link>
                <Link to="/complaint" className="px-6 py-3 bg-ops-800 text-slate-300 rounded-lg font-medium hover:bg-ops-700 transition border border-ops-600">
                  {t('admin.publicPortal')}
                </Link>
              </div>
            </div>
          </div>
        ) : (
          /* ── Request form ── */
          <div className="bg-ops-900 rounded-2xl shadow-2xl shadow-ops-950/60 ring-1 ring-ops-700 overflow-hidden">
            <div className="bg-gradient-to-r from-ops-900 to-ops-800 border-b border-ops-700 text-slate-100 px-6 py-5 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-amber-400 text-ops-950 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div>
                <p className="ops-micro text-[10px] text-slate-500">{t('admin.headerMicro')}</p>
                <h2 className="text-xl font-bold leading-tight">{t('admin.headerTitle')}</h2>
              </div>
            </div>
            <div className="bg-amber-400/5 border-b border-ops-700 px-6 py-3.5 text-sm text-amber-300">
              {t('admin.banner')}
            </div>

            <form onSubmit={submit} className="bg-ops-900 p-6 sm:p-8 space-y-5" noValidate>
              {error && (
                <div dir="auto" className="bg-red-500/10 border border-red-500/40 text-red-300 rounded-lg p-3 text-sm">{error}</div>
              )}
              <div>
                <Label required>{t('common.fullName')}</Label>
                <GovInput icon={User} value={form.name} onChange={(e: any) => set('name', e.target.value)} placeholder={t('common.asPerCnic')} />
              </div>
              <div>
                <Label required>{t('admin.officialEmail')}</Label>
                <GovInput icon={Mail} mono ltrField type="email" value={form.email} onChange={(e: any) => set('email', e.target.value)} placeholder="name@department.gov.pk" />
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <Label required>{t('admin.password')}</Label>
                  <GovInput icon={Lock} type="password" value={form.password} onChange={(e: any) => set('password', e.target.value)} placeholder={t('admin.passwordPlaceholder')} />
                </div>
                <div>
                  <Label required>{t('admin.confirmPassword')}</Label>
                  <GovInput icon={Lock} type="password" value={form.confirm} onChange={(e: any) => set('confirm', e.target.value)} placeholder={t('admin.confirmPlaceholder')} />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <Label>{t('common.cnicNumber')}</Label>
                  <GovInput icon={IdCard} mono ltrField value={form.cnic} maxLength={13}
                    onChange={(e: any) => set('cnic', e.target.value.replace(/\D/g, ''))} placeholder={t('common.digits13')} />
                </div>
                <div>
                  <Label>{t('common.phoneNumber')}</Label>
                  <div className="flex">
                    <span className="shrink-0 px-3 flex items-center bg-ops-800 border border-e-0 border-ops-600 rounded-s-md text-sm font-mono text-slate-500 ltr-field">+92</span>
                    <input value={form.phone} maxLength={10}
                      onChange={(e: any) => set('phone', e.target.value.replace(/\D/g, ''))}
                      placeholder="3XXXXXXXXX" className={`${inputCls} rounded-e-none font-mono tracking-wider ltr-field`} />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Link to="/login" className="px-5 py-3 bg-ops-800 text-slate-300 rounded-lg font-medium hover:bg-ops-700 transition flex items-center gap-2 border border-ops-600">
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180 shrink-0" /> {t('common.back')}
                </Link>
                <button type="submit" disabled={loading}
                  className="flex-1 py-3.5 bg-amber-400 text-ops-950 rounded-xl text-base font-bold hover:bg-amber-300 disabled:opacity-50 shadow-lg shadow-amber-500/25 transition">
                  {loading ? t('admin.submitting') : t('admin.submit')}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
