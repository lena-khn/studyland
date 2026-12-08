/**
 * Stage geometry shared by every scene.
 *
 * Each scene is drawn in one 1600 × 900 world space with the ground at the
 * bottom. Instead of letterboxing, the viewBox *adapts* to the viewport:
 * wide screens see the full panorama, tall phones see the centre 800 units and
 * gain extra sky above (where the typography lives). Art is drawn from
 * x = -400 to 2000 so nothing ever ends at the viewport edge.
 */
import { createContext, forwardRef, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { gsap, ScrollTrigger } from './motion';
import { cn } from '@/lib/utils';

/** Page-wide flags every scene needs. */
export const LandingCtx = createContext({ reduced: false, touch: false });
export const useLanding = () => useContext(LandingCtx);

export const W = 1600;
export const H = 900;

function box() {
  if (typeof window === 'undefined') return { x: 0, y: 0, w: W, h: H };
  const a = window.innerWidth / Math.max(1, window.innerHeight);
  const w = Math.max(620, Math.min(W, H * a));
  const h = Math.max(H, w / a);
  return { x: W / 2 - w / 2, y: H - h, w, h };
}

export function useStageBox() {
  const [b, setB] = useState(box);
  useEffect(() => {
    const on = () => setB(box());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return b;
}

/** Full-viewport SVG in world space. `slice` covers ultra-wide screens. */
export const Stage = forwardRef<SVGSVGElement, { children: ReactNode; className?: string; style?: CSSProperties; label?: string }>(function Stage({ children, className, style, label }, ref) {
  const b = useStageBox();
  return (
    <svg
      ref={ref}
      viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`}
      preserveAspectRatio="xMidYMax slice"
      className={cn('lw-ink absolute inset-0 h-full w-full overflow-visible', className)}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {children}
    </svg>
  );
});

/**
 * A scroll chapter: a tall section with a sticky, full-viewport stage.
 * `length` is the scroll distance in viewport heights. `overlap` pulls the
 * section up under the previous one so a mask transition can grow over the
 * previous scene's last frame instead of a hard cut.
 */
export const Chapter = forwardRef<HTMLElement, { id: string; length: number; overlap?: boolean; z: number; children: ReactNode; className?: string; label: string; stageClass?: string }>(function Chapter({ id, length, overlap, z, children, className, label, stageClass }, ref) {
  const { reduced } = useLanding();
  // reduced motion: no scroll choreography, every chapter is one still frame
  const len = reduced ? 1 : length;
  const stage = useRef<HTMLDivElement>(null);
  // an overlapping chapter's stage would otherwise peek in under the previous
  // scene; it stays hidden until its own scroll range begins
  useLayoutEffect(() => {
    const el = stage.current;
    if (!overlap || reduced || !el) return;
    const set = (on: boolean) => el.classList.toggle('lw-pending', !on);
    const st = ScrollTrigger.create({
      trigger: el.parentElement,
      start: 'top top',
      onEnter: () => set(true),
      onLeaveBack: () => set(false),
      onRefresh: (self) => set(self.scroll() >= self.start),
    });
    set(st.scroll() >= st.start);
    return () => {
      st.kill();
      el.classList.remove('lw-pending');
    };
  }, [overlap, reduced]);
  return (
    <section
      ref={ref}
      id={id}
      aria-label={label}
      className={cn('sl-chapter relative', className)}
      style={{ height: `${len * 100}lvh`, zIndex: z, marginTop: overlap && !reduced ? '-100lvh' : undefined }}
    >
      <div ref={stage} className={cn('sticky top-0 h-[100lvh] w-full overflow-hidden', stageClass)}>{children}</div>
    </section>
  );
});

/**
 * Build a scroll-scrubbed timeline for a chapter. The timeline's duration is
 * normalised to 1 so positions read as "fraction of the chapter scrolled".
 * Scrubbing is two-way by construction: scrolling back un-builds the scene.
 * Reduced motion jumps straight to the finished frame.
 */
export function useChapterTimeline(ref: RefObject<HTMLElement | null>, build: (tl: gsap.core.Timeline, q: (sel: string) => Element[]) => void, opts: { scrub?: number; onUpdate?: (p: number) => void } = {}) {
  const { reduced } = useLanding();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(el);
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'none', duration: 0.1 } });
      build(tl, q);
      // pad to exactly 1 so positions are fractions of the scroll
      if (tl.duration() < 1) tl.to({}, { duration: 1 - tl.duration() });
      if (reduced) {
        tl.progress(1);
        opts.onUpdate?.(1);
        return;
      }
      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: 'bottom bottom',
        scrub: opts.scrub ?? 0.8,
        animation: tl,
        onUpdate: opts.onUpdate ? (st) => opts.onUpdate!(st.progress) : undefined,
      });
    }, el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);
}
