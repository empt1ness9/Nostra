import { Link } from '@tanstack/react-router';
import { type Lang, type LocalizedContent } from '../data/content';
import { NostraMark } from './NostraMark';

interface HeaderProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  nav: LocalizedContent['nav'];
}

export function Header({ lang, onChangeLang, nav }: HeaderProps) {
  return (
    <header className="nostra-header">
      <a className="nostra-logo flex items-center gap-2.5" href="#hero" aria-label={nav.homeAria}>
        <NostraMark className="w-7 h-7 text-white shrink-0 drop-shadow-[0_0_8px_rgba(255,255,255,0.7)]" />
        <span>Nostra</span>
      </a>

      <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300" aria-label={nav.navAria}>
        <a href="#about" className="nostra-nav-link hover:text-indigo-300 transition-colors whitespace-nowrap">
          {nav.about}
        </a>
        <a href="#showcase" className="nostra-nav-link hover:text-indigo-300 transition-colors whitespace-nowrap">
          {nav.features}
        </a>
        <a href="#faq" className="nostra-nav-link hover:text-indigo-300 transition-colors whitespace-nowrap">
          {nav.faq}
        </a>
      </nav>

      <div className="flex items-center gap-2 shrink-0">
        <div className="nostra-lang-switch" role="group" aria-label={nav.langAria}>
          <button
            type="button"
            className="nostra-lang-btn tabular-nums"
            aria-pressed={lang === 'ru'}
            onClick={() => onChangeLang('ru')}
          >
            RU
          </button>
          <button
            type="button"
            className="nostra-lang-btn tabular-nums"
            aria-pressed={lang === 'en'}
            onClick={() => onChangeLang('en')}
          >
            EN
          </button>
        </div>
        <Link to="/auth" className="nostra-btn ghost">
          {nav.login}
        </Link>
        <Link to="/auth" className="nostra-btn light">
          {nav.signin}
        </Link>
      </div>
    </header>
  );
}
