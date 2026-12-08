import { useEffect, useState } from 'react';
import { cameraApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingState, { EmptyState, ErrorState } from '../components/States';
import { Camera as CameraIcon, Play, Square, Video } from 'lucide-react';
import type { Camera } from '../types';
import { useAuth } from '../contexts/AuthContext';

export default function CameraMonitoring() {
  const { isAdmin } = useAuth();
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError('');
    try { const res = await cameraApi.list(); setCameras(res.data); }
    catch (e: any) { setError(e?.response?.data?.detail || 'Failed to load cameras.'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const handleStart = async (id: string) => {
    setActionLoading(id);
    try { await cameraApi.start(id); await load(); }
    catch (e: any) { alert(e?.response?.data?.detail || 'Failed to start camera.'); }
    setActionLoading(null);
  };

  const handleStop = async (id: string) => {
    setActionLoading(id);
    try { await cameraApi.stop(id); await load(); }
    catch (e: any) { alert(e?.response?.data?.detail || 'Failed to stop camera.'); }
    setActionLoading(null);
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Camera Monitoring</h1>
      </div>

      {cameras.length === 0 ? (
        <EmptyState message="No cameras configured. Add cameras via the API." />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {cameras.map(cam => (
            <div key={cam.id} className="bg-ops-800 rounded-xl border border-ops-600 p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${cam.is_processing ? 'bg-teal-400/10' : 'bg-ops-700'}`}>
                  <CameraIcon className={`w-5 h-5 ${cam.is_processing ? 'text-teal-300' : 'text-slate-400'}`} />
                </div>
                <div>
                  <h3 className="font-mono text-sm tracking-wide text-slate-100">{cam.camera_name}</h3>
                  <p className="text-xs text-slate-400">{cam.location || 'No location'}</p>
                </div>
                <div className="ml-auto"><StatusBadge status={cam.status} /></div>
              </div>

              <div className="bg-ops-950 ops-grid ring-1 ring-ops-700 rounded-lg h-36 flex items-center justify-center mb-3">
                {cam.is_processing ? (
                  <div className="text-center">
                    <Video className="w-8 h-8 text-teal-300 mx-auto animate-pulse" />
                    <p className="text-teal-300 text-[10px] font-mono uppercase tracking-wider mt-2 font-semibold">SCANNING</p>
                  </div>
                ) : (
                  <div className="text-center">
                    <CameraIcon className="w-8 h-8 text-slate-500 mx-auto" />
                    <p className="text-slate-500 text-[10px] font-mono uppercase tracking-wider mt-2">Offline</p>
                  </div>
                )}
              </div>

              {isAdmin && <div className="flex gap-2">
                {!cam.is_processing ? (
                  <button
                    onClick={() => handleStart(cam.id)}
                    disabled={actionLoading === cam.id || !cam.video_source}
                    className="flex-1 flex items-center justify-center gap-1 py-2 bg-amber-400 text-ops-950 rounded-lg text-sm hover:bg-amber-300 disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" /> Start Demo
                  </button>
                ) : (
                  <button
                    onClick={() => handleStop(cam.id)}
                    disabled={actionLoading === cam.id}
                    className="flex-1 flex items-center justify-center gap-1 py-2 bg-red-500 text-white rounded-lg text-sm hover:bg-red-400 disabled:opacity-50"
                  >
                    <Square className="w-3.5 h-3.5" /> Stop
                  </button>
                )}
              </div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
