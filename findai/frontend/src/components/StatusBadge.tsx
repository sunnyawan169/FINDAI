import { useLanguage } from '../contexts/LanguageContext';
import type { TKey } from '../i18n/translations';

/**
 * Status chip — solid Direction 1 colors so it reads on the dark
 * command-center surfaces.
 *
 * The raw ops-tool code renders monospace + uppercase + tracked, matching the
 * rest of the console. Citizen pages pass `translate` to render the status in
 * the visitor's chosen language; in Urdu the chip drops the monospace face and
 * the letter-spacing, because tracking tears apart Nastaliq's joined letterforms.
 */
export default function StatusBadge({ status, translate = false }: { status: string; translate?: boolean }) {
  const styles: Record<string, string> = {
    MISSING: 'bg-amber-400 text-ops-950',
    POTENTIAL_MATCH: 'bg-orange-400 text-ops-950',
    VERIFIED: 'bg-teal-400 text-ops-950',
    RESOLVED: 'bg-sky-400 text-ops-950',
    REJECTED: 'bg-red-400 text-ops-950',
    POTENTIAL: 'bg-orange-400 text-ops-950',
    UNDER_REVIEW: 'bg-yellow-300 text-ops-950',
    NEW: 'bg-sky-400 text-ops-950',
    DISMISSED: 'bg-slate-400 text-ops-950',
    MATCHED: 'bg-teal-400 text-ops-950',
    PENDING: 'bg-slate-400 text-ops-950',
    PROCESSING: 'bg-cyan-300 text-ops-950',
    IDLE: 'bg-slate-500 text-ops-950',
    OFFLINE: 'bg-slate-500 text-ops-950',
    ERROR: 'bg-red-400 text-ops-950',
    ONLINE: 'bg-teal-400 text-ops-950',
  };
  const cls = styles[status] || 'bg-slate-400 text-ops-950';
  const { t, isUrdu } = useLanguage();
  const key = `status.${status}` as TKey;

  // Fall back to the raw code when the dictionary has no entry for it.
  const translated = translate && styles[status] !== undefined;
  const label = translated ? t(key) : status.replace(/_/g, ' ');
  const typeCls = translated && isUrdu
    ? 'text-[11px] font-semibold leading-relaxed'
    : 'text-[10px] font-mono font-semibold uppercase tracking-wider';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded ${typeCls} ${cls}`}
    >
      {label}
    </span>
  );
}
