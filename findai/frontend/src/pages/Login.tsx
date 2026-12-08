import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  MapPin, Eye, EyeOff, Mail, Lock, ShieldCheck, ScanFace, Radar,
  FileText, Search,
} from 'lucide-react';

const inp =
  'w-full pl-10 pr-4 py-3 bg-ops-800 border border-ops-600 rounded-xl text-base text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400 transition';

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) {
    const dest = user.role === 'USER' ? '/' : '/admin';
    return <Navigate to={dest} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      // The <Navigate> above handles the redirect on re-render
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Login failed. Please check your credentials.');
      setLoading(false);
    }
  };

  return (
    <div className="ops-shell min-h-screen flex bg-ops-950 text-slate-200">
      {/* Left panel — dark command-center branding with radar grid */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-ops-900 ops-grid p-12 flex-col justify-between">
        <div className="relative flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-amber-400 text-ops-950 flex items-center justify-center shadow-lg shadow-amber-500/25">
            <MapPin className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold leading-none text-slate-100">FindAI</h1>
            <p className="text-[11px] font-mono tracking-widest text-slate-400 mt-1">MISSING PERSONS UNIT</p>
          </div>
        </div>

        <div className="relative">
          <p className="font-mono text-sm tracking-widest text-amber-400 mb-4">CASE STATUS · LIVE</p>
          <h2 className="text-4xl xl:text-5xl font-extrabold leading-tight text-slate-100">
            Every face matters.<br />Every second counts.
          </h2>
          <p className="mt-5 text-slate-400 text-lg max-w-md leading-relaxed">
            AI-assisted detection connects field officers, control rooms, and
            communities the moment a match appears. Matches are leads for a
            human to confirm, not verdicts.
          </p>
          <div className="mt-9 space-y-3 max-w-lg">
            {[
              { icon: ScanFace, text: 'Face recognition via InsightFace embeddings' },
              { icon: Radar, text: 'Real-time camera matching & alerts' },
              { icon: ShieldCheck, text: 'Human verification on every match' },
            ].map(f => (
              <div key={f.text} className="flex items-center gap-3 text-base font-semibold text-slate-100 bg-ops-800/80 border border-ops-700 rounded-xl px-5 py-4">
                <f.icon className="w-5 h-5 shrink-0 text-teal-300" />
                {f.text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative font-mono text-xs text-slate-500 tracking-wide">
          AI RESULTS ARE CANDIDATE MATCHES, NOT PROOF OF IDENTITY.
        </p>
      </div>

      {/* Right panel — sign-in card on the dark ops canvas */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-[#faf7f2] overflow-y-auto">
        <div className="w-full max-w-lg">
          <div className="lg:hidden flex items-center gap-2.5 mb-8 justify-center">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-ops-950 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 leading-none">FindAI</h1>
              <p className="text-[10px] font-mono tracking-widest text-slate-500">MISSING PERSONS UNIT</p>
            </div>
          </div>

          <div className="bg-ops-900/90 backdrop-blur-sm rounded-2xl shadow-2xl shadow-ops-950/60 border border-ops-700 p-9 sm:p-12">
            <h2 className="text-2xl font-bold text-slate-100 mb-1">Welcome back</h2>
            <p className="text-slate-400 text-base mb-7">Sign in to your operations account</p>

            {error && (
              <div className="bg-red-500/10 border border-red-500/40 text-red-300 rounded-xl p-3.5 text-sm mb-5 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" /> {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-200 mb-1.5">Email</label>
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
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-200 mb-1.5">Password</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none"><Lock className="w-4 h-4" /></span>
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className={`${inp} pr-10`}
                    placeholder="••••••••"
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
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-amber-400 text-ops-950 rounded-xl font-bold hover:bg-amber-300 disabled:opacity-50 shadow-lg shadow-amber-500/25 transition"
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <p className="text-center text-sm text-slate-400 mt-5">
              Forgot password?{' '}
              <Link to="/forgot-password" className="text-amber-400 font-semibold hover:underline">
                Request a reset via email
              </Link>
            </p>
            <p className="text-center text-xs text-slate-500 mt-2">
              Accounts are created and managed by an administrator.
            </p>

            {/* Citizen services — no account needed */}
            <div className="mt-5 pt-5 border-t border-ops-700">
              <p className="text-center text-[11px] font-mono font-semibold text-slate-400 uppercase tracking-wider mb-3">Citizen Services · No Account Needed</p>
              <div className="grid grid-cols-2 gap-2.5">
                <Link to="/complaint" className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-transparent text-teal-300 border border-teal-500/60 rounded-xl text-xs font-semibold hover:bg-teal-500/10 transition">
                  <FileText className="w-3.5 h-3.5" /> File a complaint
                </Link>
                <Link to="/track" className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-transparent text-teal-300 border border-teal-500/60 rounded-xl text-xs font-semibold hover:bg-teal-500/10 transition">
                  <Search className="w-3.5 h-3.5" /> Track complaint
                </Link>
              </div>
              <p className="text-center text-xs text-slate-400 mt-3">
                Government / field staff?{' '}
                <Link to="/request-admin" className="text-amber-400 font-semibold hover:underline">Request an admin account</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
