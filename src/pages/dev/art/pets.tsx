/**
 * Concept companions — each with its own silhouette and a natural behaviour
 * instead of one shared sitting template. Ground at y=0, drawn at the same
 * scale as the 200-unit student (a curled cat is ~70 long, ~36 tall).
 */
import { Anim, Hi, Ink, Ln, Part, Sh, Tween, mix, ring, scallop, useDir } from '@/assets/lofi/kit';

const closed = (x: number, y: number, w = 3.2) => `M${x - w} ${y} Q${x} ${y + 2.4} ${x + w} ${y}`;

export function CatCurled() {
  const p = useDir().pets;
  const ink = mix(p.catMark, '#1a1010', 0.55);
  return (
    <Ink>
      <ellipse cx={0} cy={5} rx={38} ry={4} fill="#000" opacity={0.08} />
      <g>
      <Anim type="scale" v={['1 1', '1.012 1.04', '1 1']} dur={3.8} />
      <Part d="M-30 -2 C-34 -16 -20 -30 0 -30 C20 -30 34 -20 34 -6 C34 2 28 6 18 6 L-22 6 C-28 6 -30 3 -30 -2Z" c={p.cat}>
        <Sh d="M-30 0 C-10 2 14 0 36 -10 L36 10 L-30 10Z" />
        <Hi d="M-14 -27 C-4 -31 10 -30 18 -26 C8 -27 -4 -26 -12 -23Z" />
        <Ln d="M-4 -29 Q-1 -24 -5 -19 M6 -29.4 Q9 -24 5 -18.6 M16 -26 Q18 -21 14 -16.6 M25 -20 Q27 -16 23 -12" c={p.catMark} w={2.2} o={0.8} />
      </Part>
      <Part d="M32 -6 C40 4 26 12 2 11.4 C-14 11 -24 9 -29 5 C-22 5 -10 6 2 5 C16 4 27 0 32 -6Z" c={p.cat}>
        <Sh d="M-30 8 C0 14 24 10 40 0 L40 16 L-30 16Z" />
        <Ln d="M10 7.6 Q12 10 10 11.6 M20 5 Q22 7.4 20 9.6" c={p.catMark} w={2} o={0.8} />
      </Part>
      <Part d="M-31 2 C-31 -2 -21 -3.4 -16.6 -0.4 C-14.6 2.6 -18 6 -24 6 C-28.4 6 -31 5 -31 2Z" c={mix(p.cat, '#ffffff', 0.35)} lw={1.3} />
      <Part d="M-33 -19 L-36.4 -32 C-36.6 -33.4 -35.4 -34 -34.4 -33.2 L-25.6 -25Z" c={p.cat}>
        <path d="M-33 -22 L-34.6 -29.6 L-29 -24.6Z" fill={p.bunnyIn} opacity={0.8} />
      </Part>
      <Part d="M-21 -26 L-15.6 -36 C-14.8 -37 -13.6 -36.6 -13.4 -35.4 L-12 -23Z" c={p.cat}>
        <path d="M-18.6 -26.4 L-15 -33 L-14 -25.4Z" fill={p.bunnyIn} opacity={0.8} />
      </Part>
      <Part d="M-37 -7 C-40 -19 -30 -28.6 -19 -26.6 C-8 -24.6 -4 -16 -6 -7.4 C-8 0.6 -16 4.6 -25 4 C-32 3.4 -36 -1 -37 -7Z" c={p.cat}>
        <Sh d="M-14 -26 C-4 -18 -4 -4 -12 4 L0 4 L0 -28Z" />
        <Ln d="M-26 -25.4 Q-24 -21.6 -26.6 -19 M-20 -25.4 Q-18.4 -22 -20.6 -19.6" c={p.catMark} w={1.8} o={0.8} />
      </Part>
      <path d={closed(-28, -13)} stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <path d={closed(-16.6, -13.6)} stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <path d="M-23.4 -8.4 L-21 -8.4 L-22.2 -6.8Z" fill={p.nose} />
      <ellipse cx={-31} cy={-9} rx={2.6} ry={1.4} fill="#e8786a" opacity={0.3} />
      <ellipse cx={-12.4} cy={-9.6} rx={2.6} ry={1.4} fill="#e8786a" opacity={0.3} />
      </g>
      <g fill="none" stroke={ink} strokeWidth={1.2} strokeLinecap="round">
        <path d="M-6 -36 l5 0 l-5 5 l5 0">
          <Tween attr="opacity" v={[0, 0.6, 0]} dur={3.8} />
          <Anim type="translate" v={['0 4', '4 -6']} dur={3.8} />
        </path>
        <path d="M2 -46 l3.4 0 l-3.4 3.4 l3.4 0">
          <Tween attr="opacity" v={[0, 0.5, 0]} dur={3.8} begin={-1.9} />
          <Anim type="translate" v={['0 4', '4 -6']} dur={3.8} begin={-1.9} />
        </path>
      </g>
    </Ink>
  );
}

