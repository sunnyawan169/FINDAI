import { Languages } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { LANGS } from '../i18n/translations';

/**
 * Urdu ⇄ English switcher shown at the top of every citizen page.
 *
 * Each option is written in its own script ("English" / "اردو") so the choice
 * is recognisable before the page itself is translated. The active language
 * takes the amber alert accent used for primary actions across the platform.
 */
export default function LanguageSwitch({ showLabel = true }: { showLabel?: boolean }) {
  const { lang, setLang, t } = useLanguage();

  return (
    <div className="flex items-center gap-2" role="group" aria-label={t('app.language')}>
      {showLabel && (
        <span className="hidden sm:flex items-center gap-1.5 text-slate-500">
          <Languages className="w-4 h-4 text-teal-400" />
          <span className="ops-micro text-[9px]">{t('app.language')}</span>
        </span>
      )}
      <div className="flex items-center rounded-lg border border-ops-600 bg-ops-800/80 p-0.5">
        {LANGS.map((l) => {
          const active = l.code === lang;
          return (
            <button
              key={l.code}
              type="button"
              onClick={() => setLang(l.code)}
              aria-pressed={active}
              title={l.label}
              className={`px-3 py-1.5 rounded-md text-sm font-semibold transition ${
                active
                  ? 'bg-amber-400 text-ops-950 shadow-md shadow-amber-500/20'
                  : 'text-slate-400 hover:bg-ops-700 hover:text-slate-100'
              }`}
            >
              {l.native}
            </button>
          );
        })}
      </div>
    </div>
  );
}
