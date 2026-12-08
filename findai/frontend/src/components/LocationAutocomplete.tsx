import { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2, Search } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

/**
 * Location text input with type-ahead suggestions (like Google Maps / inDrive),
 * powered by OpenStreetMap Nominatim — free, no API key, CORS-enabled, and the
 * same OSM ecosystem the Leaflet map already uses.
 *
 * Selecting a suggestion fills the text field and (via onSelect) hands back the
 * coordinates so the parent can also drop the map pin / fill lat-lng.
 */

export interface PlaceSuggestion {
  id: string;
  label: string;        // concise text written into the field
  displayName: string;  // full Nominatim address
  primary: string;      // first line (bold in the list)
  secondary: string;    // following lines (muted in the list)
  category: string;     // addresstype / type
  lat: number;
  lng: number;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSelect?: (place: PlaceSuggestion) => void;
  placeholder?: string;
  inputClassName?: string;
  /** Render the NAVTTC-style grey icon box on the right (matches GovInput). */
  iconSquare?: boolean;
  /** Dark command-center dropdown styling. Defaults to true (Direction 1 theme). */
  dark?: boolean;
  /** Translate the built-in list copy from the EN ⇄ UR dictionaries. */
  translate?: boolean;
  /** Restrict results to these ISO country codes (e.g. "pk"). Default: worldwide, biased to Pakistan. */
  countryCodes?: string;
  minLength?: number;
  limit?: number;
}

// Soft bias toward Pakistan without excluding other countries (Nominatim viewbox: x1,y1,x2,y2 = lon,lat).
const PK_VIEWBOX = '60.5,37.2,77.9,23.4';

const DEFAULT_INPUT =
  'w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition';

const DEFAULT_INPUT_DARK =
  'w-full px-4 py-2.5 bg-ops-800 border border-ops-600 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400 transition';

const DEFAULT_PLACEHOLDER_EN = 'Search a place, area, city…';

const cache = new Map<string, PlaceSuggestion[]>();

