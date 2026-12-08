/**
 * StudyLand public landing page: one continuous walk through a little world.
 *
 *   opening → hero (wonder) → 1 your little world (possibility)
 *   → 2 study & grow (peace) → 3 build your home (accomplishment)
 *   → 4 make it yours (creativity) → 5 study café (companionship)
 *   → 6 living town (belonging) → day-to-night (tranquility) → finale (inspiration)
 *
 * The scenes live in ./landing. This file only wires the shared pieces: the
 * WebGL sky, the pointer spring field, the floating nav and the footer.
 * Everything here is a demonstration; nothing reads or writes the visitor's
 * real progress, timers or balances.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useGame } from '@/stores/game';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { Footer } from './PublicLayout';
import { LandingCtx } from './landing/stage';
import { SkyCanvas, sky } from './landing/SkyGL';
import { createField } from './landing/field';
import { isTouch, ScrollTrigger } from './landing/motion';
import { LandingNav } from './landing/LandingNav';
import { Hero } from './landing/Hero';
import { ChapterLand } from './landing/ChapterLand';
import { ChapterStudy } from './landing/ChapterStudy';
import { ChapterBuild } from './landing/ChapterBuild';
import { ChapterCustomize } from './landing/ChapterCustomize';
import { ChapterCafe } from './landing/ChapterCafe';
import { ChapterTown } from './landing/ChapterTown';
import { Finale } from './landing/Finale';
import './landing/landing.css';

export default function LandingPage() {
  const onboarded = useGame((s) => s.profile.onboarded);
  const start = onboarded ? '/app' : '/onboarding';
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const ctx = useMemo(() => ({ reduced, touch: isTouch() }), [reduced]);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sky.phase = 0;
    sky.veil = 0;
    sky.dirty = true;
    if (reduced) return;
    const field = createField(root.current!);
    // fonts and sprite images change layout once loaded
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener('load', refresh);
    return () => {
      field.destroy();
      window.removeEventListener('load', refresh);
    };
  }, [reduced]);

  return (
    <LandingCtx.Provider value={ctx}>
      <div ref={root} className="sl-landing relative isolate">
        <SkyCanvas reduced={reduced} />
        <div className="lw-grain" aria-hidden />
        <LandingNav start={start} />
        <main id="main">
          <Hero start={start} />
          <ChapterLand />
          <ChapterStudy />
          <ChapterBuild />
          <ChapterCustomize />
          <ChapterCafe />
          <ChapterTown />
          <Finale start={start} />
        </main>
        <Footer />
      </div>
    </LandingCtx.Provider>
  );
}
