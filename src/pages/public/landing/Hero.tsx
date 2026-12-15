/**
 * The first viewport: a window into StudyLand.
 *
 * Composition: a cream paper mat with a cloud-shaped window cut into it
 * (HeroFrame, WebGL). Through it, a close-up, symmetrical poster: the panda
 * stands on a stack of giant books in front of a slow sunburst, you and the
 * llama cheer from either side, and the headline curves along the dome like
 * it was lettered into the sky. Puffy clouds spill over the bottom of the
 * frame, in front of everything.
 *
 * Depth: seven planes, each with its own parallax depth on the pointer spring
 * (field.ts `layer`), so the scene tilts like a paper diorama while the mat
 * drifts the other way. Eyes follow the pointer, plants bend, clouds get
 * pushed, anything that moves can be poked (alive.ts).
 *
 * Entrance (≈2.8 s, any scroll / key / tap fast-forwards; returning visitors
 * skip it): the loader's ink disc hands over to the window, which opens as an
 * iris all the way past the screen edges, then the camera pulls back and the
 * frame springs into its cloud shape. The books drop in and stack with a
 * squash, the panda pops up on top, friends slide in, the title springs up
 * letter by letter along its arc, and the foreground clouds roll in.
 *
 * Exit (scroll): the window opens past the screen edges, the camera pushes in,
 * the foreground clouds rise, and the WebGL cloud veil closes over the scene
 * as chapter one takes over underneath.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap, EASE, titleReveal, ScrollTrigger, seg } from './motion';
import { sky } from './SkyGL';
import { Chapter, Stage, useLanding, useStageBox } from './stage';
import { Birds, Bush, Butterfly, Defs, Fence, Flower, HillBand, Kid, LlamaG, PAL, PandaG, Pet, Spr, Tree, Tuft, FRIENDS, ridgeY } from './art';
import { BookStack, BOOKS_H, PaperPlane, Puff, Seal, SkyBank, Sunburst } from './heroArt';
import { HeroFrame, frame, frameLayout } from './HeroFrame';

const INTRO_KEY = 'sl-landing-intro-seen';
// the plane keeps to the open sky left of the title: in over the hills, a lazy loop round the cloud bank, and out
const PLANE_PATH = 'M-260 560 C -60 470, 180 600, 360 510 S 430 330, 240 320 S -60 420, -300 290';
const MID: [number, number, number][] = [[16, 260, 1.2], [8, 110, 0.3]];
const NEAR: [number, number, number][] = [[10, 300, 0.4], [6, 120, 2.1]];

function useViewport() {
  const get = () => ({ w: typeof window === 'undefined' ? 1440 : window.innerWidth, h: typeof window === 'undefined' ? 900 : window.innerHeight });
  const [v, setV] = useState(get);
  useEffect(() => {
    const on = () => setV(get());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return v;
}

/** Bend each line of a split title along a gentle arc (CSS individual transforms, so GSAP's `transform` composes on top). */
function arcTitle(el: HTMLElement, radiusEm: number) {
  const chars = Array.from(el.querySelectorAll<HTMLElement>('.sl-c'));
  chars.forEach((c) => {
    c.style.translate = '';
    c.style.rotate = '';
  });
  const fs = parseFloat(getComputedStyle(el).fontSize) || 80;
  const R = fs * radiusEm;
  const lines = new Map<number, HTMLElement[]>();
  for (const c of chars) {
    const key = Math.round(c.offsetTop / (fs * 0.5));
    lines.set(key, [...(lines.get(key) ?? []), c]);
  }
  for (const line of lines.values()) {
    const first = line[0].getBoundingClientRect();
    const last = line[line.length - 1].getBoundingClientRect();
    const mid = (first.left + last.right) / 2;
    for (const c of line) {
      const r = c.getBoundingClientRect();
      const dx = Math.max(-R * 0.9, Math.min(R * 0.9, r.left + r.width / 2 - mid));
      c.style.translate = `0 ${(R - Math.sqrt(R * R - dx * dx)).toFixed(2)}px`;
      c.style.rotate = `${((Math.asin(dx / R) * 180) / Math.PI).toFixed(2)}deg`;
    }
  }
}