export default function LocationAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder,
  inputClassName,
  iconSquare = false,
  dark = true,
  translate = false,
  countryCodes,
  minLength = 3,
  limit = 6,
}: Props) {
  const { t } = useLanguage();
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);

  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const skipRef = useRef(false); // suppress the search triggered by choosing a suggestion

  useEffect(() => {
    // Choosing a suggestion updates `value`; skip the resulting search so the list stays closed.
    if (skipRef.current) {
      skipRef.current = false;
      setSuggestions([]);
      setOpen(false);
      setLoading(false);
      return;
    }

    const q = value.trim();
    if (q.length < minLength) {
      setSuggestions([]);
      setOpen(false);
      setLoading(false);
      return;
    }

    setOpen(true);
    const key = `${countryCodes || ''}|${q.toLowerCase()}`;
    if (cache.has(key)) {
      setSuggestions(cache.get(key)!);
      setActive(-1);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const url = new URL('https://nominatim.openstreetmap.org/search');
        url.searchParams.set('format', 'jsonv2');
        url.searchParams.set('q', q);
        url.searchParams.set('limit', String(limit));
        url.searchParams.set('addressdetails', '1');
        url.searchParams.set('viewbox', PK_VIEWBOX);
        url.searchParams.set('bounded', '0');
        if (countryCodes) url.searchParams.set('countrycodes', countryCodes);

        const res = await fetch(url.toString(), {
          signal: ctrl.signal,
          headers: { Accept: 'application/json', 'Accept-Language': 'en' },
        });
        if (!res.ok) throw new Error('place search failed');
        const data = await res.json();

        const mapped: PlaceSuggestion[] = (data || []).map((d: any) => {
          const parts = String(d.display_name || '').split(',').map((s: string) => s.trim()).filter(Boolean);
          const primary = parts[0] || 'Unknown place';
          const secondary = parts.slice(1, 4).join(', ');
          return {
            id: String(d.place_id ?? `${d.lat},${d.lon}`),
            label: parts.slice(0, 3).join(', ') || primary,
            displayName: d.display_name || primary,
            primary,
            secondary,
            category: d.addresstype || d.type || d.class || 'place',
            lat: parseFloat(d.lat),
            lng: parseFloat(d.lon),
          };
        });

        if (cache.size > 60) cache.clear();
        cache.set(key, mapped);
        setSuggestions(mapped);
        setActive(-1);
      } catch (e: any) {
        if (e?.name !== 'AbortError') setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 400); // debounce — keeps us well within Nominatim's 1 req/sec policy

    return () => clearTimeout(timer);
  }, [value, minLength, countryCodes, limit]);

  // Close the list when clicking outside.
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const choose = (p: PlaceSuggestion) => {
    skipRef.current = true;
    if (onSelect) onSelect(p);
    else onChange(p.label);
    setSuggestions([]);
    setOpen(false);
    setActive(-1);
    setLoading(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (suggestions.length) setActive(a => (a + 1) % suggestions.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (suggestions.length) setActive(a => (a <= 0 ? suggestions.length - 1 : a - 1)); }
    else if (e.key === 'Enter') { if (active >= 0 && suggestions[active]) { e.preventDefault(); choose(suggestions[active]); } }
    else if (e.key === 'Escape') { setOpen(false); setActive(-1); }
  };

  const base = inputClassName ?? (dark ? DEFAULT_INPUT_DARK : DEFAULT_INPUT);
  const showList = open && value.trim().length >= minLength;
  const ph = placeholder ?? (translate ? t('place.placeholder') : DEFAULT_PLACEHOLDER_EN);

  const inputEl = (
    <input
      ref={inputRef}
      type="text"
      value={value}
      placeholder={ph}
      autoComplete="off"
      role="combobox"
      aria-expanded={open}
      aria-autocomplete="list"
      onChange={e => onChange(e.target.value)}
      onFocus={() => { if (suggestions.length) setOpen(true); }}
      onKeyDown={onKeyDown}
      className={`${base} ${iconSquare ? 'rounded-e-none' : ''}`}
    />
  );

  return (
    <div className="relative" ref={wrapRef}>
      {iconSquare ? (
        <div className="flex">
          {inputEl}
          <span className={`shrink-0 w-12 flex items-center justify-center border-s-0 rounded-e-lg ${dark ? 'bg-ops-800 border-ops-600 text-slate-500' : 'bg-gray-100 border-gray-300 text-gray-600'}`}>
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <MapPin className="w-5 h-5" />}
          </span>
        </div>
      ) : (
        <div className="relative">
          {inputEl}
          {loading && (
            <span className={`absolute end-3 top-1/2 -translate-y-1/2 ${dark ? 'text-slate-500' : 'text-gray-400'} pointer-events-none`}>
              <Loader2 className="w-4 h-4 animate-spin" />
            </span>
          )}
        </div>
      )}

      {showList && (
        <div className={`absolute z-30 mt-1 w-full ${dark ? 'bg-ops-800 border-ops-600 shadow-2xl shadow-ops-950/60' : 'bg-white border-gray-200 shadow-xl'} border rounded-xl overflow-hidden`}>
          <ul className="max-h-72 overflow-y-auto" role="listbox">
            {loading && suggestions.length === 0 ? (
              <li className={`px-4 py-3 text-sm ${dark ? 'text-slate-400' : 'text-gray-500'} flex items-center gap-2`}>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" /> {translate ? t('place.searching') : 'Searching places…'}
              </li>
            ) : suggestions.length === 0 ? (
              <li className={`px-4 py-3 text-sm ${dark ? 'text-slate-400' : 'text-gray-500'} flex items-center gap-2`}>
                <Search className="w-4 h-4 shrink-0" /> {translate ? t('place.none') : 'No suggestions — you can still type the location manually.'}
              </li>
            ) : (
              suggestions.map((p, i) => (
                <li
                  key={p.id}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={e => { e.preventDefault(); choose(p); }}
                  onMouseEnter={() => setActive(i)}
                  className={`px-4 py-2.5 cursor-pointer flex items-start gap-2.5 border-b ${dark ? 'border-ops-700' : 'border-gray-50'} last:border-0 ${
                    i === active ? (dark ? 'bg-ops-700' : 'bg-primary-50') : (dark ? 'hover:bg-ops-700/60' : 'hover:bg-gray-50')
                  }`}
                >
                  <MapPin className={`w-4 h-4 mt-0.5 shrink-0 ${i === active ? (dark ? 'text-amber-300' : 'text-primary-600') : (dark ? 'text-slate-500' : 'text-gray-400')}`} />
                  <div className="min-w-0">
                    <p className={`text-sm font-medium ${dark ? 'text-slate-100' : 'text-gray-900'} truncate`}>{p.primary}</p>
                    {p.secondary && <p className={`text-xs ${dark ? 'text-slate-400' : 'text-gray-500'} truncate`}>{p.secondary}</p>}
                  </div>
                </li>
              ))
            )}
          </ul>
          <div className={`px-3 py-1.5 border-t text-[10px] text-end ${dark ? 'bg-ops-900 border-ops-700 text-slate-500' : 'bg-gray-50 border-gray-100 text-gray-400'}`}>
            {translate ? t('place.attribution') : 'Suggestions by OpenStreetMap (Nominatim)'}
          </div>
        </div>
      )}
    </div>
  );
}
