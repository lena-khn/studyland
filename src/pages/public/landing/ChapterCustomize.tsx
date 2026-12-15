/**
 * Chapter four: "A world as unique as you." (creativity)
 *
 * Transition in: the landscape crest rises over the building site like the
 * next page of a picture book (organic wipe, no hard section edge).
 *
 * A collectible-toy diorama rather than a form: the avatar stands on a round
 * ink-ringed turntable (Ponpon's circle motif) next to a little cottage. Every
 * pick springs the toy (squash → stretch → settle), it cheers with a happy
 * face for a beat, and sparkles pop. Purely local state: nothing here touches
 * the visitor's real avatar or save.
 */
import { useId, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { Avatar, Companion, DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { Llama, Panda } from '@/world/mascots';
import { cn } from '@/lib/utils';
import { EASE, gsap, ScrollTrigger, STAGGER } from './motion';
import { useLanding } from './stage';
import { PAL, Sparkle } from './art';
import { mix } from '@/assets/lofi/kit';
import { Eyebrow } from './Eyebrow';

type Pet = 'panda' | 'llama' | CompanionKind;
const HAIR: Array<[AvatarConfig['hair'], string]> = [['bob', '#5b4036'], ['buns', '#9d86d6'], ['curly', '#2f2626'], ['puffs', '#c98b5a'], ['long', '#e98aa9']];
const OUTFIT: Array<[AvatarConfig['outfit'], string]> = [['hoodie', '#ffd86b'], ['overalls', '#9ed8f7'], ['dress', '#f5b9cc'], ['sweater', '#8fd18a'], ['cardigan', '#c6b3f2']];
const EXTRA: Array<[string, Partial<AvatarConfig>]> = [
  ['none', { hat: 'none', glasses: 'none', accessory: 'none' }],
  ['beanie', { hat: 'beanie', hatColor: '#f4735d', glasses: 'none', accessory: 'none' }],
  ['sunhat', { hat: 'sunhat', hatColor: '#ffe5a3', glasses: 'none', accessory: 'none' }],
  ['glasses', { hat: 'none', glasses: 'round', accessory: 'none' }],
  ['headphones', { hat: 'none', glasses: 'none', accessory: 'headphones' }],
];
const PETS: Pet[] = ['panda', 'llama', 'cat', 'bunny', 'fox'];
const ROOFS = ['#ff8aa8', '#7fb6f0', '#6cc94f', '#ffc93c', '#b49cf6'];
const FURN = ['lamp', 'plant', 'books'] as const;
type Furn = (typeof FURN)[number];

function Chip({ on, onClick, label, children, size = 64 }: { on: boolean; onClick: () => void; label: string; children: ReactNode; size?: number }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={onClick} className="lw-chip overflow-hidden" style={{ width: size, height: size }}>
      {children}
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset data-group className="min-w-0">
      <legend className="mb-2.5 font-display text-sm font-semibold uppercase tracking-[0.16em] text-[#303832]/75">{title}</legend>
      <div className="flex flex-wrap gap-2.5">{children}</div>
    </fieldset>
  );
}

function PetArt({ pet, mood }: { pet: Pet; mood: 'idle' | 'cheer' }) {
  if (pet === 'panda') return <g transform="scale(0.36)"><Panda mood={mood === 'cheer' ? 'happy' : 'wave'} bush={false} sparks={false} /></g>;
  if (pet === 'llama') return <g transform="scale(0.32)"><Llama mood={mood === 'cheer' ? 'cheer' : 'idle'} sparks={false} /></g>;
  return <g transform="scale(2.2)"><Companion kind={pet} mood={mood === 'cheer' ? 'cheer' : 'happy'} /></g>;
}

/** The preview home, drawn like the island's homes: a three-quarter timber cottage, gable to the front. */
function Cottage({ roof, furn }: { roof: string; furn: Furn }) {
  const id = useId();
  const ink = (c: string) => mix(c, '#2a2140', 0.55);
  const wall = '#f3e6d3';
  const side = '#e3d0b6';
  const beam = '#b98d6c';
  const fillT = { transition: 'fill .5s ease, stroke .5s ease' };
  const roofDark = mix(roof, '#2a2140', 0.18);
  const line = { strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <g>
      <ellipse cx={8} cy={2} rx={128} ry={16} fill="#3c2f5c" opacity={0.14} />
      {/* side wall, receding to the right */}
      <path d="M10 0 L112 -32 L112 -146 L10 -116Z" fill={side} stroke={ink(side)} {...line} />
      <path d="M10 -116 L112 -146 L112 -120 L10 -92Z" fill="#3c2f5c" opacity={0.12} />
      {/* side window and door */}
      <path d="M28 -66 L48 -72 L48 -100 L28 -94Z" fill="#fde7c4" stroke={ink(beam)} {...line} />
      <path d="M38 -97 L38 -69" stroke={ink(beam)} strokeWidth={2} />
      <path data-roof d="M66 -12 L94 -21 L94 -70 C94 -82 66 -74 66 -62Z" fill={roof} stroke={ink(roof)} style={fillT} {...line} />
      <circle cx={88} cy={-40} r={2.6} fill="#e9b072" />
      {/* front gable face */}
      <path d="M-104 0 L10 0 L10 -116 L-47 -190 L-104 -116Z" fill={wall} stroke={ink(wall)} {...line} />
      <path d="M-47 -190 L10 -116 L10 0 L-10 0 L-10 -112 L-47 -160Z" fill="#3c2f5c" opacity={0.06} />
      {/* timber frame */}
      <g stroke={beam} strokeWidth={6} strokeLinecap="round" opacity={0.9}>
        <path d="M-100 -116 L6 -116 M-100 -4 L6 -4 M-100 -112 L-100 -4 M6 -112 L6 -4" />
        <path d="M-47 -184 L-47 -118 M-80 -150 L-60 -128 M-14 -150 L-34 -128" />
      </g>
      {/* round window with the chosen piece inside */}
      <clipPath id={`${id}w`}>
        <circle cx={-47} cy={-62} r={28} />
      </clipPath>
      <circle cx={-47} cy={-62} r={28} fill="#fde7c4" />
      <circle cx={-47} cy={-56} r={34} fill="#ffe48a" opacity={0.35} clipPath={`url(#${id}w)`} />
      <g clipPath={`url(#${id}w)`}>
        <g key={furn} data-furnpop transform="translate(-47 -38) scale(0.85)">
          {furn === 'lamp' && (
            <>
              <path d="M0 0 V-40" stroke="#6c8f7c" strokeWidth={4} />
              <path d="M-16 -36 h32 l-8 -18 h-16z" fill={PAL.gold} />
              <circle cx={0} cy={-28} r={20} fill="#ffe48a" opacity={0.45} />
            </>
          )}
          {furn === 'plant' && (
            <>
              <path d="M-10 0 l3 -16 h14 l3 16z" fill={PAL.coral} />
              <path d="M0 -16 c-6 -20 -22 -24 -24 -16 c4 10 16 14 24 16z M0 -16 c6 -22 22 -26 24 -18 c-4 10 -16 16 -24 18z" fill="#8fb07e" />
            </>
          )}
          {furn === 'books' && (
            <>
              <rect x={-20} y={-12} width={40} height={12} rx={2} fill={PAL.coral} />
              <rect x={-16} y={-24} width={34} height={12} rx={2} fill="#8fb07e" />
              <rect x={-18} y={-36} width={36} height={12} rx={2} fill={PAL.lavender} />
            </>
          )}
        </g>
      </g>
      <circle cx={-47} cy={-62} r={28} fill="none" stroke={beam} strokeWidth={7} />
      <circle cx={-47} cy={-62} r={32} fill="none" stroke={ink(beam)} strokeWidth={2} />
      <path d="M-47 -90 V-34 M-75 -62 H-19" stroke={beam} strokeWidth={3} />
      {/* window box */}
      <path d="M-80 -30 L-14 -30 L-18 -18 L-76 -18Z" fill={beam} stroke={ink(beam)} {...line} />
      {[-70, -58, -46, -34, -22].map((x, i) => (
        <circle key={x} cx={x} cy={-33} r={5} fill={i % 2 ? '#e7b4b8' : '#f4eee8'} stroke={ink(i % 2 ? '#e7b4b8' : '#f4eee8')} strokeWidth={1.6} />
      ))}
      {/* roof: the long plane running back, then the front verge */}
      <path data-roof d="M-47 -196 L58 -230 L124 -140 L18 -108Z" fill={roof} stroke={ink(roof)} style={fillT} {...line} />
      <g stroke={ink(roof)} strokeWidth={2} opacity={0.45}>
        <path d="M-30 -174 L74 -207 M-14 -152 L90 -184 M2 -130 L106 -162" />
      </g>
      <path d="M-47 -196 L58 -230 L66 -219 L-38 -184Z" fill="#fff1d6" opacity={0.3} />
      <path data-roof d="M-116 -108 L-47 -200 L22 -108 L12 -104 L-47 -182 L-106 -104Z" fill={roofDark} stroke={ink(roof)} style={fillT} {...line} />
      {/* chimney */}
      <path d="M74 -214 L74 -248 L92 -254 L92 -206" fill="#d9a27e" stroke={ink('#d9a27e')} {...line} />
      <path d="M71 -248 L92 -255 L96 -250 L75 -243Z" fill="#c98e6e" stroke={ink('#c98e6e')} {...line} />
      {/* front step */}
      <path d="M-104 0 L10 0 L112 -32" fill="none" stroke={ink(wall)} strokeWidth={3} />
    </g>
  );
}

export function ChapterCustomize() {
  const { reduced } = useLanding();
  const ref = useRef<HTMLElement>(null);
  const [hair, setHair] = useState(0);
  const [outfit, setOutfit] = useState(0);
  const [extra, setExtra] = useState(0);
  const [pet, setPet] = useState<Pet>('panda');
  const [roof, setRoof] = useState(0);
  const [furn, setFurn] = useState<Furn>('lamp');
  const [happy, setHappy] = useState(false);
  const timer = useRef(0);

  const cfg: AvatarConfig = {
    ...DEFAULT_AVATAR,
    skin: '#f6cfae',
    hair: HAIR[hair][0],
    hairColor: HAIR[hair][1],
    outfit: OUTFIT[outfit][0],
    outfitColor: OUTFIT[outfit][1],
    bottom: 'pants',
    bottomColor: '#6f86b3',
    ...EXTRA[extra][1],
    expression: happy ? 'joy' : 'smile',
  };

  /** the toy reacts: squash, stretch, settle, sparkle */
  const react = (target: 'toy' | 'pet' | 'house') => {
    setHappy(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHappy(false), 1100);
    if (reduced) return;
    const el = ref.current?.querySelector(`[data-react="${target}"]`);
    if (el) {
      gsap.fromTo(el, { scaleY: 0.8, scaleX: 1.15 }, { scaleY: 1, scaleX: 1, transformOrigin: '50% 100%', duration: 0.9, ease: EASE.settle, overwrite: true });
    }
    const sparks = ref.current?.querySelectorAll(`[data-spark="${target}"]`);
    if (sparks?.length) gsap.fromTo(sparks, { scale: 0, opacity: 1, rotate: 0 }, { scale: 1.4, opacity: 0, rotate: 90, transformOrigin: '50% 50%', duration: 0.8, ease: 'power2.out', stagger: 0.05, overwrite: true });
  };

  /* ── the turntable: drag to spin the paper doll, it keeps spinning on
     momentum and settles facing you with an elastic wobble ── */
  const spin = useRef({ a: 0, v: 0, drag: false, lastX: 0, lastT: 0 });
  const renderSpin = () => {
    const el = ref.current?.querySelector('[data-spin]');
    const dots = ref.current?.querySelectorAll<SVGCircleElement>('[data-dot]');
    if (!el) return;
    const a = spin.current.a;
    // a flat doll turning on the spot: width follows cos(angle), back-facing mirrors it
    const c = Math.cos((a * Math.PI) / 180);
    gsap.set(el, { scaleX: Math.abs(c) < 0.04 ? 0.04 * Math.sign(c || 1) : c, transformOrigin: '50% 100%' });
    // the plate's marks orbit along its ellipse, so the spin reads in 2.5D
    dots?.forEach((d) => {
      const t = ((Number(d.dataset.dot) + a) * Math.PI) / 180;
      d.setAttribute('cx', (-40 + Math.cos(t) * 96).toFixed(1));
      d.setAttribute('cy', (96 + Math.sin(t) * 24).toFixed(1));
      d.style.opacity = Math.sin(t) > -0.2 ? '0.95' : '0.35';
    });
  };
  const settle = (extraTurns = 0) => {
    const st = spin.current;
    const flung = st.a + st.v * 0.35;
    const home = Math.round(flung / 360) * 360 + extraTurns * 360;
    gsap.to(st, { a: home, duration: extraTurns ? 1.6 : 1.3, ease: extraTurns ? 'back.out(1.2)' : 'elastic.out(1, 0.45)', onUpdate: renderSpin, overwrite: true });
  };
  const onDown = (e: RPointerEvent) => {
    if (reduced) return;
    const st = spin.current;
    gsap.killTweensOf(st);
    st.drag = true;
    st.lastX = e.clientX;
    st.lastT = performance.now();
    st.v = 0;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPointerEvent) => {
    const st = spin.current;
    if (!st.drag) return;
    const now = performance.now();
    const d = (e.clientX - st.lastX) * 0.9;
    st.v = st.v * 0.6 + (d / Math.max(8, now - st.lastT)) * 1000 * 0.4;
    st.a += d;
    st.lastX = e.clientX;
    st.lastT = now;
    renderSpin();
  };
  const onUp = () => {
    const st = spin.current;
    if (!st.drag) return;
    st.drag = false;
    settle();
  };
  const surprise = () => {
    const r = (n: number) => Math.floor(Math.random() * n);
    setHair(r(HAIR.length));
    setOutfit(r(OUTFIT.length));
    setExtra(r(EXTRA.length));
    setPet(PETS[r(PETS.length)]);
    setRoof(r(ROOFS.length));
    setFurn(FURN[r(FURN.length)]);
    react('toy');
    react('house');
    if (!reduced) {
      spin.current.v = 0;
      settle(2);
    }
  };

  useLayoutEffect(() => {
    if (reduced) return;
    const el = ref.current!;
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(el);
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 75%', end: 'top 15%', scrub: 0.6 } });
      tl.from(q('[data-crest]'), { yPercent: 40, ease: 'none' }, 0)
        .from(q('[data-turntable]'), { scale: 0.4, rotate: -40, autoAlpha: 0, transformOrigin: '50% 50%', ease: EASE.out }, 0.1)
        .from(q('[data-group]'), { x: 60, autoAlpha: 0, stagger: STAGGER.items, ease: EASE.out }, 0.2)
        .from(q('[data-h4] .sl-word'), { yPercent: 100, rotate: 8, autoAlpha: 0, stagger: STAGGER.words, ease: EASE.out }, 0);
      ScrollTrigger.refresh();
    }, el);
    return () => ctx.revert();
  }, [reduced]);

  const words = 'A world as unique as you.'.split(' ');
  return (
    <section ref={ref} id="yours" aria-label="Chapter four: make it yours" className="relative z-[5] -mt-[14vh]">
      {/* the hill crest that wipes up over the building site */}
      <svg data-crest viewBox="0 0 1440 160" preserveAspectRatio="none" className="lw-ink block h-[16vh] w-full" aria-hidden>
        <path d="M0 160 V90 C 180 20, 380 30, 560 70 C 760 116, 980 10, 1200 40 C 1320 56, 1400 80, 1440 70 V160 Z" fill="#fff6ee" />
      </svg>
      <div className="bg-[#fff6ee] pb-24 pt-4">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div className="relative">
            <Eyebrow n={4} />
            <h2 data-h4 className="lw-title-ink lw-h2">
              {words.map((w, i) => (
                <span key={i} className="inline-block overflow-hidden pb-[0.12em] align-bottom">
                  <span className="sl-word inline-block">{w}&nbsp;</span>
                </span>
              ))}
            </h2>
            {/* the diorama */}
            <div
              data-turntable
              data-cursor={reduced ? undefined : 'drag to spin'}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              className="relative mx-auto mb-6 mt-6 aspect-square w-full max-w-[520px] touch-pan-y select-none lg:mb-0"
            >
              <svg viewBox="-260 -300 520 520" className="lw-ink h-full w-full overflow-visible" role="img" aria-label="Your avatar on a turntable beside a little cottage and a companion. Use the buttons to try different looks.">
                <circle cx={0} cy={-40} r={246} fill="#bfe8fb" />
                <circle cx={-150} cy={-200} r={30} fill="#ffe680" />
                <path d="M-246 60 C -120 20, 120 30, 246 70 A246 246 0 0 1 -246 60Z" fill={PAL.nearHill} />
                <circle cx={0} cy={-40} r={246} fill="none" stroke="#1d2a24" strokeWidth={10} />
                {/* turntable */}
                <ellipse cx={-40} cy={104} rx={120} ry={30} fill="#f0dcc0" />
                <ellipse cx={-40} cy={96} rx={120} ry={30} fill="#fff4e3" />
                {/* marks on the plate turn with it, so the spin reads */}
                <g data-plate>
                  {[0, 60, 120, 180, 240, 300].map((d) => (
                    <circle key={d} data-dot={d} cx={-40 + Math.cos((d * Math.PI) / 180) * 96} cy={96 + Math.sin((d * Math.PI) / 180) * 24} r={4} fill={d % 120 ? PAL.pink : PAL.gold} opacity={0.9} />
                  ))}
                </g>
                <g transform="translate(120 104) scale(0.7)" data-react="house">
                  <Cottage roof={ROOFS[roof]} furn={furn} />
                </g>
                <g transform="translate(-40 100) scale(4.4)">
                  <g data-react="toy">
                    <g data-spin>
                      <g data-fx="look" data-r={900}>
                        <Avatar cfg={cfg} pose={happy ? 'cheer' : 'wave'} />
                      </g>
                    </g>
                  </g>
                </g>
                <g transform="translate(-170 118)">
                  <g data-react="pet">
                    <PetArt pet={pet} mood={happy ? 'cheer' : 'idle'} />
                  </g>
                </g>
                {[[-120, -190], [40, -200], [-200, -40], [60, -60]].map(([x, y], i) => (
                  <g key={`t${i}`} data-spark="toy" opacity={0}><Sparkle x={x} y={y} s={2} color={i % 2 ? PAL.gold : '#fff'} /></g>
                ))}
                {[[-210, 40], [-130, 20]].map(([x, y], i) => (
                  <g key={`p${i}`} data-spark="pet" opacity={0}><Sparkle x={x} y={y} s={1.6} color={PAL.gold} /></g>
                ))}
                {[[120, -110], [200, -40], [60, -20]].map(([x, y], i) => (
                  <g key={`h${i}`} data-spark="house" opacity={0}><Sparkle x={x} y={y} s={1.6} color={i % 2 ? PAL.gold : '#fff'} /></g>
                ))}
              </svg>
            </div>
          </div>

          <div className="grid gap-6">
            <div className="flex flex-wrap items-center gap-4">
              <p className="lw-lede max-w-sm">Try a few looks, or grab the turntable and give it a spin.</p>
              <button type="button" onClick={surprise} className="lw-btn lw-btn-ghost h-12 px-5 text-base">
                <svg viewBox="-12 -12 24 24" className="h-5 w-5" aria-hidden><rect x={-9} y={-9} width={18} height={18} rx={4} fill="#f3d889" stroke="#1d2a24" strokeWidth={2} /><circle cx={-4} cy={-4} r={1.8} fill="#1d2a24" /><circle cx={4} cy={4} r={1.8} fill="#1d2a24" /><circle cx={0} cy={0} r={1.8} fill="#1d2a24" /></svg>
                Surprise me
              </button>
            </div>
            <Group title="Hair">
              {HAIR.map(([h, c], i) => (
                <Chip key={h} on={hair === i} label={`${h} hair`} onClick={() => { setHair(i); react('toy'); }}>
                  <svg viewBox="-17 -64 34 34" className="h-full w-full"><Avatar cfg={{ ...DEFAULT_AVATAR, hair: h, hairColor: c }} /></svg>
                </Chip>
              ))}
            </Group>
            <Group title="Outfit">
              {OUTFIT.map(([o, c], i) => (
                <Chip key={o} on={outfit === i} label={o} onClick={() => { setOutfit(i); react('toy'); }}>
                  <svg viewBox="-17 -45 34 40" className="h-full w-full"><Avatar cfg={{ ...DEFAULT_AVATAR, outfit: o, outfitColor: c }} /></svg>
                </Chip>
              ))}
            </Group>
            <Group title="Accessory">
              {EXTRA.map(([n, x], i) => (
                <Chip key={n} on={extra === i} label={n === 'none' ? 'No accessory' : n} onClick={() => { setExtra(i); react('toy'); }}>
                  {n === 'none' ? <span className="text-2xl font-extrabold text-[#303832]/40">–</span> : <svg viewBox="-18 -68 36 36" className="h-full w-full"><Avatar cfg={{ ...DEFAULT_AVATAR, ...x }} /></svg>}
                </Chip>
              ))}
            </Group>
            <Group title="Companion">
              {PETS.map((p) => (
                <Chip key={p} on={pet === p} label={p} onClick={() => { setPet(p); react('pet'); }}>
                  <svg viewBox={p === 'panda' || p === 'llama' ? '-100 -230 200 210' : '-22 -36 44 40'} className="h-full w-full p-1">
                    {p === 'panda' ? <Panda mood="happy" bush={false} sparks={false} /> : p === 'llama' ? <g transform="scale(0.8) translate(0 -20)"><Llama sparks={false} /></g> : <Companion kind={p} mood="happy" />}
                  </svg>
                </Chip>
              ))}
            </Group>
            <div className="grid gap-6 sm:grid-cols-2">
              <Group title="House colour">
                {ROOFS.map((c, i) => (
                  <Chip key={c} size={46} on={roof === i} label={`Roof colour ${i + 1}`} onClick={() => { setRoof(i); react('house'); }}>
                    <span className="block h-6 w-6 rounded-full border border-line" style={{ background: c }} />
                  </Chip>
                ))}
              </Group>
              <Group title="Furniture">
                {FURN.map((f) => (
                  <Chip key={f} size={46} on={furn === f} label={f} onClick={() => { setFurn(f); react('house'); }}>
                    <span className={cn('text-xs font-extrabold capitalize text-ink')}>{f}</span>
                  </Chip>
                ))}
              </Group>
            </div>
            <p className="text-sm font-bold text-[#5d6b62]">Just a preview. In StudyLand you unlock hundreds of pieces as you study.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