export function BunnyGrooming() {
  const p = useDir().pets;
  const ink = '#3a2a26';
  return (
    <Ink>
      <ellipse cx={2} cy={2.6} rx={28} ry={3.6} fill="#000" opacity={0.08} />
      <Part d={scallop(ring(22, -13, 6.4, 6.4, 8))} c={mix(p.bunny, '#ffffff', 0.3)} lw={1.3} />
      <Part d="M-18 0 C-25 -10 -23 -28 -9 -34 C5 -38.6 20 -30.6 22 -14 C23.6 -4 18 0 8 0Z" c={p.bunny}>
        <Sh d="M6 -36 C20 -28 24 -10 18 2 L30 2 L30 -40Z" />
        <Hi d="M-16 -18 C-16 -26 -12 -31 -6 -33 C-10 -28 -12 -22 -12 -16Z" />
      </Part>
      <Part d="M2 -1.6 C2 -6 14 -6.6 22.4 -4.2 C26.4 -2.4 25 2 18.6 2 L4.4 2 C2.4 2 2 0.6 2 -1.6Z" c={p.bunny} lw={1.4}>
        <Sh d="M0 0 L30 0 L30 4 L0 4Z" />
      </Part>
      <Part d="M-4.6 -54 C-4.6 -68 1.6 -78.6 7 -76.6 C11.4 -74.6 8.4 -62 2.4 -51.6Z" c={p.bunny}>
        <path d="M-1.6 -55 C-1.4 -65 2.4 -72.6 5.4 -72 C7 -70 5 -62 1.6 -54Z" fill={p.bunnyIn} />
      </Part>
      <Part d="M-24.6 -40 C-26.4 -50.6 -16.6 -58.4 -6 -56.4 C4 -54.4 8 -46 6 -38 C4 -30 -6 -28 -14 -30 C-20 -31.6 -23.6 -35 -24.6 -40Z" c={p.bunny}>
        <Sh d="M-2 -56 C8 -48 8 -34 -2 -28 L12 -28 L12 -58Z" />
      </Part>
      <path d={closed(-10.6, -44.6, 3)} stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <ellipse cx={-6} cy={-39.6} rx={3} ry={1.6} fill="#e8786a" opacity={0.3} />
      {/* ear pulled down and held to be washed — paws stroke down its length */}
      <g>
      <Anim type="rotate" v={['0 -12 -53', '-7 -12 -53', '0 -12 -53']} dur={1.3} />
      <Part d="M-13 -54.6 C-21 -61 -30.4 -55 -30.6 -44.6 C-30.6 -36.6 -26.6 -32.4 -22.4 -34.4 C-22.4 -40.6 -18.4 -48.4 -11.4 -52.4Z" c={p.bunny}>
        <path d="M-15 -53 C-21 -56 -27.4 -51.4 -27.6 -44.4 C-27.6 -39 -25.6 -36.6 -24 -37.4 C-24 -42 -21 -48 -15 -51.6Z" fill={p.bunnyIn} />
      </Part>
      <Part d="M-32 -42.6 C-34.4 -38.4 -31.4 -33.6 -27 -34.4 C-23.6 -35.2 -23.4 -39.4 -26.2 -41.6Z" c={p.bunny} lw={1.3} />
      <Part d="M-26.6 -36.4 C-28.2 -32 -25.4 -28.2 -21.6 -29.2 C-18.6 -30 -18.6 -34 -21 -36Z" c={p.bunny} lw={1.3} />
      <path d="M-30.6 -34.4 Q-29.4 -31.6 -27.4 -32" stroke={p.nose} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      </g>
    </Ink>
  );
}

