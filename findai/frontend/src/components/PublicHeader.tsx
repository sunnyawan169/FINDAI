import { Link } from 'react-router-dom';
import { MapPin, Search, FileText, LogIn } from 'lucide-react';
import { useLanguage, useHtmlLanguage } from '../contexts/LanguageContext';
import LanguageSwitch from './LanguageSwitch';

/**
 * Shared header/footer for the public (no-auth) citizen pages.
 *
 * Uses the same Direction 1 command-center palette as the ops tool so the
 * whole platform reads as one system: dark navy surfaces with the radar-grid
 * motif, amber for the active/primary action, teal for secondary accents and
 * monospace uppercase micro-labels.
 *
 * All copy comes from the EN ⇄ UR dictionaries, and the header is the surface
 * that publishes the chosen language to `<html lang dir>` — so the whole
 * citizen page (including RTL layout and the Nastaliq font) follows it.
 */
export default function PublicHeader({ active }: { active?: 'complaint' | 'track' }) {
  const { t } = useLanguage();
  useHtmlLanguage();

  const link = (to: string, label: string, icon: any, key?: string) => (
    <Link
      to={to}
      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition whitespace-nowrap ${
        active === key
          ? 'bg-amber-400 text-ops-950 shadow-lg shadow-amber-500/20'
          : 'text-slate-400 hover:bg-ops-800 hover:text-slate-100'
      }`}
    >
      {icon}
      {label}
    </Link>
  );

  return (
    <header className="ops-shell bg-ops-900/95 backdrop-blur-sm border-b border-ops-700 shadow-lg shadow-ops-950/50 sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Brand + language choice — Urdu / English are always one tap away. */}
        <div className="py-3 flex items-center justify-between gap-3">
          <Link to="/complaint" className="flex items-center gap-2.5 shrink-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-ops-950 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold leading-none text-base text-slate-100">FindAI</p>
              <p className="ops-micro text-[9px] text-slate-500 mt-1">{t('app.brandSub')}</p>
            </div>
          </Link>

          <LanguageSwitch />
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2 py-2.5 border-t border-ops-800 overflow-x-auto">
          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 me-1 rounded bg-teal-400/10 ring-1 ring-teal-400/30 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
            <span className="ops-micro text-[9px] text-teal-300">{t('app.portalOnline')}</span>
          </span>
          {link('/complaint', t('app.navComplaint'), <FileText className="w-4 h-4" />, 'complaint')}
          {link('/track', t('app.navTrack'), <Search className="w-4 h-4" />, 'track')}
          <span className="flex-1" />
          {link('/login', t('app.navStaff'), <LogIn className="w-4 h-4" />)}
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  const { t, altDir } = useLanguage();
  return (
    <footer className="bg-ops-900 border-t border-ops-700 text-slate-400 text-center text-xs py-5 px-4 mt-auto">
      <p className="font-medium text-sm text-slate-100">{t('app.footerTagline')}</p>
      <p className="mt-1.5 text-slate-500" dir={altDir}>
        {t('app.footerAlt')}
      </p>
      <p className="mt-2 ops-micro text-[9px] text-amber-400/80">{t('app.footerDisclaimer')}</p>
    </footer>
  );
}
