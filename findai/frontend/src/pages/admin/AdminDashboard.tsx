import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  LineChart, Line, Legend, ResponsiveContainer,
} from 'recharts';
import {
  Users, UserCheck, ShieldCheck, AlertTriangle, Camera, Bell, CheckCircle,
  TrendingUp, BarChart3, PieChart as PieIcon, XCircle,
} from 'lucide-react';
import StatCard from '../../components/StatCard';
import LoadingState from '../../components/States';

// Direction 1 chart series — amber alert accent first, then teal / sky support hues
const COLORS = ['#fbbf24', '#2dd4bf', '#38bdf8', '#f97316', '#a3e635', '#f43f5e', '#22d3ee', '#e2e8f0'];
const GRID_STROKE = '#16303e';
const AXIS_LINE = { stroke: '#1e3d4d' };
const AXIS_TICK = { fontSize: 11, fill: '#8fb0bf', fontFamily: 'monospace' };
const TOOLTIP_STYLE = {
  contentStyle: { background: '#0c1a24', border: '1px solid #1e3d4d', borderRadius: 8, fontSize: 12, color: '#e8eef1' } as CSSProperties,
  labelStyle: { color: '#fbbf24', fontFamily: 'monospace', fontSize: 11, letterSpacing: '0.05em' } as CSSProperties,
  itemStyle: { color: '#c3d6df' } as CSSProperties,
};

interface Stats {
  total_missing: number;
  total_found: number;
  potential_matches: number;
  verified_matches: number;
  rejected_matches: number;
  active_cameras: number;
  active_alerts: number;
  resolved_cases: number;
  total_users: number;
}

