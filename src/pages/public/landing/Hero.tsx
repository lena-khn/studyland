/**
 * Opening + hero: "Study. Build. Belong."
 *
 * Opening (curiosity): a lone panda beside a patch of grass; a sprout pushes
 * up with squash & stretch, two flowers pop, then an iris mask opens from the
 * patch to reveal the whole valley while the clouds part. Layers settle with a
 * camera ease, characters pop in with anticipation, and the title springs up
 * letter by letter. No fake loading: it starts as soon as the page mounts and
 * any scroll / key / tap fast-forwards it. Returning visitors skip it.
 *
 * Hero (wonder): a living poster in five parallax planes. Leaving it, the
 * camera pushes into the sky and flies through a WebGL cloud veil into
 * chapter one.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap, DUR, EASE, STAGGER, titleReveal, ScrollTrigger, seg } from './motion';
import { sky } from './SkyGL';
import { assetsReady } from './preload';
import { Chapter, Stage, useLanding, useStageBox } from './stage';
import { Birds, Bush, Butterfly, Cloud, Defs, Fence, Flower, HillBand, Kid, LlamaG, PAL, PandaG, Spr, Tree, Tuft, FRIENDS, ridgeY } from './art';

const INTRO_KEY = 'sl-landing-intro-seen';

/* the river: one path, reused for water, shine and flow lines */
const RIVER = 'M1010 560 C 960 600, 1080 630, 1020 668 C 950 712, 860 730, 900 790 C 940 850, 1120 880, 1100 960';
const NEAR: [number, number, number][] = [[26, 230, 0.6], [12, 90, 2.2]];

function Smoke({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={0.85}>
      {[0, 1.5, 3].map((d) => (
        <circle key={d} r={7} fill="#fff" className="lw-smoke" style={{ animationDelay: `${-d}s` }} />
      ))}
    </g>
  );
}

