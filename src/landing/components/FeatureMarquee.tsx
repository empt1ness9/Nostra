import type { FeatureSlide } from '../data/content';

interface FeatureMarqueeProps {
  features: FeatureSlide[];
  ariaLabel: string;
}

export function FeatureMarquee({ features, ariaLabel }: FeatureMarqueeProps) {
  return (
    <div className="nostra-marquee" role="region" aria-label={ariaLabel}>
      <div className="nostra-marquee-track">
        {[0, 1].map((copyIndex) => (
          <div
            key={copyIndex}
            className="nostra-marquee-set"
            aria-hidden={copyIndex > 0 ? true : undefined}
          >
            {features.map(({ Icon, title, text }) => (
              <article key={title} className="nostra-slide">
                <div className="nostra-slide-head">
                  <span className="nostra-ico">
                    <Icon size={17} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <h3>{title}</h3>
                </div>
                <p>{text}</p>
              </article>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
