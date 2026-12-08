import { useEffect, useState } from 'react';
import { missingApi, aiApi } from '../services/api';
import { Brain, FileText, AlertTriangle, ListChecks, Info } from 'lucide-react';
import LoadingState from '../components/States';
import type { MissingPerson } from '../types';

const REQUEST_TYPES = [
  { key: 'summary', label: 'Case Summary', icon: FileText },
  { key: 'priority', label: 'Priority Assessment', icon: AlertTriangle },
  { key: 'checklist', label: 'Investigation Checklist', icon: ListChecks },
  { key: 'explain', label: 'Explain Risk Factors', icon: Info },
];

export default function AICaseAssistant() {
  const [cases, setCases] = useState<MissingPerson[]>([]);
  const [selectedCase, setSelectedCase] = useState('');
  const [requestType, setRequestType] = useState('summary');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    missingApi.list().then(r => setCases(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleGenerate = async () => {
    if (!selectedCase) return;
    setGenerating(true); setError(''); setResult(null);
    try {
      const res = await aiApi.caseSummary(selectedCase, requestType);
      setResult(res.data);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'AI generation failed.');
    }
    setGenerating(false);
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Brain className="w-7 h-7 text-teal-300" />
        <h1 className="text-2xl font-bold text-slate-100">AI Case Assistant</h1>
      </div>
      <p className="text-sm text-slate-400">Powered by Alibaba Qwen. AI assists analysis — it does not confirm identity or make decisions.</p>

      <div className="bg-ops-800 rounded-xl border border-ops-600 p-5 space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Select Case</label>
            <select className="w-full px-3 py-2 border border-ops-500 rounded-lg text-sm" value={selectedCase} onChange={e => setSelectedCase(e.target.value)}>
              <option value="">Choose a case...</option>
              {cases.map(c => <option key={c.id} value={c.case_id}>{c.case_id} — {c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Analysis Type</label>
            <div className="flex gap-2 flex-wrap">
              {REQUEST_TYPES.map(t => (
                <button key={t.key} onClick={() => setRequestType(t.key)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition ${requestType === t.key ? 'bg-amber-400 text-ops-950' : 'bg-ops-700 text-slate-400 hover:bg-ops-600'}`}>
                  <t.icon className="w-4 h-4" /> {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <button onClick={handleGenerate} disabled={!selectedCase || generating}
          className="px-6 py-2.5 bg-amber-400 text-ops-950 rounded-lg text-sm font-medium hover:bg-amber-300 disabled:opacity-50 flex items-center gap-2">
          <Brain className="w-4 h-4" /> {generating ? 'Generating...' : 'Generate Analysis'}
        </button>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/40 text-red-400 rounded-lg p-3 text-sm">{error}</div>}

      {result && (
        <div className="bg-ops-800 rounded-xl border border-ops-600 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-100">
              {REQUEST_TYPES.find(t => t.key === result.request_type)?.label || 'Analysis'}
            </h2>
            {result.fallback && <span className="text-xs bg-amber-100 text-amber-300 px-2 py-0.5 rounded-full">Template (Qwen unavailable)</span>}
            {result.model_used && <span className="text-xs bg-ops-700 text-teal-300 px-2 py-0.5 rounded-full">{result.model_used}</span>}
          </div>
          <div className="prose prose-sm max-w-none whitespace-pre-wrap text-slate-300">{result.content}</div>
        </div>
      )}
    </div>
  );
}
