import { useState } from 'react';
import { Link } from 'react-router-dom';
import { passwordResetApi } from '../services/api';
import { ArrowLeft, CheckCircle, Eye, EyeOff, Lock, Mail, MapPin } from 'lucide-react';

const inp =
  'w-full pl-10 pr-4 py-3 bg-ops-800 border border-ops-600 rounded-xl text-base text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400 transition';

type Step = 'email' | 'otp' | 'password' | 'done';

const STEPS: { key: Step; label: string }[] = [
  { key: 'email', label: 'Email' },
  { key: 'otp', label: 'Verify' },
  { key: 'password', label: 'Reset' },
];

export default function ForgotPassword() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [expiry, setExpiry] = useState(10);
  const [notice, setNotice] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const stepIndex = STEPS.findIndex(s => s.key === step);

  const sendCode = async (resend: boolean) => {
    setError('');
    setLoading(true);
    try {
      const res = await passwordResetApi.request(email);
      setExpiry(res.data.expires_in_minutes || 10);
      setDevOtp(res.data.dev_otp || '');
      setNotice(resend ? `A new code is on its way to ${email}.` : `We sent a 6-digit code to ${email}.`);
      setOtp('');
      setStep('otp');
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Could not request a reset code.');
    }
    setLoading(false);
  };

  const verifyOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await passwordResetApi.verifyOtp(email, otp);
      setResetToken(res.data.reset_token);
      setStep('password');
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Verification failed.');
    }
    setLoading(false);
  };

  const submitNewPassword = async () => {
    if (pw.length < 8) return setError('Password must be at least 8 characters.');
    if (pw !== pw2) return setError('Passwords do not match.');
    setError('');
    setLoading(true);
    try {
      await passwordResetApi.reset(resetToken, pw);
      setStep('done');
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Reset failed. Please start again.');
      if (e?.response?.status === 401) setStep('email');
    }
    setLoading(false);
  };

  return (
    <div className="ops-shell min-h-screen flex items-center justify-center bg-[#faf7f2] p-6">
      <div className="w-full max-w-lg">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-sm text-teal-700 hover:underline mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to sign in
        </Link>

        <div className="bg-ops-900/90 backdrop-blur-sm rounded-2xl shadow-2xl shadow-ops-950/60 border border-ops-700 p-9 sm:p-12">
          {/* Brand */}
          <div className="flex items-center gap-2.5 mb-6 justify-center">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-ops-950 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-100 leading-none">FindAI</h1>
              <p className="text-[10px] font-mono tracking-widest text-slate-500">MISSING PERSONS UNIT</p>
            </div>
          </div>

          {/* Step indicator */}
          {step !== 'done' && (
            <div className="flex items-center justify-center gap-2 mb-6">
              {STEPS.map((s, i) => (
                <div key={s.key} className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold uppercase tracking-wider border ${
                      i === stepIndex
                        ? 'bg-amber-400/15 text-amber-300 border-amber-400/50'
                        : i < stepIndex
                          ? 'bg-teal-400/10 text-teal-300 border-teal-400/40'
                          : 'bg-ops-800 text-slate-500 border-ops-600'
                    }`}
                  >
                    {i + 1} {s.label}
                  </span>
                  {i < STEPS.length - 1 && <span className="w-3 h-px bg-ops-600" />}
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="bg-red-500/10 border border-red-500/40 text-red-300 rounded-xl p-3.5 text-sm mb-5 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" /> {error}
            </div>
          )}

          {/* Step 1 — request the code */}
          {step === 'email' && (
            <form onSubmit={e => { e.preventDefault(); sendCode(false); }} className="space-y-4">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-slate-100">Forgot password</h2>
                <p className="text-slate-400 text-sm mt-1">
                  Enter your account email and we will send you a 6-digit reset code.
                </p>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"><Mail className="w-4 h-4" /></span>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className={inp}
                  placeholder="you@findai.gov"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-amber-400 text-ops-950 rounded-xl font-bold hover:bg-amber-300 disabled:opacity-50 shadow-lg shadow-amber-500/25 transition"
              >
                {loading ? 'Sending code...' : 'Send reset code'}
              </button>
            </form>
          )}

          {/* Step 2 — enter the emailed code */}
          {step === 'otp' && (
            <form onSubmit={e => { e.preventDefault(); verifyOtp(); }} className="space-y-4">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-slate-100">Check your email</h2>
                <p className="text-slate-400 text-sm mt-1">{notice} It expires in {expiry} minutes.</p>
              </div>
              {devOtp && (
                <div className="bg-amber-400/10 border border-amber-400/40 text-amber-300 rounded-xl p-3 text-xs text-center">
                  Dev mode (no Gmail configured): your code is{' '}
                  <span className="font-mono font-bold tracking-[0.3em]">{devOtp}</span>
                </div>
              )}
              <input
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full py-3 bg-ops-800 border border-ops-600 rounded-xl text-center font-mono text-2xl tracking-[0.5em] text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400 transition"
                placeholder="••••••"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
              />
              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full py-3 bg-amber-400 text-ops-950 rounded-xl font-bold hover:bg-amber-300 disabled:opacity-50 shadow-lg shadow-amber-500/25 transition"
              >
                {loading ? 'Verifying...' : 'Verify code'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button type="button" onClick={() => sendCode(true)} disabled={loading} className="text-teal-300 hover:underline disabled:opacity-50">
                  Send a new code
                </button>
                <button type="button" onClick={() => { setStep('email'); setError(''); }} className="text-slate-500 hover:text-slate-300">
                  Use a different email
                </button>
              </div>
            </form>
          )}

          {/* Step 3 — choose the new password */}
          {step === 'password' && (
            <form onSubmit={e => { e.preventDefault(); submitNewPassword(); }} className="space-y-4">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-slate-100">Choose a new password</h2>
                <p className="text-slate-400 text-sm mt-1">
                  Code verified for {email}. Pick a strong password (6+ characters).
                </p>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none"><Lock className="w-4 h-4" /></span>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={pw}
                  onChange={e => setPw(e.target.value)}
                  className={`${inp} pr-10`}
                  placeholder="New password"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none"><Lock className="w-4 h-4" /></span>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={pw2}
                  onChange={e => setPw2(e.target.value)}
                  className={`${inp} pr-10`}
                  placeholder="Confirm new password"
                  minLength={8}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-amber-400 text-ops-950 rounded-xl font-bold hover:bg-amber-300 disabled:opacity-50 shadow-lg shadow-amber-500/25 transition"
              >
                {loading ? 'Updating...' : 'Update password'}
              </button>
            </form>
          )}

          {/* Done */}
          {step === 'done' && (
            <div className="text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-teal-400/15 ring-1 ring-teal-400/50 flex items-center justify-center">
                <CheckCircle className="w-7 h-7 text-teal-300" />
              </div>
              <h2 className="text-2xl font-bold text-slate-100">Password updated</h2>
              <p className="text-slate-400 text-sm">Your password has been changed. Sign in with your new password.</p>
              <Link
                to="/login"
                className="block w-full py-3 bg-amber-400 text-ops-950 rounded-xl font-bold hover:bg-amber-300 shadow-lg shadow-amber-500/25 transition text-center"
              >
                Back to sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
