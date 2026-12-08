import { useEffect, useRef, useState } from 'react';
import { publicApi } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';
import { IdCard, History } from 'lucide-react';

export interface CitizenSuggestion {
  cnic: string;
  name: string;
  father_name: string;
  phone: string;
  email: string;
}

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSelect?: (p: CitizenSuggestion) => void;
  placeholder?: string;
  inputClassName?: string;
  /** Render the NAVTTC-style grey icon square on the right (input loses right radius). */
  iconSquare?: boolean;
  /** CNIC digits required before lookup — the server only matches a full 13-digit CNIC (privacy guard). */
  minLength?: number;
}

const maskCnic = (c: string) =>
  c.length === 13 ? `${c.slice(0, 5)}-${'•'.repeat(7)}-${c.slice(12)}` : c;
const maskPhone = (p: string) =>
  p.length === 10 ? `+92 ${p.slice(0, 3)} ${'•'.repeat(7)}` : p;

/**
 * CNIC type-ahead with autofill, like Google / inDrive.
 *
 * A returning complainant starts typing their CNIC; once enough digits are entered
 * we look up profiles saved from their earlier complaints and offer them as
 * suggestions. Picking one fills CNIC + name + father name + phone + email.
 */
export default function CnicAutocomplete({
  value, onChange, onSelect, placeholder, inputClassName, iconSquare, minLength = 13,
}: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CitizenSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const skipRef = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const cache = useRef(new Map<string, CitizenSuggestion[]>());

  // Close when clicking outside
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  // Debounced lookup
  useEffect(() => {
    if (skipRef.current) { skipRef.current = false; return; }
    const q = value.replace(/\D/g, '');
    if (q.length < minLength) { setItems([]); setOpen(false); setLoading(false); return; }
    const hit = cache.current.get(q);
    if (hit) { setItems(hit); setOpen(hit.length > 0); setActive(-1); return; }
    setLoading(true);
    // Named `timer`, not `t` — `t` is the translate function from useLanguage().
    const timer = setTimeout(async () => {
      try {
        const res = await publicApi.suggestCitizen(q);
        const list: CitizenSuggestion[] = res.data?.suggestions || [];
        cache.current.set(q, list);
        setItems(list);
        setOpen(list.length > 0);
        setActive(-1);
      } catch {
        setItems([]);
        setOpen(false);
      }
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [value, minLength]);

  const choose = (p: CitizenSuggestion) => {
    skipRef.current = true;
    if (onSelect) onSelect(p);
    else onChange(p.cnic);
    setOpen(false);
    setItems([]);
    setLoading(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="flex">
        <input
          value={value}
          inputMode="numeric"
          maxLength={13}
          autoComplete="off"
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
          onFocus={() => { if (items.length > 0) setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, items.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
            else if (e.key === 'Enter') {
              if (open && active >= 0 && items[active]) { e.preventDefault(); choose(items[active]); }
            }
            else if (e.key === 'Escape') setOpen(false);
          }}
          className={`${inputClassName} font-mono tracking-wider ${iconSquare ? 'rounded-e-none' : ''}`}
        />
        {iconSquare && (
          <span className="shrink-0 w-12 flex items-center justify-center bg-ops-800 border border-s-0 border-ops-600 rounded-e-lg text-slate-400">
            {loading
              ? <span className="w-4 h-4 border-2 border-ops-600 border-t-amber-400 rounded-full animate-spin" />
              : <IdCard className="w-5 h-5" />}
          </span>
        )}
      </div>

      {open && items.length > 0 && (
        <ul className="absolute z-30 mt-1 w-full bg-ops-800 border border-ops-600 rounded-xl shadow-2xl shadow-ops-950/60 overflow-hidden divide-y divide-ops-700">
          {items.map((p, i) => (
            <li key={p.cnic}>
              <button
                type="button"
                onClick={() => choose(p)}
                onMouseEnter={() => setActive(i)}
                className={`w-full text-start px-4 py-2.5 flex items-center gap-3 transition ${
                  i === active ? 'bg-ops-700' : 'hover:bg-ops-700/60'
                }`}
              >
                <History className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-base font-medium text-slate-100 truncate">
                    {p.father_name ? t('complaint.sonOf', { name: p.name, father: p.father_name }) : p.name}
                  </span>
                  <span className="block text-sm text-slate-500 font-mono tracking-wider">
                    {maskCnic(p.cnic)}{p.phone ? ` · ${maskPhone(p.phone)}` : ''}
                  </span>
                </span>
              </button>
            </li>
          ))}
          <li className="px-4 py-1.5 ops-micro text-[10px] text-slate-500 bg-ops-900">
            {t('cnic.suggestionsFooter')}
          </li>
        </ul>
      )}
    </div>
  );
}
