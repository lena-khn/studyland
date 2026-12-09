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
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '@/stores/game';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { LandingCtx } from './landing/stage';
import { SkyCanvas, sky } from './landing/SkyGL';
import { createField } from './landing/field';
import { createAlive } from './landing/alive';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap, isTouch, ScrollTrigger } from './landing/motion';
import { LandingNav } from './landing/LandingNav';
import { Hero } from './landing/Hero';
import { ChapterLand } from './landing/ChapterLand';
import { ChapterStudy } from './landing/ChapterStudy';
import { ChapterBuild } from './landing/ChapterBuild';
import { ChapterCustomize } from './landing/ChapterCustomize';
import { ChapterTimer } from './landing/ChapterTimer';
import { ChapterPricing } from './landing/ChapterPricing';
import { ChapterCafe } from './landing/ChapterCafe';
import { ChapterTown } from './landing/ChapterTown';
import { Finale } from './landing/Finale';
import { LandingFooter } from './landing/LandingFooter';
import { preloadLanding } from './landing/preload';
import { isRevealed, onRevealed, SceneLoader, type Prepare } from '@/features/loading';
import './landing/landing.css';

/** On a first visit the boot tracker preloads the world's sprites (the loading island grows with them). */
export const prepare: Prepare = (track) => preloadLanding(track);

export default function LandingPage() {
  const onboarded = useGame((s) => s.profile.onboarded);
  const start = onboarded ? '/app' : '/onboarding';
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const ctx = useMemo(() => ({ reduced, touch: isTouch() }), [reduced]);
  const root = useRef<HTMLDivElement>(null);
  // the hero's opening plays once the loading screen hands over and the sprites are in
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    let live = true;
    const wasRevealed = isRevealed();
    Promise.all([new Promise<void>((r) => onRevealed(r)), preloadLanding()]).then(() => live && setReady(true));
    // arriving from inside the app: a small loader only if the sprites are genuinely slow
    const t = wasRevealed ? window.setTimeout(() => live && setWaiting(true), 250) : 0;
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    sky.phase = 0;
    sky.veil = 0;
    sky.dirty = true;
    if (reduced) return;
    const field = createField(root.current!);
    // inertial wheel scrolling, driven by GSAP's ticker so scrubbed scenes glide
    // instead of stepping (touch keeps native scrolling)
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    // cursor, pokes, scroll jelly, out-of-phase blinking (see landing/alive.ts)
    const alive = createAlive(root.current!, { field, lenis, touch: ctx.touch });
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // chapters that are fully offscreen stop painting their ambient loops
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.target.classList.toggle('lw-asleep', !e.isIntersecting)),
      { rootMargin: '25% 0px' },
    );
    root.current!.querySelectorAll('.sl-chapter').forEach((c) => io.observe(c));
    // fonts and sprite images change layout once loaded
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener('load', refresh);
    return () => {
      alive.destroy();
      field.destroy();
      gsap.ticker.remove(tick);
      lenis.destroy();
      io.disconnect();
      window.removeEventListener('load', refresh);
    };
  }, [reduced, ctx.touch]);

  return (
    <LandingCtx.Provider value={ctx}>
      <div ref={root} className="sl-landing sl-light relative isolate">
        {waiting && !ready && <SceneLoader overlay label="Opening the doors to StudyLand" />}
        <SkyCanvas reduced={reduced} />
        <div className="lw-grain" aria-hidden />
        <LandingNav start={start} />
        <main id="main">
          <Hero start={start} ready={ready} />
          <ChapterLand />
          <ChapterStudy />
          <ChapterBuild />
          <ChapterCustomize />
          <ChapterTimer start={start} />
          <ChapterPricing start={start} />
          <ChapterCafe />
          <ChapterTown />
          <Finale start={start} />
        </main>
        <LandingFooter />
      </div>
    </LandingCtx.Provider>
  );
}