export function FoxWrapped() {
  const p = useDir().pets;
  const ink = '#2a1a14';
  return (
    <Ink>
      <ellipse cx={0} cy={4} rx={38} ry={4} fill="#000" opacity={0.08} />
      <Part d="M-26 -4 C-28 -18 -12 -26.4 8 -24.4 C24 -22.4 32 -12 30 -2 L-22 2Z" c={p.fox}>
        <Sh d="M-30 -2 C0 0 20 -4 34 -12 L34 6 L-30 6Z" />
        <Hi d="M-6 -24 C6 -25.6 18 -22.6 24 -18 C14 -21 4 -22 -6 -21.4Z" />
      </Part>
      <Part d="M-28.6 -1 C-30.6 -5.6 -24.6 -8 -19.6 -6 C-16.6 -4.6 -17 0 -21 1.6 C-25 2.4 -28 1.4 -28.6 -1Z" c={p.foxDark} lw={1.3} />
      <Part d="M28 -6 C39 4 22.6 14.4 -4 13.4 C-20 12.6 -32 8.6 -34.4 0.4 C-28 3.4 -14 6 0 5 C14 4 22 0 28 -6Z" c={p.fox}>
        <path d="M-34.4 0.4 C-32.6 6.4 -24.6 10.4 -15.4 11.6 C-19.4 6.4 -26.4 4 -34.4 0.4Z" fill={p.foxBelly} />
        <Sh d="M-30 10 C0 16 26 10 40 0 L40 18 L-30 18Z" />
        <Ln d="M4 7.6 Q10 9 16 7" c={p.fox} />
      </Part>
      <Part d="M-32 -32 L-34.6 -46 C-34.6 -47.4 -33.4 -48 -32.4 -47 L-23.6 -38Z" c={p.fox}>
        <path d="M-34 -42 L-34.6 -46 C-34.6 -47.4 -33.4 -48 -32.4 -47 L-30 -44.4Z" fill={p.foxDark} />
      </Part>
      <Part d="M-15.6 -39 L-8.6 -48.4 C-7.6 -49.4 -6.4 -49 -6.4 -47.6 L-7.6 -33.6Z" c={p.fox}>
        <path d="M-10.4 -46 L-8.6 -48.4 C-7.6 -49.4 -6.4 -49 -6.4 -47.6 L-6.6 -44Z" fill={p.foxDark} />
      </Part>
      <Part d="M-34.6 -22 C-36.6 -32 -28.6 -40.4 -20 -40.4 C-11.4 -40.4 -4 -34 -6 -24 C-8 -16 -14 -11.6 -20 -11.6 C-28 -11.6 -32.6 -16 -34.6 -22Z" c={p.fox}>
        <path d="M-34.6 -22 C-30 -21 -25 -18 -20 -12 C-15 -18 -10 -21 -6 -24 C-8 -16 -14 -11.6 -20 -11.6 C-28 -11.6 -32.6 -16 -34.6 -22Z" fill={p.foxBelly} />
        <Sh d="M-12 -40 C-4 -32 -4 -20 -12 -12 L0 -12 L0 -42Z" />
      </Part>
      <path d={closed(-26.6, -26.6, 2.8)} stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <path d={closed(-14, -26.6, 2.8)} stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <path d="M-21.8 -17.6 L-18.4 -17.6 L-20.1 -15.4Z" fill={ink} />
      <Part d="M-16.6 -4 C-17.6 -8 -12 -9.6 -8 -7.6 C-5.4 -6 -6.4 -1.6 -10.4 -1 C-13.4 -0.6 -16 -1.6 -16.6 -4Z" c={p.foxDark} lw={1.3} />
    </Ink>
  );
}

