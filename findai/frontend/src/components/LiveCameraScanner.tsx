import { useEffect, useRef, useState } from 'react';
import { publicApi } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';
import { Camera, CameraOff, ScanFace, Square, UserCheck } from 'lucide-react';

export interface LiveCandidate {
  missing_person_id: string;
  case_id: string;
  name: string;
  age: number | null;
  gender: string | null;
  photo_url: string | null;
  face_similarity: number;
  age_score: number;
  overall_match_score: number;
}

interface Props {
  /** Called when a live frame matches a missing person (photo auto-attached). */
  onMatch: (candidate: LiveCandidate, frameDataUrl: string) => void;
  /** Called when the citizen captures the current frame as their report photo. */
  onCapture: (frameDataUrl: string) => void;
}

type Status = 'idle' | 'starting' | 'scanning' | 'matched';

/**
 * Live webcam matcher for the citizen found-person form.
 *
 * Streams the webcam and sends a frame to /api/public/live-scan every few
 * seconds. On a match the scan stops and the hit is reported to the parent
 * (which attaches the captured frame as the report photo); with no match the
 * citizen can capture the frame manually or fall back to a normal upload.
 */
export default function LiveCameraScanner({ onMatch, onCapture }: Props) {
  const { t } = useLanguage();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);

  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [scans, setScans] = useState(0);
  const [faceSeen, setFaceSeen] = useState(false);
  const [best, setBest] = useState<LiveCandidate | null>(null);
  const [captured, setCaptured] = useState('');

  const stopStream = () => {
    if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null; }
    // `tr`, not `t` — `t` is the translate function from useLanguage().
    streamRef.current?.getTracks().forEach(tr => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  useEffect(() => () => stopStream(), []);

  const grabFrame = (): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth) return null;
    const w = Math.min(640, video.videoWidth);
    const h = Math.round((w * video.videoHeight) / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.85);
  };

  const scanOnce = async () => {
    if (busyRef.current || !streamRef.current) return;
    const dataUrl = grabFrame();
    if (!dataUrl) return;
    busyRef.current = true;
    try {
      const res = await publicApi.liveScan(dataUrl);
      setScans(s => s + 1);
      if (res.data?.face_detected) setFaceSeen(true);
      const candidates: LiveCandidate[] = res.data?.candidates || [];
      if (candidates.length > 0) {
        stopStream();
        setStatus('matched');
        setBest(candidates[0]);
        setCaptured(dataUrl);
        onMatch(candidates[0], dataUrl);
      }
    } catch {
      /* a single failed frame just waits for the next tick */
    }
    busyRef.current = false;
  };

  const start = async () => {
    setError('');
    setBest(null);
    setCaptured('');
    setScans(0);
    setFaceSeen(false);
    setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStatus('scanning');
      window.setTimeout(scanOnce, 900);
      timerRef.current = window.setInterval(scanOnce, 2600);
    } catch {
      setStatus('idle');
      setError(t('camera.errAccess'));
    }
  };

  const stop = () => {
    stopStream();
    setStatus(best ? 'matched' : 'idle');
  };

  const capture = () => {
    const dataUrl = grabFrame();
    if (!dataUrl) return;
    stopStream();
    setCaptured(dataUrl);
    setStatus('idle');
    onCapture(dataUrl);
  };

  const live = status === 'starting' || status === 'scanning';

  return (
    <div className="bg-ops-900 border border-ops-700 rounded-2xl p-5 shadow-lg shadow-ops-950/40">
      <div className="flex items-center gap-3 mb-2">
        <span className="w-11 h-11 rounded-xl bg-amber-400 text-ops-950 flex items-center justify-center shrink-0">
          <ScanFace className="w-6 h-6" />
        </span>
        <div>
          <p className="ops-micro text-[10px] text-slate-500">{t('camera.micro')}</p>
          <p className="text-lg font-bold text-slate-100 leading-tight">{t('camera.title')}</p>
          <p className="text-sm text-slate-400 mt-0.5">{t('camera.desc')}</p>
        </div>
      </div>

      {/* Viewfinder */}
      <div className="relative mt-3 rounded-xl overflow-hidden bg-ops-950 ops-grid ring-1 ring-ops-700 aspect-video">
        <video ref={videoRef} muted playsInline className={`w-full h-full object-cover -scale-x-100 ${live ? '' : 'hidden'}`} />
        {!live && (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500">
            {captured ? (
              <img src={captured} alt="captured frame" className="w-full h-full object-cover" />
            ) : (
              <>
                <CameraOff className="w-10 h-10" />
                <p className="ops-micro text-xs">{t('camera.offline')}</p>
              </>
            )}
          </div>
        )}
        {status === 'scanning' && (
          <div className="absolute top-3 start-3 flex items-center gap-2 bg-ops-950/85 ring-1 ring-ops-700 text-slate-100 ops-micro text-[11px] px-3 py-1.5 rounded">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
            {t('camera.scanning', { frame: scans })}
          </div>
        )}
        {status === 'scanning' && scans >= 2 && !faceSeen && (
          <div className="absolute bottom-3 start-3 end-3 bg-amber-400/95 text-ops-950 text-xs font-semibold px-3 py-1.5 rounded text-center">
            {t('camera.noFace')}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="mt-4 flex flex-col sm:flex-row gap-3">
        {!live ? (
          <button type="button" onClick={start}
            className="flex-1 px-5 py-3 bg-amber-400 text-ops-950 rounded-xl font-semibold text-base hover:bg-amber-300 shadow-md transition flex items-center justify-center gap-2">
            <Camera className="w-5 h-5 shrink-0" /> {status === 'matched' ? t('camera.scanAgain') : t('camera.start')}
          </button>
        ) : (
          <button type="button" onClick={stop}
            className="flex-1 px-5 py-3 bg-ops-700 text-slate-300 rounded-xl font-semibold text-base hover:bg-ops-600 transition flex items-center justify-center gap-2 border border-ops-600">
            <CameraOff className="w-5 h-5 shrink-0" /> {t('camera.stop')}
          </button>
        )}
        {live && (
          <button type="button" onClick={capture}
            className="flex-1 px-5 py-3 bg-ops-800 border-2 border-teal-400/60 text-teal-300 rounded-xl font-semibold text-base hover:bg-teal-400/10 transition flex items-center justify-center gap-2">
            <Square className="w-5 h-5 shrink-0" /> {t('camera.capture')}
          </button>
        )}
      </div>

      {error && <p dir="auto" className="mt-3 text-sm text-red-400 bg-red-500/10 border border-red-500/40 rounded-lg p-3">{error}</p>}

      {/* Match result */}
      {status === 'matched' && best && (
        <div className="mt-4 bg-teal-400/10 border border-teal-400/40 rounded-xl p-4 flex items-center gap-4">
          {best.photo_url ? (
            <img src={best.photo_url} alt={best.name} className="w-20 h-20 rounded-xl object-cover border border-ops-600 shrink-0" />
          ) : (
            <div className="w-20 h-20 rounded-xl bg-teal-400/15 flex items-center justify-center shrink-0">
              <UserCheck className="w-9 h-9 text-teal-300" />
            </div>
          )}
          <div>
            <p className="text-lg font-bold text-teal-200 flex items-center gap-2">
              <UserCheck className="w-5 h-5 shrink-0" /> {t('complaint.potentialMatch', { name: best.name })}
            </p>
            <p className="text-base text-teal-300">
              {t('complaint.caseLabel')}{' '}
              <span className="font-mono tracking-wider text-amber-300 ltr-field">{best.case_id}</span>
              {' · '}
              {t('complaint.scoreFaceOverall', {
                face: (best.face_similarity * 100).toFixed(1),
                overall: (best.overall_match_score * 100).toFixed(1),
              })}
            </p>
            <p className="text-sm text-teal-300 mt-1">{t('camera.attachedNote')}</p>
          </div>
        </div>
      )}
    </div>
  );
}
