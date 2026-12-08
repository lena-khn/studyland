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
import { useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { Avatar, Companion, DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { Llama, Panda } from '@/world/mascots';
import { cn } from '@/lib/utils';
import { EASE, gsap, ScrollTrigger, STAGGER } from './motion';
import { useLanding } from './stage';
import { PAL, Sparkle } from './art';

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
      <legend className="mb-2.5 font-display text-sm font-semibold uppercase tracking-[0.16em] text-[#1d2a24]/75">{title}</legend>
      <div className="flex flex-wrap gap-2.5">{children}</div>
    </fieldset>
  );
}

function PetArt({ pet, mood }: { pet: Pet; mood: 'idle' | 'cheer' }) {
  if (pet === 'panda') return <g transform="scale(0.36)"><Panda mood={mood === 'cheer' ? 'happy' : 'wave'} bush={false} sparks={false} /></g>;
  if (pet === 'llama') return <g transform="scale(0.32)"><Llama mood={mood === 'cheer' ? 'cheer' : 'idle'} sparks={false} /></g>;
  return <g transform="scale(2.2)"><Companion kind={pet} mood={mood === 'cheer' ? 'cheer' : 'happy'} /></g>;
}

function Cottage({ roof, furn }: { roof: string; furn: Furn }) {
  return (
    <g>
      <ellipse cx={0} cy={4} rx={120} ry={14} fill="#1d3a20" opacity={0.15} />
      <rect x={-90} y={-130} width={180} height={130} rx={8} fill="#fff4e3" />
      <path data-roof d="M-112 -122 L0 -214 L112 -122 Z" fill={roof} style={{ transition: 'fill .5s ease' }} />
      <rect x={42} y={-216} width={28} height={50} rx={4} fill="#d98966" />
      <circle cx={-34} cy={-70} r={34} fill="#fde7d0" />
      {/* the furniture seen through the round window */}
      <g key={furn} data-furnpop transform="translate(-34 -46)">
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
            <path d="M0 -16 c-6 -20 -22 -24 -24 -16 c4 10 16 14 24 16z M0 -16 c6 -22 22 -26 24 -18 c-4 10 -16 16 -24 18z" fill="#5cbf4a" />
          </>
        )}
        {furn === 'books' && (
          <>
            <rect x={-20} y={-12} width={40} height={12} rx={2} fill={PAL.coral} />
            <rect x={-16} y={-24} width={34} height={12} rx={2} fill="#7cc46b" />
            <rect x={-18} y={-36} width={36} height={12} rx={2} fill={PAL.lavender} />
          </>
        )}
      </g>
      <circle cx={-34} cy={-70} r={34} fill="none" stroke="#fffaf0" strokeWidth={8} />
      <path d="M18 0 V-66 a24 24 0 0 1 48 0 V0Z" fill={roof} style={{ transition: 'fill .5s ease' }} />
      <circle cx={56} cy={-34} r={4} fill={PAL.gold} />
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
            <p className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.2em] text-[#1d2a24]/70">Chapter four</p>
            <h2 data-h4 className="lw-title-ink font-display text-[clamp(2.4rem,4.6vw,4.2rem)] font-semibold leading-[1] tracking-[-0.02em]">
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
              <p className="max-w-sm text-lg font-bold text-[#3a4a40]">Try a few looks, or grab the turntable and give it a spin.</p>
              <button type="button" onClick={surprise} className="lw-btn lw-btn-ghost h-12 px-5 text-base">
                <svg viewBox="-12 -12 24 24" className="h-5 w-5" aria-hidden><rect x={-9} y={-9} width={18} height={18} rx={4} fill="#ffd23f" stroke="#1d2a24" strokeWidth={2} /><circle cx={-4} cy={-4} r={1.8} fill="#1d2a24" /><circle cx={4} cy={4} r={1.8} fill="#1d2a24" /><circle cx={0} cy={0} r={1.8} fill="#1d2a24" /></svg>
                Surprise me
              </button>
            </div>
            <Group title="Hair">
              {HAIR.map(([h, c], i) => (
                <Chip key={h} on={hair === i} label={`${h} hair`} onClick={() => { setHair(i); react('toy'); }}>
                  <svg viewBox="-18 -66 36 30" className="h-full w-full"><Avatar cfg={{ ...DEFAULT_AVATAR, hair: h, hairColor: c }} /></svg>
                </Chip>
              ))}
            </Group>
            <Group title="Outfit">
              {OUTFIT.map(([o, c], i) => (
                <Chip key={o} on={outfit === i} label={o} onClick={() => { setOutfit(i); react('toy'); }}>
                  <svg viewBox="-18 -42 36 36" className="h-full w-full"><Avatar cfg={{ ...DEFAULT_AVATAR, outfit: o, outfitColor: c }} /></svg>
                </Chip>
              ))}
            </Group>
            <Group title="Accessory">
              {EXTRA.map(([n, x], i) => (
                <Chip key={n} on={extra === i} label={n === 'none' ? 'No accessory' : n} onClick={() => { setExtra(i); react('toy'); }}>
                  {n === 'none' ? <span className="text-2xl font-extrabold text-[#1d2a24]/40">–</span> : <svg viewBox="-18 -70 36 32" className="h-full w-full"><Avatar cfg={{ ...DEFAULT_AVATAR, ...x }} /></svg>}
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
                    <span className="block h-6 w-6 rounded-full border-2 border-[#1d2a24]" style={{ background: c }} />
                  </Chip>
                ))}
              </Group>
              <Group title="Furniture">
                {FURN.map((f) => (
                  <Chip key={f} size={46} on={furn === f} label={f} onClick={() => { setFurn(f); react('house'); }}>
                    <span className={cn('text-xs font-extrabold capitalize text-[#1d2a24]')}>{f}</span>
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
