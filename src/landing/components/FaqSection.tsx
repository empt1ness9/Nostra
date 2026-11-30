import { ChevronDown } from 'lucide-react';
import type { FaqItem } from '../data/content';

interface FaqSectionProps {
  title: string;
  items: FaqItem[];
}

export function FaqSection({ title, items }: FaqSectionProps) {
  return (
    <section className="nostra-section nostra-faq-section">
      <div className="nostra-faq-wrap">
        <h2 className="nostra-faq-title">{title}</h2>
        <div className="nostra-faq2">
          {items.map((item) => (
            <details key={item.q} className="nostra-faq-item-3d">
              <summary>
                <span>{item.q}</span>
                <ChevronDown size={22} aria-hidden="true" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