export function Hero({ start }: { start: string }) {
  const { reduced, touch } = useLanding();
  const root = useRef<HTMLElement>(null);
  const [introDone, setIntroDone] = useState(reduced);
  // phones see the centre of the valley: bring the reader and the panda inward
  const narrow = useStageBox().w < 1000;
  const readerX = narrow ? 560 : 330;
  const pandaX = narrow ? 1020 : 1320;

  useLayoutEffect(() => {
    const el = root.current!;
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(el);
      const seen = (() => {
        try {
          return localStorage.getItem(INTRO_KEY) === '1';
        } catch {
          return false;
        }
      })();

      /* ── opening timeline ── */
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
      const title = q('[data-title]')[0] as HTMLElement;
      tl.set(q('[data-world]'), { clipPath: 'circle(0% at 50% 62%)' })
        .from(q('[data-patch]'), { scale: 0, transformOrigin: '50% 80%', duration: DUR.base, ease: EASE.pop }, 0.15)
        .from(q('[data-ipanda]'), { y: 60, scaleY: 0.6, scaleX: 1.2, transformOrigin: '50% 100%', duration: DUR.long, ease: EASE.settle }, 0.35)
        .from(q('[data-sprout]'), { scaleY: 0, transformOrigin: '50% 100%', duration: DUR.long, ease: EASE.settle }, 0.85)
        .from(q('[data-ibloom]'), { scale: 0, rotate: -90, transformOrigin: '50% 50%', duration: DUR.base, ease: EASE.pop, stagger: STAGGER.scene }, 1.15)
        // the iris opens from the patch
        .to(q('[data-world]'), { clipPath: 'circle(150% at 50% 62%)', duration: 1.5, ease: 'power2.inOut' }, 1.7)
        .to(q('[data-intro]'), { scale: 1.6, autoAlpha: 0, duration: 0.9, ease: EASE.in }, 1.75)
        // camera settles: deep layers travel less
        .from(q('[data-plane="far"]'), { y: 40, duration: DUR.scene, ease: 'expo.out' }, 1.8)
        .from(q('[data-plane="mid"]'), { y: 90, duration: DUR.scene, ease: 'expo.out' }, 1.8)
        .from(q('[data-plane="near"]'), { y: 170, duration: DUR.scene, ease: 'expo.out' }, 1.85)
        .from(q('[data-plane="fore"]'), { y: 260, duration: DUR.scene, ease: 'expo.out' }, 1.9)
        // clouds part from the centre
        .from(q('[data-cloud]'), { x: (i) => (i % 2 ? -260 : 260), opacity: 0, duration: 2.2, ease: 'expo.out', stagger: 0.05 }, 1.8)
        // characters pop up with anticipation
        .from(q('[data-pop]'), { scaleY: 0, scaleX: 1.3, transformOrigin: '50% 100%', duration: DUR.long, ease: EASE.settle, stagger: 0.12 }, 2.3)
        .add(titleReveal(title), 2.35)
        .from(q('[data-sub]'), { y: 24, autoAlpha: 0, duration: DUR.base }, 2.9)
        .from(q('[data-cta]'), { y: 30, scale: 0.7, autoAlpha: 0, duration: DUR.long, ease: EASE.land, stagger: 0.1 }, 3.0)
        .from(q('[data-skip]'), { autoAlpha: 0, duration: 0.3 }, 0.6);

      if (reduced || seen) {
        tl.progress(1);
      } else {
        // the opening starts the moment the loader hands over
        assetsReady.then(() => window.setTimeout(() => tl.play(), 250));
        const ff = () => tl.progress() < 1 && tl.timeScale(6);
        const opts = { once: true, passive: true } as const;
        window.addEventListener('wheel', ff, opts);
        window.addEventListener('touchmove', ff, opts);
        window.addEventListener('keydown', ff, opts);
        el.querySelector('[data-skip]')?.addEventListener('click', () => tl.progress(1));
      }

      /* ── leaving the hero: push into the sky, through the clouds ── */
      if (!reduced) {
        const out = gsap.timeline({ defaults: { ease: EASE.scrub } });
        out
          .to(q('[data-plane="fore"]'), { yPercent: 38, scale: 1.25, transformOrigin: '50% 100%' }, 0)
          .to(q('[data-plane="near"]'), { yPercent: 24, scale: 1.15, transformOrigin: '50% 100%' }, 0)
          .to(q('[data-plane="mid"]'), { yPercent: 12, scale: 1.07, transformOrigin: '50% 100%' }, 0)
          .to(q('[data-plane="far"]'), { yPercent: 5 }, 0)
          .to(q('[data-copy]'), { yPercent: -60, autoAlpha: 0 }, 0)
          .to(q('[data-skyclouds]'), { y: 260, scale: 1.4, transformOrigin: '50% 30%' }, 0);
        ScrollTrigger.create({
          trigger: el,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          animation: out,
          onUpdate: (st) => {
            // clouds thicken as we rise; fully closed exactly when chapter one
            // (which overlaps this one) takes over the stage underneath
            if (st.progress < 1) sky.veil = Math.pow(seg(st.progress, 0.35, 0.97), 1.4);
          },
        });
      }
    }, el);
    return () => ctx.revert();
  }, [reduced]);

  return (
    <Chapter ref={root} id="top" label="StudyLand" length={1.8} z={1}>
      {/* the world, revealed through the iris */}
      <div data-world className="absolute inset-0">
        {/* each parallax plane is its own SVG on its own GPU layer: moving it never repaints the others */}
        <div data-skyclouds className="lw-plane absolute inset-0">
          <Stage>
            <Defs />
            <g data-cloud><Cloud x={180} y={190} s={1.1} dur={44} /></g>
            <g data-cloud><Cloud x={1380} y={150} s={1.3} dur={52} delay={10} /></g>
            <g data-cloud><Cloud x={640} y={110} s={0.7} dur={36} delay={4} /></g>
            <g data-cloud><Cloud x={1060} y={300} s={0.55} dur={30} delay={20} /></g>
            <g data-cloud><Cloud x={-120} y={360} s={0.8} dur={40} delay={8} /></g>
            <g data-cloud><Cloud x={1780} y={340} s={0.9} dur={46} delay={14} /></g>
            <Birds y={250} dur={30} />
            <Birds y={180} dur={38} delay={17} s={0.7} />
          </Stage>
        </div>

          {/* far: hazy hills, windmill, distant trees */}
        <div data-plane="far" className="lw-plane absolute inset-0">
          <div data-fx="layer" data-depth={0.25} className="absolute inset-0">
            <Stage>
              <Defs />
              <HillBand base={565} waves={[[30, 240, 0.3], [14, 90, 1.4]]} fill={PAL.farHill} shade={PAL.farHillShade} />
              <Spr name="landmark/windmill" x={1330} y={ridgeY(565, [[30, 240, 0.3], [14, 90, 1.4]], 1330) + 14} w={120} />
              {[160, 230, 520, 600, 1480, 1540].map((x, i) => (
                <Tree key={x} x={x} y={ridgeY(565, [[30, 240, 0.3], [14, 90, 1.4]], x) + 10} s={0.32} kind={i % 3 ? 'round' : 'tall'} delay={i} fx={false} />
              ))}
            </Stage>
          </div>
        </div>

          {/* mid: the village and the river's source */}
        <div data-plane="mid" className="lw-plane absolute inset-0">
          <div data-fx="layer" data-depth={0.55} className="absolute inset-0">
            <Stage>
              <Defs />
              <HillBand base={660} waves={[[34, 300, 2.1], [12, 120, 0.2]]} fill={PAL.midHill} shade={PAL.midHillShade} lip={PAL.grassLight} />
              <path d={RIVER} fill="none" stroke={PAL.waterDeep} strokeWidth={70} strokeLinecap="round" opacity={0.35} />
              <path d={RIVER} fill="none" stroke="url(#lw-river)" strokeWidth={58} strokeLinecap="round" />
              <path d={RIVER} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" className="lw-flow" opacity={0.75} />
              <path d={RIVER} fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" className="lw-flow" style={{ animationDelay: '-1.4s', translate: '14px 6px' }} opacity={0.5} />
              <Spr name="home/cottage-rose" x={620} y={668} w={150} />
              <Smoke x={608} y={540} />
              <Spr name="home/cabin-sage" x={1210} y={664} w={150} />
              <Smoke x={1214} y={548} />
              <Spr name="home/twostory-sky" x={330} y={660} w={160} />
              <Spr name="town/library" x={1470} y={676} w={230} />
              <Tree x={470} y={662} s={0.6} kind="fruit" delay={1} />
              <Tree x={760} y={664} s={0.55} kind="blossom" delay={2} />
              <Tree x={1330} y={668} s={0.62} kind="tall" delay={3} />
              <Fence x={680} y={676} n={3} s={0.8} />
              <Kid x={760} y={682} s={1.1} cfg={FRIENDS.mina} pose="garden" look={false} />
              <LlamaG x={1090} y={690} s={0.22} mood="walk" />
            </Stage>
          </div>
        </div>

          {/* near: the meadow we stand on */}
        <div data-plane="near" className="lw-plane absolute inset-0">
          <div data-fx="layer" data-depth={1} className="absolute inset-0">
            <Stage label="A sunny StudyLand valley: little houses, a river, friends reading and a panda waving.">
              <Defs />
              <HillBand base={772} waves={NEAR} fill={PAL.nearHill} shade={PAL.nearHillShade} lip={PAL.grassLight} />
              <Tree x={230} y={ridgeY(772, NEAR, 230) + 6} s={1.25} kind="round" delay={0.5} />
              <Tree x={1420} y={ridgeY(772, NEAR, 1420) + 8} s={1.05} kind="blossom" delay={2.4} />
              <g data-pop>
                <Kid x={readerX} y={ridgeY(772, NEAR, readerX) + 12} s={2.3} cfg={FRIENDS.you} pose="read" facing="right" />
              </g>
              <Bush x={130} y={ridgeY(772, NEAR, 130) + 14} s={1.2} flowers={PAL.pink} />
              <Bush x={1560} y={ridgeY(772, NEAR, 1560) + 16} s={1.3} flowers={PAL.gold} />
              <g data-pop>
                <Kid x={1290} y={ridgeY(772, NEAR, 1290) + 14} s={2} cfg={FRIENDS.theo} pose="wave" facing="left" />
              </g>
            </Stage>
          </div>
        </div>

          {/* foreground: flowers you can brush, the panda guide */}
        <div data-plane="fore" className="lw-plane absolute inset-0">
          <div data-fx="layer" data-depth={1.7} className="absolute inset-0">
            <Stage>
              <Defs />
              <path d={`M-500 1100 L-500 ${880} C 100 845, 500 870, 800 880 C 1100 890, 1500 850, 2100 880 L2100 1100 Z`} fill={PAL.deep} />
              <path d={`M-500 ${880} C 100 845, 500 870, 800 880 C 1100 890, 1500 850, 2100 880`} fill="none" stroke={PAL.nearHill} strokeWidth={6} opacity={0.6} />
              {[40, 120, 200, 470, 560, 640, 980, 1060, 1160, 1500, 1580].map((x, i) => (
                <Flower key={x} x={x} y={880 - (i % 3) * 4} s={1.5 + (i % 2) * 0.3} kind={(['daisy', 'tulip', 'puff', 'bell'] as const)[i % 4]} color={[PAL.pink, PAL.coral, PAL.gold, PAL.lavender, '#fff'][i % 5]} />
              ))}
              {[80, 300, 520, 760, 1020, 1240, 1460].map((x) => <Tuft key={x} x={x} y={884} s={1.6} c="#2f7f2a" />)}
              <g data-pop>
                <PandaG x={pandaX} y={884} s={narrow ? 0.5 : 0.62} mood="wave" />
              </g>
              <Butterfly x={420} y={720} color={PAL.gold} />
              <Butterfly x={1150} y={640} color={PAL.pink} path="b" delay={3} />
              <Butterfly x={880} y={780} color="#fff" delay={6} s={0.8} />
            </Stage>
          </div>
        </div>
      </div>

      {/* typography sits in the sky, part of the poster */}
      <div data-copy className="pointer-events-none absolute inset-x-0 top-[13svh] z-10 px-5 text-center md:top-[15svh]">
        <h1 data-title className="lw-title mx-auto max-w-5xl font-display text-[clamp(3.2rem,9.4vw,8.6rem)] font-semibold leading-[0.95] tracking-[-0.025em]">
          Study. Build. <span className="lw-title-gold">Belong.</span>
        </h1>
        <p data-sub className="lw-halo mx-auto mt-5 max-w-xl text-[clamp(1.05rem,1.6vw,1.3rem)] font-bold leading-snug text-[#2c4636]">
          Turn your study time into a little world of your own.
        </p>
        <div className="pointer-events-auto mt-7 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link data-cta to={start} className="lw-btn lw-btn-primary lw-btn-glow">
            Start Your Journey
          </Link>
          <a data-cta href="#land" className="lw-btn lw-btn-ghost">
            Explore StudyLand
          </a>
        </div>
      </div>

      {/* opening: one panda, one patch of grass */}
      {!introDone && (
        <div data-intro className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-[#fff6ee]" aria-hidden>
          <svg viewBox="-185 -245 370 370" overflow="visible" className="lw-ink w-[min(70vw,360px)]">
            <circle data-patch cx={0} cy={-60} r={156} fill="#bfe8fb" />
            <clipPath id="lw-introclip"><circle cx={0} cy={-60} r={152} /></clipPath>
            <g clipPath="url(#lw-introclip)">
              <g data-patch><rect x={-170} y={4} width={340} height={120} fill="#5fbb45" /></g>
            <g data-patch>
              <ellipse cx={0} cy={12} rx={130} ry={26} fill="#4ea83a" />
              <ellipse cx={0} cy={4} rx={124} ry={22} fill={PAL.nearHill} />
              <ellipse cx={-30} cy={-2} rx={60} ry={8} fill={PAL.grassLight} opacity={0.6} />
            </g>
            <g data-sprout>
              <path d="M30 6 C30 -14 26 -28 32 -44" stroke="#3f9e3a" strokeWidth={5} strokeLinecap="round" fill="none" />
              <path d="M31 -26 c-14 -2 -22 -12 -22 -20 c12 0 20 8 22 20z M32 -34 c12 -6 22 -4 26 2 c-8 8 -20 8 -26 -2z" fill="#6cc94f" />
            </g>
            <g data-ibloom><Flower x={70} y={8} s={1.2} kind="daisy" color={PAL.pink} /></g>
            <g data-ibloom><Flower x={92} y={10} s={0.9} kind="puff" color={PAL.gold} /></g>
            <g data-ipanda><PandaG x={-48} y={10} s={0.42} mood="wave" /></g>
                      </g>
            <circle data-patch cx={0} cy={-60} r={158} fill="none" stroke="#1d2a24" strokeWidth={14} />
          </svg>
        </div>
      )}
      {!introDone && (
        <button data-skip className="lw-paper absolute bottom-6 right-6 z-30 rounded-full px-4 py-1.5 text-sm font-extrabold text-[#1d2a24]">
          Skip intro
        </button>
      )}
      {!touch && introDone && !reduced && (
        <p className="lw-paper pointer-events-none absolute bottom-5 left-1/2 hidden sm:block z-10 -translate-x-1/2 rounded-full px-3 py-0.5 text-xs font-extrabold text-[#1d2a24]">
          Scroll to explore · poke anything that moves
        </p>
      )}
    </Chapter>
  );
}