export function PandaBamboo() {
  const p = useDir().pets;
  const d = p.pandaDark;
  const green = '#7fa05a';
  return (
    <Ink>
      <ellipse cx={0} cy={4} rx={30} ry={4} fill="#000" opacity={0.08} />
      <Part d="M-22 0 C-29 -12 -27 -34 -12 -42 C-4 -46 6 -46 14 -42 C28 -34 29 -12 22 0Z" c={p.panda}>
        <Sh d="M10 -44 C24 -36 28 -14 20 2 L32 2 L32 -46Z" />
      </Part>
      <Part d="M-25 -25 C-21 -40 -8 -46.4 0 -46.4 C8 -46.4 21 -40 25 -25 C17 -31.4 8 -33.6 0 -33.6 C-8 -33.6 -17 -31.4 -25 -25Z" c={d} lw={1.4} />
      {/* soles toward the viewer, legs relaxed apart */}
      {[-1, 1].map((s) => (
        <g key={s} transform={`scale(${s} 1)`}>
          <Part d="M-12 -6 C-18 -12 -32 -10 -33 -2 C-34 4 -26 7 -18 6 C-12 5 -9 0 -12 -6Z" c={d} lw={1.5} />
          <ellipse cx={-24} cy={0} rx={5.4} ry={4.2} fill={mix(d, '#ffffff', 0.22)} />
          {[-29, -25, -21].map((x) => (
            <circle key={x} cx={x} cy={-5.4} r={1.4} fill={mix(d, '#ffffff', 0.22)} />
          ))}
        </g>
      ))}
      {/* bamboo held in short, relaxed arms */}
      <Part d="M-6 -2 L8 -46 L12 -44.6 L-2 -0.6Z" c={green} lw={1.3}>
        <Ln d="M1.6 -12 L5.4 -10.6 M5 -24 L8.8 -22.6 M8.4 -36 L12 -34.6" c={green} w={1.2} o={0.9} />
      </Part>
      <Part d="M10 -46 C14 -54 22 -56 26 -52 C20 -50 15 -48 11 -44Z" c={mix(green, '#ffffff', 0.15)} lw={1.2} />
      <Part d="M-21 -30 C-26 -24 -24 -15 -16 -13.4 C-9.6 -12.4 -3 -15 -3.6 -20 C-4 -23 -7.4 -24 -10 -22.6 C-13 -25 -16 -28 -21 -30Z" c={d} lw={1.5} />
      <Part d="M21 -30 C25 -25 24 -18 18 -15.6 C12.6 -13.6 7 -17 6.4 -22 C6 -25.6 9.4 -27 12 -25.4 C14.6 -27.6 17.4 -29.4 21 -30Z" c={d} lw={1.5} />
      {/* head */}
      <Part d="M-19 -66 C-26 -66 -28 -74 -23 -77.6 C-18.6 -80.6 -13 -77 -13.6 -71.6Z" c={d} lw={1.5} />
      <Part d="M19 -66 C26 -66 28 -74 23 -77.6 C18.6 -80.6 13 -77 13.6 -71.6Z" c={d} lw={1.5} />
      <Part d="M-22 -56 C-24 -70 -12 -77.6 0 -77.6 C12 -77.6 24 -70 22 -56 C21 -46 12 -40.4 0 -40.4 C-12 -40.4 -21 -46 -22 -56Z" c={p.panda}>
        <Sh d="M10 -78 C24 -68 24 -48 12 -40 L30 -40 L30 -80Z" k={0.8} />
      </Part>
      <path d="M-13.6 -55 C-15.6 -60.6 -11 -64.6 -7 -62.4 C-4 -60.6 -4.6 -54.6 -8.4 -52.6 C-11 -51.4 -13 -52.4 -13.6 -55Z" fill={d} />
      <path d="M13.6 -55 C15.6 -60.6 11 -64.6 7 -62.4 C4 -60.6 4.6 -54.6 8.4 -52.6 C11 -51.4 13 -52.4 13.6 -55Z" fill={d} />
      <circle cx={-8.6} cy={-57.6} r={1.9} fill="#fff" />
      <circle cx={8.6} cy={-57.6} r={1.9} fill="#fff" />
      <path d="M-2.2 -51.4 L2.2 -51.4 L0 -49Z" fill={d} />
      <path d="M-3.6 -46.6 Q0 -44 3.6 -46.6" stroke={d} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <ellipse cx={-14} cy={-49} rx={2.8} ry={1.6} fill="#e8786a" opacity={0.3} />
      <ellipse cx={14} cy={-49} rx={2.8} ry={1.6} fill="#e8786a" opacity={0.3} />
    </Ink>
  );
}

