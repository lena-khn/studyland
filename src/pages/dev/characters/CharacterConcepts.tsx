/**
 * /dev/characters — three human-character directions side by side, for the
 * design decision before any in-app character is replaced. DEV only.
 */
import { Avatar } from '@/assets/characters';
import { DEFAULT_AVATAR } from '@/assets/plush/config';
import { WorldScene } from '@/world/WorldScene';
import { CAST, ConceptDefs, ConceptFigure, STYLES, type ConceptStyle } from './rig';

const BLURB: Record<string, string> = {
  A: 'Japanese slice-of-life. Warm dark-brown line, flat colour with one crisp cel shadow, small oval eyes with brows. 3.8 heads tall.',
  B: 'Korean stationery. No outlines: soft shapes, shadow shapes for form, the faintest cheek wash. Rounder and gentler. 3.5 heads tall.',
  C: 'Gouache storybook. A slightly hand-drawn line and paper grain in the paint, quiet dot eyes with lids. The tallest and most grown-up. 4.1 heads tall.',
};

const CSS = `
.cc-breathe { animation: cc-breathe 3.8s ease-in-out infinite; transform-box: view-box; }
@keyframes cc-breathe { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-0.45px) } }
.cc-blink { animation: cc-blink 5.2s infinite; transform-box: view-box; }
@keyframes cc-blink { 0%,94%,100% { transform: scaleY(1) } 96% { transform: scaleY(0.12) } }
.cc-steam { animation: cc-steam 3s ease-in-out infinite; }
@keyframes cc-steam { 0%,100% { opacity: .15; transform: translateY(0) } 50% { opacity: .6; transform: translateY(-1px) } }
@media (prefers-reduced-motion: reduce) { .cc-breathe, .cc-blink, .cc-steam { animation: none } }
`;

function Row({ S, pose, view, label }: { S: ConceptStyle; pose: 'stand' | 'sit'; view: 'front' | 'side'; label: string }) {
  return (
    <figure className="rounded-card border border-line bg-card p-2">
      <svg viewBox="-104 -110 208 116" className="block w-full" role="img" aria-label={`${S.name}: ${label}`}>
        <ConceptDefs />
        {CAST.map((c, i) => (
          <g key={c.name} transform={`translate(${-78 + i * 52} 0) scale(0.92)`}>
            <ConceptFigure S={S} c={c} pose={pose} view={view} />
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 text-xs text-muted">{label}</figcaption>
    </figure>
  );
}

function InWorld({ S }: { S: ConceptStyle }) {
  return (
    <figure className="overflow-hidden rounded-card border border-line">
      <div className="relative h-[260px]">
        <WorldScene zone={0} phase="day" land={0.55} reduced creatures={false} className="absolute inset-0" />
        <svg viewBox="-110 -60 220 66" preserveAspectRatio="xMidYMax meet" className="absolute inset-x-0 bottom-3 h-[150px] w-full">
          <ConceptDefs />
          <g transform="translate(-62 0) scale(0.5)">
            <ConceptFigure S={S} c={CAST[0]} />
          </g>
          <g transform="translate(-30 2) scale(0.5)">
            <ConceptFigure S={S} c={CAST[2]} view="side" />
          </g>
          <g transform="translate(28 1) scale(0.5)">
            <ConceptFigure S={S} c={CAST[1]} />
          </g>
          <g transform="translate(60 0) scale(0.5)">
            <ConceptFigure S={S} c={CAST[3]} />
          </g>
        </svg>
      </div>
      <figcaption className="bg-card px-2 py-1 text-xs text-muted">In the StudyLand world (the real app backdrop)</figcaption>
    </figure>
  );
}

function Sizes({ S }: { S: ConceptStyle }) {
  const fig = (h: number, i: number, key: string) => (
    <svg key={key} viewBox="-30 -104 60 108" height={h} width={(h * 60) / 108} aria-hidden>
      <ConceptDefs />
      <ConceptFigure S={S} c={CAST[i]} />
    </svg>
  );
  const head = (i: number) => (
    <span key={`hd${i}`} className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-line bg-[#eef1ea]">
      <svg viewBox="-17 -104 34 34" width={36} height={36} aria-hidden>
        <ConceptDefs />
        <ConceptFigure S={S} c={CAST[i]} />
      </svg>
    </span>
  );
  return (
    <figure className="rounded-card border border-line bg-card p-3">
      <div className="flex items-end gap-5">
        <div className="flex items-end gap-1">{[0, 1, 2, 3].map((i) => fig(44, i, `t${i}`))}</div>
        <div className="flex items-end gap-1">{[0, 2].map((i) => fig(76, i, `r${i}`))}</div>
        <div className="flex items-center gap-1.5">{[0, 1, 2, 3].map(head)}</div>
      </div>
      <figcaption className="mt-2 text-xs text-muted">Actual sizes: town sprite 44px · room 76px · avatar chip 36px</figcaption>
    </figure>
  );
}

export default function CharacterConcepts() {
  return (
    <main className="min-h-dvh bg-bg p-6">
      <style>{CSS}</style>
      <header className="mb-5 flex items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-display">Character directions</h1>
          <p className="mt-1 max-w-3xl text-muted">
            Three directions for StudyLand’s human characters, using the same cast in each: Kai and Theo, Mina and Aisha. Every row shows them front-standing, in profile and seated, then inside the real
            world backdrop and at the sizes the app draws them.
          </p>
        </div>
        <figure className="flex shrink-0 items-end gap-2 rounded-card border border-line bg-card p-2">
          <svg viewBox="-30 -66 60 70" width={64} height={75} aria-hidden>
            <Avatar cfg={DEFAULT_AVATAR} />
          </svg>
          <figcaption className="pb-1 text-xs text-muted">Current
            <br />
            avatar
          </figcaption>
        </figure>
      </header>
      <div className="grid min-w-[1180px] grid-cols-3 gap-5">
        {(['A', 'B', 'C'] as const).map((k) => {
          const S = STYLES[k];
          return (
            <section key={k} className="flex flex-col gap-3" aria-label={`Direction ${k}`}>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Direction {k}</p>
                <h2 className="font-display text-title">{S.name}</h2>
                <p className="mt-1 text-sm text-muted">{BLURB[k]}</p>
              </div>
              <Row S={S} pose="stand" view="front" label="Standing, front" />
              <Row S={S} pose="stand" view="side" label="Standing, side" />
              <Row S={S} pose="sit" view="front" label="Seated, front" />
              <InWorld S={S} />
              <Sizes S={S} />
            </section>
          );
        })}
      </div>
    </main>
  );
}
