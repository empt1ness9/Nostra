import type { LocalizedContent } from '../data/content';
import { NostraMark } from './NostraMark';

interface FooterProps {
  footer: LocalizedContent['footer'];
}

export function Footer({ footer }: FooterProps) {
  return (
    <footer className="nostra-footer">
      <a href="#hero" className="nostra-footer-logo nostra-footer-3d" aria-label={footer.homeAria}>
        <NostraMark className="w-7 h-7" />
      </a>
      <nav className="nostra-footer-nav" aria-label={footer.navAria}>
        <a href="#about" className="nostra-footer-3d">
          {footer.about}
        </a>
        <a href="#showcase" className="nostra-footer-3d">
          {footer.features}
        </a>
        <a href="#faq" className="nostra-footer-3d">
          {footer.faq}
        </a>
      </nav>
      <div className="nostra-footer-meta">
        <a href="#faq" className="nostra-footer-3d nostra-footer-meta-card">
          <span>{footer.help}</span>
          <span className="nostra-footer-year tabular-nums">©2026</span>
        </a>
      </div>
    </footer>
  );
}
