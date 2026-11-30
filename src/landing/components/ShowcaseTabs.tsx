import { useState } from 'react';
import type { ShowcaseTab } from '../data/content';

interface ShowcaseTabsProps {
  tabs: ShowcaseTab[];
  tablistAria: string;
}

export function ShowcaseTabs({ tabs, tablistAria }: ShowcaseTabsProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = activeIndex < tabs.length ? activeIndex : 0;
  const current = tabs[safeIndex];
  if (!current) return null;

  return (
    <div className="nostra-layer-preserve">
      <div className="nostra-tabs nostra-layer-mid" role="tablist" aria-label={tablistAria}>
        {tabs.map((item, idx) => (
          <button
            key={item.tab}
            type="button"
            role="tab"
            aria-selected={idx === safeIndex}
            className="nostra-tab"
            onClick={() => setActiveIndex(idx)}
          >
            {item.tab}
          </button>
        ))}
      </div>
      <figure className="nostra-shot nostra-layer-front">
        <div className="nostra-shot-frame">
          <img src={current.src} alt={current.alt} referrerPolicy="no-referrer" />
        </div>
        <figcaption>{current.text}</figcaption>
      </figure>
    </div>
  );
}