export function FrogStone() {
  const p = useDir().pets;
  const ink = '#2a2a1a';
  return (
    <Ink>
      <ellipse cx={0} cy={4.4} rx={38} ry={4} fill="#000" opacity={0.08} />
      <Part d="M-34 0 C-36 -10 -24 -18.4 -6 -19.4 C14 -20.4 32 -14 34 -4 C35 2 30 4 20 4 L-26 4 C-32 4 -34 2 -34 0Z" c={p.stone}>
        <Sh d="M-36 -2 C-10 2 14 0 36 -8 L36 8 L-36 8Z" k={1.2} />
        <Hi d="M-24 -15 C-14 -18.6 0 -19.4 10 -18.4 C0 -17 -12 -15.6 -20 -12.6Z" />
        <path d="M-30 -8 C-26 -12 -20 -12 -18 -9 C-22 -8 -26 -7 -30 -8Z M20 -14 C24 -16 28 -14 30 -10 C26 -11 23 -12 20 -14Z" fill={p.frog} opacity={0.55} />
      </Part>
      <g transform="translate(0 -18)">
        <Part d="M-21 0 C-28 -2 -28 -12 -20 -13.4 C-13 -14 -11 -6 -13 -1Z" c={mix(p.frog, '#000000', 0.06)} lw={1.5} />
        <Part d="M21 0 C28 -2 28 -12 20 -13.4 C13 -14 11 -6 13 -1Z" c={mix(p.frog, '#000000', 0.06)} lw={1.5} />
        <Part d="M-18 0 C-22 -10 -16 -24 0 -24.4 C16 -24 22 -10 18 0Z" c={p.frog}>
          <path d="M-10 0 C-12 -6 -8 -12 0 -12 C8 -12 12 -6 10 0Z" fill={p.frogBelly} />
          <Sh d="M8 -24 C18 -18 20 -6 16 2 L26 2 L26 -26Z" />
          <circle cx={-12} cy={-12} r={1.6} fill={mix(p.frog, '#000000', 0.2)} opacity={0.6} />
          <circle cx={13} cy={-8} r={1.3} fill={mix(p.frog, '#000000', 0.2)} opacity={0.6} />
        </Part>
        <Part d="M-17 -22 C-20 -30 -12 -35 -7.4 -30.4 C-5 -28 -6 -23.4 -9 -21.6Z" c={p.frog} lw={1.5} />
        <Part d="M17 -22 C20 -30 12 -35 7.4 -30.4 C5 -28 6 -23.4 9 -21.6Z" c={p.frog} lw={1.5} />
        <ellipse cx={-11.4} cy={-27.6} rx={2.6} ry={2.8} fill={ink} />
        <ellipse cx={11.4} cy={-27.6} rx={2.6} ry={2.8} fill={ink} />
        <circle cx={-10.6} cy={-28.6} r={0.9} fill="#fff" />
        <circle cx={12.2} cy={-28.6} r={0.9} fill="#fff" />
        <path d="M-8 -17 Q0 -12.6 8 -17" stroke={ink} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        <ellipse cx={-12.6} cy={-17.6} rx={2.4} ry={1.4} fill="#e8786a" opacity={0.3} />
        <ellipse cx={12.6} cy={-17.6} rx={2.4} ry={1.4} fill="#e8786a" opacity={0.3} />
        <Part d="M-9 0 C-11 -3 -6 -5 -4 -2 L-3 0Z" c={p.frog} lw={1.2} />
        <Part d="M9 0 C11 -3 6 -5 4 -2 L3 0Z" c={p.frog} lw={1.2} />
      </g>
    </Ink>
  );
}

export const PETS = [
  { name: 'Cat · curled up asleep', C: CatCurled },
  { name: 'Rabbit · washing an ear', C: BunnyGrooming },
  { name: 'Fox · wrapped in its tail', C: FoxWrapped },
  { name: 'Panda · bamboo snack', C: PandaBamboo },
  { name: 'Frog · on a warm stone', C: FrogStone },
];
