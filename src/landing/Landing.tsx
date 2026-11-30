import { Link } from '@tanstack/react-router';
import './landing.css';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FaqSection } from './components/FaqSection';
import { FeatureMarquee } from './components/FeatureMarquee';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ShowcaseTabs } from './components/ShowcaseTabs';
import { SolarBackground } from './components/SolarBackground';
import { CONTENT, type Lang } from './data/content';
import {
  SOLAR_WAYPOINTS,
  type SpatialSlideSide,
  computeSpatialCardPose,
} from './scene/math';

const SLIDE_SIDES: readonly SpatialSlideSide[] = [
  'full',
  'left',
  'right',
  'left',
  'right',
  'left',
  'full',
];

function getInitialLang(): Lang {
  try {
    return window.localStorage.getItem('nostra-lang') === 'en' ? 'en' : 'ru';
  } catch {
    return 'ru';
  }
}

export default function Landing() {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const t = CONTENT[lang];

  const barFillRef = useRef<HTMLElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  const handleChangeLang = useCallback((nextLang: Lang) => {
    setLang(nextLang);
    try {
      window.localStorage.setItem('nostra-lang', nextLang);
    } catch {
      // Ignore storage access restrictions inside sandboxed iframes
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.meta.title;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute('content', t.meta.description);
    }
  }, [lang, t.meta.title, t.meta.description]);

  const applySpatialTransforms = useCallback(
    (progress: number, mouseX: number, mouseY: number, reducedMotion: boolean) => {
      const vw = window.innerWidth;
      const totalSteps = SOLAR_WAYPOINTS.length - 1;
      const currentStep = progress * totalSteps;

      for (let i = 0; i < SOLAR_WAYPOINTS.length; i++) {
        const el = slideRefs.current[i];
        if (!el) continue;

        const stepDelta = currentStep - i;
        const pose = computeSpatialCardPose(
          stepDelta,
          SLIDE_SIDES[i] ?? 'full',
          vw,
          mouseX,
          mouseY,
          reducedMotion,
        );

        if (!pose.visible) {
          el.style.visibility = 'hidden';
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          el.setAttribute('aria-hidden', 'true');
          continue;
        }

        el.style.visibility = 'visible';
        el.style.opacity = pose.opacity.toFixed(3);
        el.style.zIndex = String(20 - Math.round(Math.abs(stepDelta) * 10));
        el.style.transform = `perspective(1100px) translate3d(${pose.tx.toFixed(1)}px, ${pose.ty.toFixed(1)}px, 0px) scale(${pose.scale.toFixed(4)}) rotateY(${pose.rotY.toFixed(2)}deg) rotateX(${pose.rotX.toFixed(2)}deg)`;
        el.setAttribute('data-interactive', pose.interactive ? 'true' : 'false');
        el.setAttribute('aria-hidden', pose.interactive ? 'false' : 'true');
      }
    },
    [],
  );

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add('nostra-landing-page');
    return () => root.classList.remove('nostra-landing-page');
  }, []);

  useLayoutEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    applySpatialTransforms(0, 0, 0, reduced);
  }, [applySpatialTransforms]);

  return (
    <>
      <SolarBackground barFillRef={barFillRef} onFrameProgress={applySpatialTransforms} />
      <Header lang={lang} onChangeLang={handleChangeLang} nav={t.nav} />

      {/* Scroll runway providing unhurried native wheel/scrollbar travel across the 7 waypoints */}
      <div className="nostra-runway" aria-hidden="true">
        {SOLAR_WAYPOINTS.map((wp) => (
          <div key={wp.id} id={wp.id} className="nostra-runway-anchor" />
        ))}
      </div>

      {/* Fixed 3D spatial stage where volumetric cards orbit beside their planets and fly past the camera */}
      <main className="nostra-stage">
        <div
          ref={(el) => {
            slideRefs.current[0] = el;
          }}
          className="nostra-stage-slot nostra-stage-slot--hero"
        >
          <div className="nostra-hero-wrap nostra-stage-interactive">
            <div className="nostra-hero">
              <h1>
                <span>{t.hero.titleLine1}</span>
                <br />
                <span>{t.hero.titleLine2}</span>
              </h1>
              <p className="nostra-slogan">{t.hero.slogan}</p>
            </div>
            <div className="nostra-strip">
              <FeatureMarquee features={t.features} ariaLabel={t.hero.marqueeAria} />
            </div>
          </div>
        </div>

        <div
          ref={(el) => {
            slideRefs.current[1] = el;
          }}
          className="nostra-stage-slot nostra-stage-slot--left"
        >
          <div className="nostra-panel nostra-panel--about nostra-stage-interactive">
            <h2 className="nostra-layer-front">{t.about.title}</h2>
            <p className="lead nostra-layer-mid">{t.about.lead}</p>
            <p className="nostra-about-body nostra-layer-mid">{t.about.body}</p>
            <ul className="nostra-features-list nostra-about-list nostra-layer-front">
              {t.about.highlights.map((item) => (
                <li key={item.title}>
                  <b>{item.title}</b>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div
          ref={(el) => {
            slideRefs.current[2] = el;
          }}
          className="nostra-stage-slot nostra-stage-slot--right"
        >
          <div className="nostra-panel nostra-panel--showcase nostra-stage-interactive">
            <h2 className="nostra-layer-front">{t.showcase.title}</h2>
            <ShowcaseTabs tabs={t.showcase.tabs} tablistAria={t.showcase.tablistAria} />
          </div>
        </div>

        <div
          ref={(el) => {
            slideRefs.current[3] = el;
          }}
          className="nostra-stage-slot nostra-stage-slot--left"
        >
          <div className="nostra-panel nostra-stage-interactive">
            <h2 className="nostra-layer-front">{t.trial.title}</h2>
            <p className="lead nostra-layer-mid">{t.trial.lead}</p>
            <ul className="nostra-features-list nostra-layer-mid">
              {t.trial.highlights.map((item) => (
                <li key={item.title}>
                  <b>{item.title}</b>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
            <Link to="/auth" className="nostra-btn nostra-layer-front mt-5">
              {t.trial.cta}
            </Link>
          </div>
        </div>

        <div
          ref={(el) => {
            slideRefs.current[4] = el;
          }}
          className="nostra-stage-slot nostra-stage-slot--right"
        >
          <div className="nostra-panel nostra-panel--pricing nostra-stage-interactive">
            <h2 className="nostra-layer-front">{t.pricing.title}</h2>
            <p className="lead nostra-layer-mid">{t.pricing.lead}</p>
            <div className="nostra-grid nostra-grid--two nostra-layer-front">
              {t.pricing.plans.map((plan) => (
                <article key={plan.price} className="nostra-card nostra-plan">
                  <h3>{plan.title}</h3>
                  <p className="nostra-price tabular-nums">
                    {plan.price} {plan.currency}
                    <span>{plan.period}</span>
                  </p>
                  <ul>
                    {plan.features.map((feat) => (
                      <li key={feat}>{feat}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
            <p className="nostra-layer-mid">{t.pricing.note}</p>
            <Link to="/auth" className="nostra-btn nostra-layer-front">
              {t.pricing.cta}
            </Link>
          </div>
        </div>

        <div
          ref={(el) => {
            slideRefs.current[5] = el;
          }}
          className="nostra-stage-slot nostra-stage-slot--left"
        >
          <div className="nostra-panel nostra-stage-interactive">
            <h2 className="nostra-layer-front">{t.roadmap.title}</h2>
            <ul className="nostra-features-list nostra-layer-mid">
              {t.roadmap.items.map((item) => (
                <li key={item.title}>
                  <div className="nostra-row-head">
                    <b>{item.title}</b>
                    <span className="nostra-status-inline">· {item.badge}</span>
                  </div>
                  <span>{item.description}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div
          ref={(el) => {
            slideRefs.current[6] = el;
          }}
          className="nostra-stage-slot nostra-stage-slot--faq"
        >
          <div className="nostra-faq-stage-inner">
            <div className="nostra-stage-interactive">
              <FaqSection title={t.faq.title} items={t.faq.items} />
            </div>
            <div className="nostra-stage-interactive">
              <Footer footer={t.footer} />
            </div>
          </div>
        </div>
      </main>

      <div id="bar" className="nostra-bar" aria-hidden="true">
        <i id="barfill" ref={barFillRef} />
      </div>
    </>
  );
}
