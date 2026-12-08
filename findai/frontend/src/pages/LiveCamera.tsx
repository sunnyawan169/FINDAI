import { useEffect, useRef, useState, useCallback } from 'react';
import axios from 'axios';
import { Camera, Square, AlertTriangle, CheckCircle, XCircle, Clock, History } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

interface Match {
  missing_person_id: string;
  case_id: string;
  name: string;
  photo_url: string | null;
  face_similarity: number;
  overall_match_score: number;
}

export default function LiveCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [streaming, setStreaming] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [faceDetected, setFaceDetected] = useState(false);
  const [error, setError] = useState('');
  const [detectionCount, setDetectionCount] = useState(0);
  const [history, setHistory] = useState<any[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCamera = async () => {
    try {
      setError('');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setStreaming(true);
      }
    } catch (err) {
      setError('Camera access denied. Please allow camera access in your browser settings.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setStreaming(false);
    setDetecting(false);
    setMatches([]);
    setFaceDetected(false);
  };

  const captureAndDetect = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);
    const frameData = canvas.toDataURL('image/jpeg', 0.7);

    try {
      const res = await axios.post('/api/live-camera/detect', { frame: frameData });
      const data = res.data;
      setFaceDetected(data.face_detected);
      setMatches(data.matches || []);
      if (data.face_detected) {
        setDetectionCount(c => c + 1);
        loadHistory(); // refresh history on new detection
      }
    } catch (e: any) {
      console.error('Detection error:', e);
    }
  }, []);

  const startDetection = () => {
    setDetecting(true);
    intervalRef.current = setInterval(captureAndDetect, 2000);
  };

  const stopDetection = () => {
    setDetecting(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const loadHistory = useCallback(async () => {
    try {
      const res = await axios.get('/api/live-camera/history?limit=10');
      setHistory(res.data || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadHistory();
    return () => {
      stopCamera();
    };
  }, [loadHistory]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-3">
            <Camera className="w-7 h-7 text-teal-300" /> Live Camera Detection
          </h1>
          <p className="text-sm text-slate-400">Real-time face detection and matching against missing persons database</p>
        </div>
        {detecting && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 border border-red-500/40 rounded-full">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-red-300">SCANNING</span>
          </div>
        )}
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/40 text-red-400 rounded-lg p-3 text-sm">{error}</div>}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Video Feed */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-ops-900 ring-1 ring-ops-700 rounded-xl overflow-hidden relative aspect-video">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />

            {!streaming && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500">
                <Camera className="w-16 h-16 mb-3" />
                <p className="text-xs font-mono uppercase tracking-wider">Camera offline</p>
              </div>
            )}

            {streaming && faceDetected && (
              <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1.5 bg-teal-400/90 rounded">
                <CheckCircle className="w-4 h-4 text-ops-950" />
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-ops-950">FACE DETECTED</span>
              </div>
            )}

            {streaming && !faceDetected && detecting && (
              <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1.5 bg-ops-950/75 ring-1 ring-ops-600 rounded">
                <XCircle className="w-4 h-4 text-slate-400" />
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300">NO FACE</span>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex gap-3">
            {!streaming ? (
              <button onClick={startCamera} className="flex-1 flex items-center justify-center gap-2 py-3 bg-amber-400 text-ops-950 rounded-lg font-medium hover:bg-amber-300">
                <Camera className="w-5 h-5" /> Start Camera
              </button>
            ) : (
              <>
                {!detecting ? (
                  <button onClick={startDetection} className="flex-1 flex items-center justify-center gap-2 py-3 bg-red-500 text-white rounded-lg font-medium hover:bg-red-400">
                    <AlertTriangle className="w-5 h-5" /> Start Detection
                  </button>
                ) : (
                  <button onClick={stopDetection} className="flex-1 flex items-center justify-center gap-2 py-3 bg-ops-700 text-slate-200 rounded-lg font-medium hover:bg-ops-600">
                    <Square className="w-5 h-5" /> Stop Detection
                  </button>
                )}
                <button onClick={stopCamera} className="px-6 py-3 bg-ops-600 text-slate-300 rounded-lg font-medium hover:bg-ops-500">
                  Turn Off
                </button>
              </>
            )}
          </div>

          {/* Detection History */}
          {history.length > 0 && (
            <div className="bg-ops-800 rounded-xl border border-ops-600 p-5">
              <h3 className="font-semibold text-slate-100 mb-4 flex items-center gap-2">
                <History className="w-4 h-4 text-teal-300" /> Recent Detection History
              </h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {history.slice(0, 8).map((h) => (
                  <div key={h.id} className="flex items-center justify-between p-2 rounded-lg bg-ops-900 text-xs">
                    <div className="flex items-center gap-2">
                      {h.face_detected ? (
                        <CheckCircle className="w-3.5 h-3.5 text-teal-300" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span className="text-slate-300">
                        {h.face_detected ? (h.matched_person ? `Match: ${h.matched_person.name}` : 'Face (no match)') : 'No face'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500">
                      {h.overall_match_score && (
                        <span className="font-semibold text-teal-300">{(h.overall_match_score * 100).toFixed(1)}%</span>
                      )}
                      <Clock className="w-3 h-3" />
                      <span>{h.detected_at ? new Date(h.detected_at).toLocaleTimeString() : ''}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-ops-700/60 border border-ops-600 rounded-xl p-4 text-sm text-teal-300">
            <strong>How it works:</strong> The camera captures frames every 2 seconds, sends them to the backend for face detection and matching against the missing persons database. Matches above the threshold are displayed on the right.
          </div>
        </div>

        {/* Matches Panel */}
        <div className="space-y-4">
          <div className="bg-ops-800 rounded-xl border border-ops-600 p-5">
            <h3 className="font-semibold text-slate-100 mb-1">Live Matches</h3>
            <p className="text-xs text-slate-400 mb-4">Detections: {detectionCount}</p>

            {matches.length === 0 ? (
              <div className="text-center py-8 text-slate-500">
                <AlertTriangle className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm">{detecting ? 'No matches yet...' : 'Start detection to see matches'}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {matches.map((m, i) => (
                  <div key={m.missing_person_id} className="border border-ops-600 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i === 0 ? 'bg-teal-400/10 text-teal-300' : 'bg-ops-700 text-slate-400'}`}>
                        #{i + 1}
                      </span>
                      <h4 className="font-semibold text-slate-100 text-sm">{m.name}</h4>
                    </div>
                    <div className="flex gap-3 mb-2">
                      <div className="w-12 h-12 rounded bg-ops-700 overflow-hidden">
                        {m.photo_url ? <img src={m.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-500">?</div>}
                      </div>
                      <div className="text-xs space-y-1">
                        <p><span className="text-slate-400">Case:</span> <span className="font-mono tracking-wider text-amber-300">{m.case_id}</span></p>
                        <p><span className="text-slate-400">Face:</span> <span className="font-semibold text-teal-300">{(m.face_similarity * 100).toFixed(1)}%</span></p>
                        <p><span className="text-slate-400">Overall:</span> <span className="font-bold text-teal-300">{(m.overall_match_score * 100).toFixed(1)}%</span></p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