export function Hero({ start, ready }: { start: string; ready: boolean }) {
  const { reduced, touch } = useLanding();
  const root = useRef<HTMLElement>(null);
  const intro = useRef<gsap.core.Timeline | null>(null);
  const [introDone, setIntroDone] = useState(reduced);
  const { w, h } = useViewport();
  const box = useStageBox();
  const narrow = box.w < 1000;

  // character blocking: tighter and a touch smaller on phones
  const kidX = narrow ? 600 : 455;
  const llamaX = narrow ? 1005 : 1150;
  const bookTop = 836 - BOOKS_H * (narrow ? 0.9 : 1);
  const burstY = bookTop - 230;

  // the title lives in the top of the dome
  const dome = frameLayout(w, h)[0];
  const portrait = w / h < 0.9;
  // room for the promise beside the window (near-square screens have none: it goes above the buttons)
  const sideW = dome.x - dome.r - Math.max(24, w * 0.035) - 28;
  const sideSub = !portrait && sideW >= 150;
  // too narrow for the side: print it on the paper above the dome when the nav leaves room,
  // so it never lands on the cast (last resort: above the buttons)
  const topSub = !portrait && !sideSub && dome.y - dome.r >= 150;
  const fs = portrait ? Math.min(w * 0.092, dome.r * 0.19) : dome.r * 0.128;
  const titleTop = portrait ? dome.y - dome.r * 0.76 : dome.y - dome.r * 0.86;
  // phones: lift and enlarge the world so the cast fills the window under the
  // title instead of huddling at the bottom of a tall sky. Tablets in portrait already show the
  // world large (the stage only narrows to 620 units), so the lift eases off toward 3:4 or it
  // pushes the panda up over the title.
  const lift = portrait ? 1 - Math.min(1, Math.max(0, (w / h - 0.5) / 0.25)) : 0;
  const FIT_S = 1 + 0.16 * lift;
  // every screen: lift the world clear of the button band, so the buttons sit on the foreground
  // clouds and never on the book stack, the bunny or a friend's face
  const FIT_Y = -h * (portrait ? 0.15 * lift + 0.05 : 0.085);
  // ultra-wide screens: the stage slices by width there (it stops widening at 1600 units), which
  // blew the cast up past the title. Shrink the hero's world back to height-based scale; the art
  // runs from x = -400 to 2000, so the wider view still has scenery at the edges.
  const wideS = portrait ? 1 : Math.min(1, h / box.h / (w / box.w));
  const wide = wideS < 0.999 ? { transform: `scale(${wideS.toFixed(4)})`, transformOrigin: '50% 100%' } : undefined;
  const fit = { transform: `translateY(${FIT_Y.toFixed(1)}px) scale(${(FIT_S * wideS).toFixed(4)})`, transformOrigin: '50% 100%' };
  // the buttons ride the foreground clouds: placed and sized in stage units, so they land on the
  // same spot of the art (below the book stack, between the friends) on every screen size
  const k = h / box.h;
  const ctaS = portrait ? 1 : Math.min(1.1, Math.max(0.78, k / 0.9));
  const cta = {
    bottom: portrait ? 'max(1.4rem, 3.6svh)' : Math.max(16, Math.round(30 * k)),
    transform: ctaS === 1 ? undefined : `scale(${ctaS.toFixed(3)})`,
    transformOrigin: '50% 100%',
  };
  const foreFit = portrait ? { transform: `translateY(${(-h * 0.035 * lift).toFixed(1)}px) scale(${(1.2 + 0.45 * lift).toFixed(3)})`, transformOrigin: '50% 100%' } : wide;

  useLayoutEffect(() => {
    const el = root.current!;
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(el);
      const title = q('[data-title]')[0] as HTMLElement;
      const seen = (() => {
        try {
          return localStorage.getItem(INTRO_KEY) === '1';
        } catch {
          return false;
        }
      })();

      /* ── entrance ── */
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: EASE.out },
        onComplete: () => {
          setIntroDone(true);
          try {
            localStorage.setItem(INTRO_KEY, '1');
          } catch {
            /* private mode */
          }
        },
      });
      const reveal = titleReveal(title);
      arcTitle(title, 9);
      // the window opens as an iris from the loader's disc, past the screen edges…
      const open = frame.open;
      // the dome opens first; shoulders, wings and the base bloom out of it
      tl.fromTo(open, { 0: 0 }, { 0: 1, duration: 0.8, ease: 'power3.inOut' }, 0)
        .fromTo(open, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 }, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, duration: 0.7, ease: 'power2.out' }, 0.3)
        .fromTo(frame, { intro: 0 }, { intro: 1.05, duration: 0.95, ease: 'power3.inOut' }, 0)
        // …then the camera pulls back and the frame springs into its cloud shape
        .to(frame, { intro: 0, duration: 1.5, ease: 'elastic.out(0.55, 0.62)' }, 0.95)
        .fromTo(q('[data-cam]'), { scale: 1.38, yPercent: 6 }, { scale: 1, yPercent: 0, duration: 1.9, ease: 'expo.out', transformOrigin: '50% 58%' }, 0.2)
        .from(q('[data-in="sky"]'), { yPercent: -6, duration: 2, ease: 'expo.out' }, 0.5)
        .from(q('[data-burst]'), { scale: 0.2, rotate: -40, transformOrigin: '50% 50%', autoAlpha: 0, duration: 1.8, ease: 'expo.out' }, 0.7)
        .from(q('[data-bank]'), { x: (i) => (i % 2 ? 340 : -340), autoAlpha: 0, duration: 1.9, ease: 'expo.out', stagger: 0.06 }, 0.75)
        // the books drop and stack with a squash, bottom first
        .from(q('[data-book]'), { y: -1150, duration: 0.6, ease: 'power3.in', stagger: 0.16 }, 0.9)
        .fromTo(q('[data-book]'), { scaleY: 0.72, scaleX: 1.12 }, { scaleY: 1, scaleX: 1, transformOrigin: '50% 100%', duration: 0.9, ease: EASE.settle, stagger: 0.16, immediateRender: false }, 1.5)
        // the panda pops up on top: anticipation squash, stretch, settle
        .from(q('[data-star]'), { y: 70, scaleY: 0.2, scaleX: 1.5, transformOrigin: '50% 100%', autoAlpha: 0, duration: 1.1, ease: EASE.settle }, 2.0)
        // friends slide in from the sides with a hop
        .from(q('[data-side="l"]'), { x: -420, rotate: -10, transformOrigin: '50% 100%', duration: 1.2, ease: 'back.out(1.5)' }, 1.35)
        .from(q('[data-side="r"]'), { x: 420, rotate: 10, transformOrigin: '50% 100%', duration: 1.2, ease: 'back.out(1.5)' }, 1.45)
        .from(q('[data-pet]'), { scale: 0, transformOrigin: '50% 100%', duration: 0.8, ease: EASE.pop }, 2.15)
        .add(reveal, 1.55)
        // the foreground clouds roll in from below
        .from(q('[data-puff]'), { yPercent: 70, duration: 1.5, ease: 'expo.out', stagger: { each: 0.05, from: 'edges' } }, 1.55)
        .from(q('[data-sub]'), { y: 18, autoAlpha: 0, duration: 0.7 }, 2.2)
        .from(q('[data-cta]'), { y: 26, scale: 0.7, autoAlpha: 0, duration: 1, ease: EASE.land, stagger: 0.08 }, 2.3)
        .from(q('[data-seal]'), { scale: 0, rotate: -200, duration: 1.3, ease: 'back.out(1.6)' }, 2.25)
        .from(q('[data-cue]'), { autoAlpha: 0, y: 10, duration: 0.6 }, 2.6);
      intro.current = tl;

      if (reduced || seen) {
        tl.progress(1);
      } else {
        const ff = () => tl.progress() < 1 && tl.timeScale(5);
        const opts = { once: true, passive: true } as const;
        window.addEventListener('wheel', ff, opts);
        window.addEventListener('touchmove', ff, opts);
        window.addEventListener('keydown', ff, opts);
      }

      /* ── ambient: the paper plane loops through the sky ── */
      if (!reduced) {
        gsap.fromTo(
          q('[data-plane-fly]'),
          { opacity: 1 },
          { motionPath: { path: PLANE_PATH, autoRotate: true }, duration: 13, ease: 'sine.inOut', repeat: -1, repeatDelay: 5, delay: 3 },
        );
      }

      /* ── leaving: the window opens, the camera pushes in, clouds rise ── */
      sky.sun[2] = 1;
      sky.dirty = true;
      if (!reduced) {
        const out = gsap.timeline({ defaults: { ease: 'none' } });
        out
          .fromTo(frame, { exit: 0 }, { exit: 1.25, duration: 0.55, ease: 'power2.in', immediateRender: false }, 0)
          .to(q('[data-world]'), { scale: 1.3, transformOrigin: '50% 62%', duration: 1 }, 0)
          .to(q('[data-out="chars"]'), { yPercent: 14, duration: 1 }, 0)
          .to(q('[data-out="bankL"]'), { xPercent: -30, duration: 1 }, 0)
          .to(q('[data-out="bankR"]'), { xPercent: 30, duration: 1 }, 0)
          .to(q('[data-out="title"]'), { yPercent: -70, autoAlpha: 0, duration: 0.45 }, 0)
          .to(q('[data-out="ui"]'), { autoAlpha: 0, y: 30, duration: 0.2 }, 0)
          .to(q('[data-out="fore"]'), { yPercent: -38, scale: 1.25, transformOrigin: '50% 100%', duration: 1 }, 0.15);
        ScrollTrigger.create({
          trigger: el,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          animation: out,
          onUpdate: (st) => {
            const p = st.progress;
            // the clouds close exactly when chapter one takes over underneath
            if (p < 1) sky.veil = Math.pow(seg(p, 0.4, 0.97), 1.4);
            // the sun slips back to its place in the time-of-day arc
            sky.sun[2] = 1 - seg(p, 0.15, 0.9);
            frame.awake = p < 0.999;
          },
        });
      }
    }, el);
    return () => {
      ctx.revert();
      sky.sun[2] = 0;
      frame.awake = true;
    };
  }, [reduced]);

  // the opening plays once the loader has handed over
  useEffect(() => {
    const tl = intro.current;
    if (!ready || !tl || tl.progress() === 1 || tl.isActive()) return;
    const t = window.setTimeout(() => tl.play(), 80);
    return () => window.clearTimeout(t);
  }, [ready]);

  // keep the sun parked behind the panda, and the title's arc true, on resize
  useEffect(() => {
    sky.sun[0] = 0.5;
    const y0 = h - (900 - (burstY + 40)) * (h / box.h);
    sky.sun[1] = 1 - (h - (h - y0) * FIT_S + FIT_Y) / h;
    sky.dirty = true;
    const t = root.current?.querySelector<HTMLElement>('[data-title]');
    if (t) arcTitle(t, 9);
  }, [box.h, burstY, w, h, FIT_S, FIT_Y]);

  return (
    <Chapter ref={root} id="top" label="StudyLand" length={1.9} z={1}>
      <div data-world className="absolute inset-0">
        <div data-cam className="absolute inset-0">
          {/* sky: sunburst, cloud banks, birds, the paper plane */}
          <div data-in="sky" className="lw-plane absolute inset-0">
            <div data-fx="layer" data-depth={0.3} className="absolute inset-0" style={fit}>
              <Stage>
                <Defs />
                <Sunburst x={800} y={burstY} />
                <g data-out="bankL">
                  <g data-bank><SkyBank x={narrow ? 470 : 300} y={narrow ? 250 : 380} s={narrow ? 0.8 : 1} /></g>
                </g>
                <g data-out="bankR">
                  <g data-bank><SkyBank x={narrow ? 1130 : 1310} y={narrow ? 150 : 300} s={narrow ? 0.65 : 0.85} flip /></g>
                </g>
                <Birds y={narrow ? 60 : 190} dur={30} delay={8} s={0.8} />
                <PaperPlane />
              </Stage>
            </div>
          </div>

          {/* far: hazy hills, the windmill and the library */}
          <div className="lw-plane absolute inset-0">
            <div data-fx="layer" data-depth={0.6} className="absolute inset-0" style={fit}>
              <Stage>
                <Defs />
                <HillBand base={640} waves={[[22, 240, 0.3], [10, 90, 1.4]]} fill={PAL.farHill} shade={PAL.farHillShade} />
                <Spr name="landmark/windmill" x={300} y={ridgeY(640, [[22, 240, 0.3], [10, 90, 1.4]], 300) + 12} w={118} />
                <Spr name="town/library" x={1330} y={ridgeY(640, [[22, 240, 0.3], [10, 90, 1.4]], 1330) + 14} w={200} />
                {[160, 470, 560, 1080, 1180, 1500].map((x, i) => (
                  <Tree key={x} x={x} y={ridgeY(640, [[22, 240, 0.3], [10, 90, 1.4]], x) + 8} s={0.34} kind={i % 3 ? 'round' : 'tall'} delay={i} fx={false} />
                ))}
              </Stage>
            </div>
          </div>

          {/* the headline, lettered into the sky (in front of the hills, behind the panda) */}
          <div data-out="title" className="absolute inset-0">
            <div data-fx="layer" data-depth={1} className="pointer-events-none absolute inset-x-0 px-4 text-center" style={{ top: titleTop }}>
              <h1 data-title className="lw-title-ink lw-halo lw-hero-title mx-auto font-display" style={{ fontSize: fs }}>
                <span className="block">A world that grows{' '}</span>
                <span className="block">with your focus.</span>
              </h1>
              {portrait && (
                <p data-sub className="lw-halo mx-auto mt-5 max-w-[17rem] text-[1rem] leading-relaxed text-[#303832] sm:mt-3 sm:max-w-none">
                  Study alongside friends and build a space of your own.
                </p>
              )}
            </div>
          </div>

          {/* mid: the meadow with two little homes */}
          <div className="lw-plane absolute inset-0">
            <div data-fx="layer" data-depth={1.3} className="absolute inset-0" style={fit}>
              <Stage>
                <Defs />
                <HillBand base={748} waves={MID} fill={PAL.midHill} shade={PAL.midHillShade} lip={PAL.grassLight} />
                <Spr name="home/cottage-rose" x={narrow ? 560 : 420} y={ridgeY(748, MID, 420) + 10} w={128} />
                <Spr name="home/cabin-sage" x={narrow ? 1060 : 1200} y={ridgeY(748, MID, 1200) + 10} w={128} />
                <Tree x={narrow ? 640 : 560} y={ridgeY(748, MID, 560) + 6} s={0.62} kind="blossom" delay={1} />
                <Tree x={narrow ? 975 : 1060} y={ridgeY(748, MID, 1060) + 6} s={0.58} kind="fruit" delay={2} />
                <Tree x={190} y={ridgeY(748, MID, 190) + 6} s={0.7} kind="round" delay={3} />
                <Tree x={1420} y={ridgeY(748, MID, 1420) + 6} s={0.66} kind="tall" delay={4} />
                <Fence x={1240} y={ridgeY(748, MID, 1240) + 16} n={3} s={0.7} />
              </Stage>
            </div>
          </div>

          {/* the star of the show: the panda on a stack of books */}
          <div data-out="chars" className="absolute inset-0">
            <div className="lw-plane absolute inset-0">
              <div data-fx="layer" data-depth={1.9} className="absolute inset-0" style={fit}>
                <Stage label="StudyLand's panda waving from the top of a stack of giant books, with a friend and the llama cheering on either side, in a sunny valley.">
                  <Defs />
                  <HillBand base={836} waves={NEAR} fill={PAL.nearHill} shade={PAL.nearHillShade} lip={PAL.grassLight} />
                  {[560, 640, 960, 1040].map((x, i) => (
                    <Flower key={x} x={x} y={ridgeY(836, NEAR, x) + 4} s={1.3} kind={(['daisy', 'tulip', 'puff', 'bell'] as const)[i]} color={[PAL.pink, PAL.coral, PAL.gold, PAL.lavender][i]} />
                  ))}
                  <BookStack x={800} y={836} s={narrow ? 0.9 : 1} />
                  <g data-star>
                    <PandaG x={800} y={bookTop + 4} s={narrow ? 1.05 : 1.2} mood="wave" />
                  </g>
                  <g data-pet>
                    <Pet x={narrow ? 655 : 612} y={834} s={narrow ? 3 : 3.4} kind="bunny" mood="happy" flip />
                  </g>
                </Stage>
              </div>
            </div>
            {/* the two friends, closest to camera */}
            <div className="lw-plane absolute inset-0">
              <div data-fx="layer" data-depth={2.7} className="absolute inset-0" style={fit}>
                <Stage>
                  <Defs />
                  <Bush x={narrow ? 470 : 260} y={930} s={2.2} flowers={PAL.pink} />
                  <Bush x={narrow ? 1130 : 1340} y={930} s={2.4} flowers={PAL.gold} />
                  <g data-side="l">
                    <Kid x={kidX} y={938} s={narrow ? 3.4 : 3.9} cfg={FRIENDS.you} pose="cheer" facing="right" />
                  </g>
                  <g data-side="r">
                    <LlamaG x={llamaX} y={940} s={narrow ? 0.95 : 1.1} mood="cheer" flip />
                  </g>
                  <Butterfly x={narrow ? 700 : 620} y={600} color={PAL.gold} />
                  <Butterfly x={narrow ? 930 : 1010} y={560} color={PAL.pink} path="b" delay={3} />
                </Stage>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* the paper mat with the cloud window */}
      <div className="pointer-events-none absolute inset-0 z-[5]">
        <HeroFrame reduced={reduced} touch={touch} />
      </div>

      {/* foreground: clouds spilling over the frame, in front of everything */}
      <div data-out="fore" className="lw-plane pointer-events-none absolute inset-0 z-[6]">
        <div data-fx="layer" data-depth={3.6} className="absolute inset-0" style={foreFit}>
          <Stage>
            <Defs />
            {[
              [-300, 862, 1.15],
              [70, 880, 1],
              [1530, 880, 1],
              [1900, 862, 1.15],
            ].map(([x, y, s], i) => (
              <g key={`b${i}`} data-puff>
                <Puff x={x} y={y} s={s} bumps={[[150, 70], [190, 104], [150, 80]]} />
              </g>
            ))}
            {[
              [-120, 920, 1.1, PAL.pink],
              [330, 936, 0.95, '#fff'],
              [800, 940, 1.3, '#ffd9e7'],
              [1270, 936, 0.95, '#fff'],
              [1720, 920, 1.1, PAL.pink],
            ].map(([x, y, s, c], i) => (
              <g key={`f${i}`} data-puff>
                <Puff
                  x={x as number}
                  y={y as number}
                  s={s as number}
                  bumps={[[130, 64], [170, 96], [190, 112], [150, 78]]}
                  tone={c === PAL.pink ? '#efdde0' : (c as string)}
                  shade={c === '#fff' ? '#dcecf7' : '#f7a9c7'}
                />
              </g>
            ))}
            {[60, 250, 1350, 1540].map((x) => (
              <g key={x} data-puff>
                <Tuft x={x} y={905} s={1.8} c="#2f7f2a" />
              </g>
            ))}
          </Stage>
        </div>
      </div>

      {/* the seal on the dome's shoulder */}
      <div data-out="ui" className="absolute inset-0 z-[7]" style={{ pointerEvents: 'none' }}>
        <div
          data-seal
          className="pointer-events-auto absolute"
          style={{
            width: portrait ? 62 : Math.round(Math.max(96, dome.r * 0.3)),
            height: portrait ? 62 : Math.round(Math.max(96, dome.r * 0.3)),
            // on the dome's shoulder everywhere, clear of the title and the words under it
            left: portrait ? w - 62 - 10 : dome.x + dome.r * 0.74,
            top: portrait ? Math.max(76, dome.y - dome.r * 1.02) : dome.y - dome.r * 0.86,
          }}
        >
          <Seal className="h-full w-full" />
        </div>

        {/* the promise, printed on the paper beside the window (phones: above the button); anchored by
            its last line so a longer wrap grows upward, clear of the cloud shoulder below it */}
        {topSub && (
          <p
            data-sub
            className="lw-halo pointer-events-none absolute inset-x-0 mx-auto max-w-[24rem] px-5 text-center text-[1rem] leading-relaxed text-[#303832]"
            style={{ bottom: h - (dome.y - dome.r) + 14 }}
          >
            Study alongside friends, build your own space and turn everyday focus sessions into something meaningful.
          </p>
        )}
        {sideSub && (
          <p
            data-sub
            className="lw-halo pointer-events-none absolute leading-relaxed text-[#303832]"
            style={{ left: Math.max(24, w * 0.035), bottom: h - (dome.y - dome.r * 0.36), width: Math.min(300, sideW), fontSize: sideW < 200 ? '0.95rem' : 'clamp(1rem, 1.15vw, 1.125rem)' }}
          >
            Study alongside friends, build your own space and turn everyday focus sessions into something meaningful.
          </p>
        )}
        <div className="pointer-events-none absolute inset-x-0 flex flex-col items-center px-5 text-center" style={cta}>
          {!portrait && !sideSub && !topSub && (
            <p data-sub className="lw-halo mb-4 max-w-[24rem] text-[1rem] leading-relaxed text-[#303832]">
              Study alongside friends, build your own space and turn everyday focus sessions into something meaningful.
            </p>
          )}
          <div className="pointer-events-auto flex items-center justify-center gap-3">
            {/* the intro animates these wrappers, never the buttons: .lw-btn has a CSS
                transform transition, and GSAP reading a mid-transition transform could
                leave a button stuck at its small "from" size */}
            <span data-cta className="flex">
              <Link to={start} className="lw-btn lw-btn-primary">
                Start studying for free
              </Link>
            </span>
            <span data-cta className="hidden sm:flex">
              <a href="#land" className="lw-btn lw-btn-ghost">
                Explore StudyLand
              </a>
            </span>
          </div>
          <a data-sub href="#land" className="lw-halo pointer-events-auto mt-3 px-3 py-1 text-[0.95rem] font-medium text-[#303832] underline underline-offset-4 sm:hidden">
            Explore StudyLand
          </a>
          <p data-sub className="lw-halo mt-1 text-[0.875rem] text-[#4f5852] sm:mt-3">
            Free forever · No credit card required
          </p>
        </div>

        {/* scroll cue, bottom left like a page corner */}
        {!reduced && (
          <a data-cue href="#land" className="lw-cue pointer-events-auto absolute bottom-6 left-6 hidden items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-[#4f5852] md:flex" aria-label="Scroll to chapter one">
            <span className="lw-cue-line" aria-hidden />
            scroll
          </a>
        )}
      </div>

      {!introDone && (
        <button
          type="button"
          onClick={() => intro.current?.progress(1)}
          className="sr-only focus:not-sr-only focus:absolute focus:bottom-6 focus:right-6 focus:z-30 focus:rounded-full focus:bg-[#fff8ec] focus:px-4 focus:py-1.5 focus:text-sm focus:font-extrabold"
        >
          Skip intro
        </button>
      )}
    </Chapter>
  );
}