export default function AdminDashboard() {
  const { isAdmin } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [statusDist, setStatusDist] = useState<any[]>([]);
  const [genderDist, setGenderDist] = useState<any[]>([]);
  const [cityDist, setCityDist] = useState<any[]>([]);
  const [ageDist, setAgeDist] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin) return;
    const load = async () => {
      try {
        const [s, sd, gd, cd, ad, tl] = await Promise.all([
          axios.get('/api/admin/stats'),
          axios.get('/api/admin/analytics/status-distribution'),
          axios.get('/api/admin/analytics/gender-distribution'),
          axios.get('/api/admin/analytics/city-distribution'),
          axios.get('/api/admin/analytics/age-distribution'),
          axios.get('/api/admin/analytics/timeline?days=14'),
        ]);
        setStats(s.data);
        setStatusDist(sd.data);
        setGenderDist(gd.data);
        setCityDist(cd.data);
        setAgeDist(ad.data);
        setTimeline(tl.data);
      } catch (e) {
        console.error(e);
      }
      setLoading(false);
    };
    load();
  }, [isAdmin]);

  if (loading) return <LoadingState />;
  if (!stats) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Admin Dashboard</h1>
          <p className="text-sm text-slate-400">System overview and analytics</p>
        </div>
        <span className="px-2.5 py-1 bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/40 rounded text-[10px] font-mono font-semibold uppercase tracking-wider">ADMIN</span>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard label="Missing Cases" value={stats.total_missing} icon={<Users className="w-6 h-6" />} color="text-amber-400" />
        <StatCard label="Found Reports" value={stats.total_found} icon={<UserCheck className="w-6 h-6" />} color="text-sky-300" />
        <StatCard label="Verified" value={stats.verified_matches} icon={<CheckCircle className="w-6 h-6" />} color="text-teal-300" />
        <StatCard label="Active Alerts" value={stats.active_alerts} icon={<Bell className="w-6 h-6" />} color="text-red-400" />
        <StatCard label="Total Users" value={stats.total_users} icon={<Users className="w-6 h-6" />} color="text-slate-300" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Potential Matches" value={stats.potential_matches} icon={<AlertTriangle className="w-5 h-5" />} color="text-amber-300" />
        <StatCard label="Rejected" value={stats.rejected_matches} icon={<XCircle className="w-5 h-5" />} color="text-red-500" />
        <StatCard label="Cameras" value={stats.active_cameras} icon={<Camera className="w-5 h-5" />} color="text-sky-300" />
        <StatCard label="Resolved" value={stats.resolved_cases} icon={<ShieldCheck className="w-5 h-5" />} color="text-teal-200" />
      </div>

      {/* Charts Row 1 */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Status Distribution Pie */}
        <div className="bg-ops-800 rounded-xl border border-ops-600 p-5">
          <h3 className="font-semibold text-slate-100 mb-4 flex items-center gap-2"><PieIcon className="w-4 h-4 text-teal-300" /> Case Status Distribution</h3>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={statusDist}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                paddingAngle={3}
                dataKey="value"
                stroke="#08111a"
                labelLine={{ stroke: '#2a4d5e' }}
                label={(p: any) => (
                  <text x={p.x} y={p.y} fill="#c3d6df" fontSize={11} fontFamily="monospace" textAnchor={p.textAnchor} dominantBaseline="central">
                    {`${p.name} (${p.value})`}
                  </text>
                )}
              >
                {statusDist.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip {...TOOLTIP_STYLE} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Gender Distribution */}
        <div className="bg-ops-800 rounded-xl border border-ops-600 p-5">
          <h3 className="font-semibold text-slate-100 mb-4 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-teal-300" /> Gender Distribution</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={genderDist}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
              <XAxis dataKey="name" tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={AXIS_LINE} />
              <YAxis tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={AXIS_LINE} />
              <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: 'rgba(94, 234, 212, 0.06)' }} />
              <Bar dataKey="value" fill="#2dd4bf" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Reports Timeline */}
        <div className="bg-ops-800 rounded-xl border border-ops-600 p-5">
          <h3 className="font-semibold text-slate-100 mb-4 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-teal-300" /> Reports Timeline (14 days)</h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={timeline}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
              <XAxis dataKey="date" tick={{ ...AXIS_TICK, fontSize: 10 }} axisLine={AXIS_LINE} tickLine={AXIS_LINE} />
              <YAxis tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={AXIS_LINE} />
              <Tooltip {...TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 11, color: '#8fb0bf', fontFamily: 'monospace' }} />
              <Line type="monotone" dataKey="missing" stroke="#fbbf24" strokeWidth={2} dot={{ r: 3, fill: '#fbbf24', strokeWidth: 0 }} name="Missing" />
              <Line type="monotone" dataKey="found" stroke="#2dd4bf" strokeWidth={2} dot={{ r: 3, fill: '#2dd4bf', strokeWidth: 0 }} name="Found" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Age Distribution */}
        <div className="bg-ops-800 rounded-xl border border-ops-600 p-5">
          <h3 className="font-semibold text-slate-100 mb-4 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-teal-300" /> Age Group Distribution</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={ageDist}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
              <XAxis dataKey="name" tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={AXIS_LINE} />
              <YAxis tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={AXIS_LINE} />
              <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: 'rgba(251, 191, 36, 0.06)' }} />
              <Bar dataKey="value" fill="#fbbf24" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* City Distribution */}
      <div className="bg-ops-800 rounded-xl border border-ops-600 p-5">
        <h3 className="font-semibold text-slate-100 mb-4 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-teal-300" /> Top Cities</h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={cityDist} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
            <XAxis type="number" tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={AXIS_LINE} />
            <YAxis type="category" dataKey="name" tick={{ ...AXIS_TICK, fontFamily: 'Inter, sans-serif' }} axisLine={AXIS_LINE} tickLine={AXIS_LINE} width={120} />
            <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: 'rgba(56, 189, 248, 0.06)' }} />
            <Bar dataKey="value" fill="#38bdf8" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Responsible AI */}
      <div className="bg-ops-700/60 border border-ops-600 rounded-xl p-4 text-center">
        <p className="text-sm text-teal-300">
          <strong>Responsible AI Notice:</strong> AI results are candidate matches, not proof of identity.
          Authorized personnel must verify every match.
        </p>
      </div>
    </div>
  );
}
