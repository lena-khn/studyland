/**
 * Concept student. ~200 units tall (feet at y≈199, crown at y≈-12), about
 * four heads. Every part is a drawn bezier silhouette: shoulders slope into
 * sleeves, elbows and knees bend, hands have a thumb and a wrist, shoes have
 * a toe, sole and heel. Standing poses carry weight on the near leg
 * (contrapposto) so nothing is mirror-symmetrical.
 */
import { Anim, Hi, Ink, Ln, Part, Sh, Tween, mix, ring, scallop, useDir, type Look } from '@/assets/lofi/kit';

export type View = 'three' | 'front' | 'side';
export type Pose = 'stand' | 'sit';

const skinLine = (c: string) => mix(c, '#5a2a1a', 0.35);

/* ───────── faces ───────── */

const seed = (t: string) => [...t].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 997, 7);

/** Blink: closed for ~0.15s every ~5s, offset per character. */
function Blink({ ry, ink }: { ry: number; ink: string }) {
  const b = -(seed(ink) % 50) / 10;
  return <Tween attr="ry" v={[ry, ry, ry * 0.12, ry]} kt={[0, 0.95, 0.975, 1]} dur={5.4} begin={b} />;
}

function Eye({ x, y, rx = 2.5, ry = 3.3, ink }: { x: number; y: number; rx?: number; ry?: number; ink: string }) {
  const kind = useDir().eyes;
  if (kind === 'dot') return <ellipse cx={x} cy={y + 0.4} rx={rx * 0.86} ry={rx * 0.95} fill={ink} />;
  if (kind === 'lidded')
    return (
      <g>
        <ellipse cx={x} cy={y + 0.4} rx={rx * 0.95} ry={ry * 1.12} fill={ink}>
          <Blink ry={ry * 1.12} ink={ink} />
        </ellipse>
        <circle cx={x + rx * 0.3} cy={y - ry * 0.3} r={rx * 0.42} fill="#fff" />
        <path d={`M${x - rx * 1.5} ${y - ry * 0.7} Q${x} ${y - ry * 1.5} ${x + rx * 1.5} ${y - ry * 0.9}`} stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      </g>
    );
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={ink}>
        <Blink ry={ry} ink={ink} />
      </ellipse>
      <circle cx={x + rx * 0.35} cy={y - ry * 0.4} r={Math.min(rx, ry) * 0.38} fill="#fff" />
    </g>
  );
}

function FaceThree({ look }: { look: Look }) {
  const ink = mix(look.hair, '#1a1210', 0.5);
  const lip = skinLine(look.skin);
  return (
    <g>
      <path d="M-4.5 21.5 Q-1 19.6 3 21" stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <path d="M11 20.8 Q14 19.6 16.6 21" stroke={ink} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Eye x={0} y={29} ink={ink} />
      <Eye x={14} y={29} rx={2.1} ink={ink} />
      <path d="M19.2 31 Q20.6 34 18.4 35.6" stroke={lip} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <path d="M9 40.6 Q11.4 42.6 14 40.4" stroke={lip} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <ellipse cx={-1.5} cy={37} rx={4.2} ry={2.2} fill="#e8786a" opacity={0.22} />
      <ellipse cx={18.8} cy={37} rx={2.6} ry={2} fill="#e8786a" opacity={0.2} />
    </g>
  );
}

function FaceFront({ look }: { look: Look }) {
  const ink = mix(look.hair, '#1a1210', 0.5);
  const lip = skinLine(look.skin);
  return (
    <g>
      <path d="M-11 21 Q-8 19.4 -4.6 20.6" stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <path d="M4.6 20.6 Q8 19.4 11 21" stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Eye x={-7.6} y={29} ink={ink} />
      <Eye x={7.6} y={29} ink={ink} />
      <path d="M0.4 33.6 Q1.4 35 0 35.6" stroke={lip} strokeWidth={1.1} fill="none" strokeLinecap="round" />
      <path d="M-3 40.4 Q0 42.6 3 40.4" stroke={lip} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <ellipse cx={-12} cy={36.5} rx={3.6} ry={2.1} fill="#e8786a" opacity={0.22} />
      <ellipse cx={12} cy={36.5} rx={3.6} ry={2.1} fill="#e8786a" opacity={0.22} />
    </g>
  );
}

function FaceSide({ look }: { look: Look }) {
  const ink = mix(look.hair, '#1a1210', 0.5);
  const lip = skinLine(look.skin);
  return (
    <g>
      <path d="M10 20.8 Q13.6 19.4 17 21" stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Eye x={14.2} y={29} rx={2} ink={ink} />
      <path d="M17 41 Q19 41.6 20.4 40.6" stroke={lip} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <ellipse cx={11} cy={37} rx={3.6} ry={2.1} fill="#e8786a" opacity={0.22} />
    </g>
  );
}

/* ───────── hair ───────── */

function HairBack({ look, view }: { look: Look; view: View }) {
  const c = look.hair;
  if (look.hairStyle === 'long') {
    const d =
      view === 'front'
        ? 'M-25 14 C-28 -6 -14 -14 0 -14 C14 -14 28 -6 25 14 C26 40 28 60 26 77 C16 82 -16 82 -26 77 C-28 60 -26 40 -25 14Z'
        : view === 'side'
          ? 'M-18 12 C-21 -8 -2 -14 8 -12 C20 -10 24 4 21 16 L8 20 L-2 34 C-4 50 -3 66 -1 78 C-10 81 -18 77 -21 70 C-25 50 -23 30 -18 12Z'
          : 'M-22 10 C-28 -6 -14 -14 2 -13 C20 -12 29 2 27 20 C26 40 28 58 24 76 C14 82 -12 82 -24 76 C-28 60 -26 36 -22 10Z';
    return (
      <Part d={d} c={c}>
        <Sh d="M-30 40 L40 40 L40 90 L-30 90Z" k={1.2} />
        <Ln d={view === 'front' ? 'M-18 50 Q-20 62 -18 74 M18 50 Q20 62 18 74' : 'M-16 48 Q-18 62 -15 76 M16 52 Q18 64 16 74'} c={c} />
      </Part>
    );
  }
  if (look.hairStyle === 'bun') {
    return (
      <g>
        <Part d={scallop(ring(-3, -16, 13, 11.5, 11, 0.3))} c={c}>
          <Sh d="M2 -24 C10 -20 12 -10 6 -4 L20 -4 L20 -30Z" />
        </Part>
        <Part d={scallop(ring(2, 16, 24, 24, 16, 0.2), -0.4)} c={c} />
      </g>
    );
  }
  if (look.hairStyle === 'messy') return <Part d="M-22 14 C-26 -4 -12 -14 4 -13 C20 -12 28 0 27 16 C25 26 20 30 14 30 L-18 36 C-22 30 -22 22 -22 14Z" c={c} />;
  return <Part d="M-21 16 C-24 0 -10 -10 4 -10 C18 -10 27 0 26 14 C24 24 16 28 8 28 L-18 34 C-21 28 -21 22 -21 16Z" c={c} />;
}

function HairFront({ look, view }: { look: Look; view: View }) {
  const c = look.hair;
  const shine = (d: string) => <Hi d={d} k={0.8} />;
  if (look.hairStyle === 'long') {
    if (view === 'front')
      return (
        <g>
          <Part d="M-23 26 C-25 2 -12 -10 0 -10 C12 -10 25 2 23 26 C21 18 18 12 14 10 C10 15 4 17 -2 16 C-6 14 -8 12 -9 10 C-13 15 -17 18 -18 27 C-20 25 -22 25 -23 26Z" c={c}>
            {shine('M-14 -2 C-8 -6 -2 -6 2 -5 C-4 -3 -10 0 -13 3Z')}
          </Part>
          <Part d="M-22 16 C-26 26 -25 42 -22 54 C-20 56 -18 54 -18 50 C-20 40 -20 28 -18 18Z" c={c} />
          <Part d="M22 16 C26 26 25 42 22 54 C20 56 18 54 18 50 C20 40 20 28 18 18Z" c={c} />
        </g>
      );
    if (view === 'side')
      return (
        <Part d="M-17 24 C-19 2 -4 -10 8 -9 C20 -8 25 4 22 18 C18 12 13 10 10 12 C6 14 2 18 -2 22 C-4 26 -8 30 -12 30Z" c={c}>
          {shine('M-6 -4 C0 -8 8 -8 12 -6 C6 -4 0 -2 -4 1Z')}
        </Part>
      );
    return (
      <g>
        <Part d="M-21 26 C-24 4 -10 -9 4 -9 C19 -9 28 3 26 22 C22 14 18 10 13 9 C10 15 4 18 -3 17 C-6 15 -7 13 -8 11 C-11 16 -14 20 -15 28 C-17 25 -19 25 -21 26Z" c={c}>
          {shine('M-10 -2 C-4 -6 4 -6 8 -5 C2 -3 -4 0 -8 3Z')}
        </Part>
        <Part d="M21 14 C26 22 26 38 23 52 C22 56 20 56 19 52 C21 40 21 26 18 16Z" c={c} />
      </g>
    );
  }
  if (look.hairStyle === 'bun')
    return (
      <Part d={scallop([[-20, 24], [-21, 14], [-16, 4], [-8, -2], [2, -4], [12, -2], [20, 4], [24, 14], [24, 20], [18, 14], [10, 12], [2, 13], [-6, 14], [-13, 17]], -0.3)} c={c}>
        {shine('M-8 2 C-2 -1 6 -1 10 0 C4 2 -2 4 -6 6Z')}
      </Part>
    );
  if (look.hairStyle === 'messy')
    return (
      <g>
        <Part d="M-21 26 C-25 6 -12 -10 4 -10 C20 -10 29 2 26 20 Q24 15 21 17 Q20 11 15 13 Q12 8 7 12 Q3 7 -1 12 Q-6 9 -9 14 Q-13 14 -15 20 Q-18 22 -21 26Z" c={c}>
          {shine('M-8 -3 C-2 -7 6 -7 10 -6 C4 -3 -2 -1 -6 1Z')}
        </Part>
        <Ln d="M-6 -9 Q-2 -16 4 -11 M8 -10 Q13 -15 15 -8" c={c} w={1.4} o={1} />
      </g>
    );
  return <Part d="M-20 26 C-22 14 -18 6 -10 4 L18 4 C22 8 24 14 24 20 C20 16 14 14 8 14 C2 14 -6 15 -12 18 C-16 20 -18 23 -20 26Z" c={c} />;
}

function Extras({ look, view }: { look: Look; view: View }) {
  if (look.extra === 'clip') {
    const x = view === 'front' ? -13 : view === 'side' ? 2 : -9;
    return <Part d={`M${x - 5} 6 L${x + 4} 2.6 L${x + 5.4} 5.4 L${x - 3.6} 8.8Z`} c={look.extraC!} lw={1.2} />;
  }
  if (look.extra === 'glasses') {
    const ink = look.extraC!;
    return (
      <g fill="none" stroke={ink} strokeWidth={1.4}>
        <path d="M-6 26 C-6 23 -2 22.4 2 22.6 C5.6 22.8 6.4 25 6 28.6 C5.6 32 3 33.6 0 33.4 C-4 33 -6.4 30 -6 26Z" fill="#fff" fillOpacity={0.18} />
        <path d="M10.4 26 C10.6 23.2 13 22.6 15.6 22.8 C18 23 18.8 25 18.4 28.6 C18 31.8 16.4 33.2 14 33 C11.4 32.8 10.2 30 10.4 26Z" fill="#fff" fillOpacity={0.18} />
        <path d="M6 26.4 Q8.2 25 10.4 26.4 M-6 26.6 L-17 25" />
      </g>
    );
  }
  if (look.extra === 'beanie') {
    const c = look.extraC!;
    return (
      <g>
        <Part d="M-22 12 C-24 -6 -8 -17 4 -17 C18 -17 29 -7 27 10 C18 6 -12 6 -22 12Z" c={c}>
          <Sh d="M14 -16 C24 -10 28 0 27 10 L34 10 L34 -20Z" />
        </Part>
        <Part d="M-23.5 11 C-12 4.6 16 4 28 9.4 L28.6 16 C16 10.6 -12 11.4 -23 18Z" c={mix(c, '#000000', 0.08)}>
          <Ln d="M-18 10 L-17.6 16 M-12 8.6 L-11.6 14.4 M-6 7.6 L-5.8 13.4 M0 7 L0 12.8 M6 7 L6 12.6 M12 7.4 L12 13 M18 8 L18 13.6 M23.6 8.8 L23.6 14.6" c={c} o={0.6} />
        </Part>
      </g>
    );
  }
  return null;
}

/* ───────── head ───────── */

function Head({ look, view, tilt = 0 }: { look: Look; view: View; tilt?: number }) {
  const dir = useDir();
  const s = look.skin;
  const face =
    view === 'front'
      ? 'M-21 22 C-21 4 -10 -3 0 -3 C10 -3 21 4 21 22 C21 36 13 46 0 48 C-13 46 -21 36 -21 22Z'
      : view === 'side'
        ? 'M-14 22 C-15 6 -4 -3 6 -3 C16 -2 21 8 21 20 C21 24 24 27 24.4 29.6 C24 31.6 21.6 32 21.4 34 C21.6 37.6 19.6 40 18.4 42.4 C16 46.4 10 48 4 47 C-4 46 -12 38 -14 22Z'
        : 'M-19 22 C-20 6 -8 -2 3 -2 C16 -2 24 9 23 23 C23 34 18 43 8 47 C2 49 -6 48 -11 44 C-17 39 -19 31 -19 22Z';
  const ears =
    view === 'front'
      ? ['M-20 25 C-26 23 -27 33 -22 36 C-20 37 -19 35 -19 33Z', 'M20 25 C26 23 27 33 22 36 C20 37 19 35 19 33Z']
      : view === 'side'
        ? ['M-4 24 C-10 22 -11 34 -5 36 C-2 37 0 35 -1 32 C-1 29 -2 26 -4 24Z']
        : ['M-18 24 C-24 22 -25 32 -21 35 C-19 36 -17 34 -17 32Z'];
  const hs = dir.headScale;
  return (
    <g transform={`translate(2 47) scale(${hs}) rotate(${tilt}) translate(-2 -47)`}>
      {ears.map((d) => (
        <Part key={d} d={d} c={s} lw={dir.lw * 0.85} />
      ))}
      <Part d={face} c={s} lw={dir.lw}>
        <Sh d={view === 'front' ? 'M10 -4 C22 6 24 30 14 46 L30 50 L30 -6Z' : view === 'side' ? 'M-16 20 C-10 32 -2 42 8 48 L-20 50Z' : 'M14 -4 C26 10 26 34 10 48 L30 50 L30 -6Z'} k={0.7} />
      </Part>
      {view === 'front' ? <FaceFront look={look} /> : view === 'side' ? <FaceSide look={look} /> : <FaceThree look={look} />}
      <HairFront look={look} view={view} />
      <Extras look={look} view={view} />
    </g>
  );
}

/** Back-of-head hair, drawn behind the body. */
function HeadBack({ look, view }: { look: Look; view: View }) {
  const hs = useDir().headScale;
  return (
    <g transform={`translate(2 47) scale(${hs}) translate(-2 -47)`}>
      <HairBack look={look} view={view} />
    </g>
  );
}

/* ───────── hands ───────── */

function HandHang({ x, y, c, flip = false }: { x: number; y: number; c: string; flip?: boolean }) {
  // relaxed hanging hand: back of hand to the viewer, fingers gently curled, thumb forward
  return (
    <g transform={`translate(${x} ${y}) ${flip ? 'scale(-1 1)' : ''}`}>
      <Part d="M-5 -1 C-7 5 -6.4 12 -3 16 C-0.6 18.6 3 18.4 4.6 15.6 C5.8 13 5.6 9.6 4.8 7 C6.8 6.6 8.4 4.8 7.6 2.6 L5 -1.4Z" c={c} lw={1.3} />
      <Ln d="M-2.6 12.6 Q-0.6 14.6 2 13.6 M3.6 5.6 Q5.2 4.6 6 2.8" c={c} w={0.9} o={0.6} />
    </g>
  );
}

/* ───────── tops ───────── */

const TORSO = {
  three: 'M-7 55 C-15 56 -23 59 -26 66 C-29 77 -27 93 -24 107 C-23 112 -20 114 -15 114 L17 115 C21 115 23 112 23 107 C24 92 25 76 22 65 C19 58 13 55 7 55Z',
  threeBig: 'M-8 54 C-17 55 -26 59 -29 67 C-32 80 -30 98 -28 116 C-27 121 -23 123 -18 123 L20 124 C24 124 27 121 27 116 C28 98 28 78 25 66 C22 58 14 54 7 54Z',
  front: 'M-8 55 C-18 56 -26 59 -28 66 C-30 78 -28 94 -25 107 C-24 112 -20 114 -15 114 L15 114 C20 114 24 112 25 107 C28 94 30 78 28 66 C26 59 18 56 8 55Z',
  side: 'M-6 55 C-12 56 -16 62 -16 72 C-16 88 -14 100 -12 114 L12 114 C14 100 16 84 14 70 C13 60 8 56 2 55Z',
};

function Top({ look, view }: { look: Look; view: View }) {
  const c = look.top;
  const big = view === 'three' && look.topKind === 'sweater';
  const d = view === 'front' ? TORSO.front : view === 'side' ? TORSO.side : big ? TORSO.threeBig : TORSO.three;
  const hem = big ? 118 : 110;
  return (
    <g>
      <Part d={d} c={c}>
        <Sh d={view === 'side' ? 'M4 54 C12 62 16 80 14 114 L30 114 L30 50Z' : 'M12 54 C21 60 27 72 27 90 C27 104 25 114 20 126 L34 126 L34 50Z'} />
        <Sh d={`M-34 ${hem - 6} C-10 ${hem - 2} 10 ${hem - 2} 34 ${hem - 6} L34 130 L-34 130Z`} k={0.6} />
        <Hi d="M-22 64 C-18 60 -12 58 -8 58 C-14 62 -18 66 -20 72Z" />
        {view !== 'side' && <Ln d="M-19 82 Q-15 87 -17 93 M14 86 Q11 90 13 96" c={c} />}
        {look.topKind === 'cardigan' && view !== 'side' && (
          <>
            <Part d={view === 'front' ? 'M-6 56 C-2 61 2 61 6 56 C5 72 4 92 4 114 L-4 114 C-4 92 -5 72 -6 56Z' : 'M-5 56 C-1 60 4 60 8 56 C7 72 6 92 7 115 L-1 115 C-2 92 -3 72 -5 56Z'} c={look.inner} lw={1.2} />
            {[70, 84, 98].map((y) => (
              <circle key={y} cx={view === 'front' ? -5 : -2.6} cy={y} r={1.3} fill={mix(c, '#3a2010', 0.45)} />
            ))}
            <Part d={view === 'front' ? 'M-22 92 L-11 92.6 L-11.4 102 L-22 101.4Z' : 'M-21 92 L-11 92.8 L-11.2 102 L-21 101.2Z'} c={c} lw={1.1} />
            <Ln d={`M-26 ${hem - 3} C-10 ${hem} 10 ${hem + 1} 25 ${hem - 2}`} c={c} />
          </>
        )}
        {look.topKind === 'cardigan' && view === 'side' && <Part d="M8 57 C13 64 15 76 14 90 C14 100 13 108 12 114 L9 114 C10 100 10 80 8 57Z" c={look.inner} lw={1.1} />}
        {look.topKind === 'sweater' && (
          <>
            <Ln d="M-14 70 C-11 80 -16 90 -13 102 M11 70 C14 80 9 90 12 102" c={c} w={1.6} o={0.5} />
            <Ln d={`M-30 ${hem - 1} C-12 ${hem + 2} 10 ${hem + 3} 28 ${hem}`} c={c} />
          </>
        )}
        {look.topKind === 'hoodie' && (
          <>
            <Part d="M-14 94 C-8 92 8 93 14 94 L17 110 L-16 109Z" c={c} lw={1.2}>
              <Sh d="M10 92 L20 92 L20 112 L12 112Z" />
            </Part>
            <Ln d="M-1 60 Q-2 70 -2.6 78 M7 60 Q7.6 68 7.4 76" c={c} w={1.3} o={1} />
            <circle cx={-2.6} cy={79} r={1.4} fill={look.inner} stroke={mix(c, '#1a1010', 0.5)} strokeWidth={0.8} />
            <circle cx={7.4} cy={77} r={1.4} fill={look.inner} stroke={mix(c, '#1a1010', 0.5)} strokeWidth={0.8} />
          </>
        )}
        {look.topKind === 'jacket' && (
          <>
            <Part d="M-6 56 C-2 60 4 60 8 56 L9 115 L-4 115Z" c={look.inner} lw={1.1} />
            <Part d="M-18 70 L-9 70.6 L-9.4 78 L-18 77.4Z" c={c} lw={1.1} />
            <Ln d="M-4 60 L-4 114 M9 60 L9 114" c={c} w={1.4} o={0.9} />
          </>
        )}
      </Part>
      {look.topKind === 'jacket' && view === 'three' && (
        <>
          <Part d="M-7 55 L-13 59 L-5 74 L-3.6 60Z" c={c} lw={1.2} />
          <Part d="M8 55 L13.6 58.6 L9 70 L8 60Z" c={c} lw={1.2} />
        </>
      )}
      {look.topKind === 'sweater' && <Part d="M-9 54 C-5 62 6 62 9 54 C6 52 -6 52 -9 54Z" c={mix(c, '#000000', 0.06)} lw={1.2} />}
    </g>
  );
}

function Hood({ look }: { look: Look }) {
  if (look.topKind !== 'hoodie') return null;
  return (
    <Part d="M-17 57 C-21 46 -8 41 2 43 C14 43 22 47 19 58 C12 53 -6 53 -17 57Z" c={mix(look.top, '#000000', 0.05)}>
      <Sh d="M-20 50 C-8 46 8 46 22 50 L22 60 L-20 60Z" k={1.4} />
    </Part>
  );
}

/* ───────── arms ───────── */

function cuffC(look: Look) {
  return look.topKind === 'sweater' || look.topKind === 'hoodie' ? mix(look.top, '#000000', 0.06) : look.top;
}

function ArmsStandThree({ look, far }: { look: Look; far: boolean }) {
  const c = look.top;
  if (far)
    return (
      <g>
        <Part d="M16 60 C24 62 28 72 28 84 C29 96 28 106 26 114 L18 114 C19 104 19 94 18 86Z" c={mix(c, '#000000', 0.06)} />
        <HandHang x={22} y={114} c={look.skin} flip />
      </g>
    );
  return (
    <g>
      <HandHang x={-26} y={118} c={look.skin} />
      <Part d="M-24 62 C-31 66 -34 78 -34 90 C-34 100 -33 110 -31.4 118 L-21 119 C-22 110 -22 100 -22 92 C-21 84 -19 74 -17 68Z" c={c}>
        <Sh d="M-26 92 C-24 100 -24 110 -22 120 L-14 120 L-14 60Z" />
        <Hi d="M-30 70 C-32 78 -33 86 -33 92 C-31 84 -29 76 -26 70Z" />
        <Ln d="M-33 91 Q-30 93 -27 91.6" c={c} />
      </Part>
      <Part d="M-31.8 113 L-21.2 114 L-21 119.4 L-31.4 118.6Z" c={cuffC(look)} lw={1.2} />
    </g>
  );
}

function ArmsFront({ look }: { look: Look }) {
  const c = look.top;
  return (
    <g>
      <HandHang x={-28.6} y={117} c={look.skin} />
      <Part d="M-26 62 C-33 68 -35 82 -35 94 C-35 104 -34 112 -33 118 L-24 118 C-25 110 -25 100 -24 92 C-23 84 -22 74 -20 68Z" c={c}>
        <Sh d="M-27 92 C-25 100 -25 110 -24 120 L-18 120 L-18 60Z" />
        <Ln d="M-34 92 Q-31 94 -28 92.6" c={c} />
      </Part>
      <Part d="M-33.6 113 L-24.2 113.4 L-24 118.4 L-33.2 118Z" c={cuffC(look)} lw={1.2} />
      {/* near-side arm bent, notebook held against the hip */}
      <Part d="M26 62 C33 68 35 80 34 92 L25 93 C25 82 23 74 20 68Z" c={c}>
        <Sh d="M28 70 C32 80 33 88 32 96 L40 96 L40 60Z" />
      </Part>
      <Part d="M6 92 L23 90 L25 112 L8 114Z" c={look.extraC ?? '#c2643a'} lw={1.3}>
        <Hi d="M8 94 L22 92.4 L22.4 95 L8.4 96.4Z" />
      </Part>
      <Part d="M34 90 C33 99 27 105 20 107.4 L17.6 99.6 C22 98 25 95 25.4 91Z" c={c} />
      <Part d="M13.6 98.6 C17 96 21.6 97.4 22 101.6 C22.4 105.6 18.6 108.4 15 107 C13 106.2 12.4 104 13 102 C11.4 101.6 11 99.6 13.6 98.6Z" c={look.skin} lw={1.3} />
    </g>
  );
}

function ArmSide({ look }: { look: Look }) {
  const c = look.top;
  return (
    <g>
      <HandHang x={2} y={116} c={look.skin} />
      <Part d="M-8 60 C-14 64 -14 76 -12 88 C-10 100 -6 110 -2 118 L6.4 116 C2.6 106 0.4 96 0.4 86 C0.4 76 1 66 -1 61Z" c={c}>
        <Sh d="M0 62 C2 80 2 100 8 118 L14 118 L14 60Z" />
        <Ln d="M-12 87 Q-8 89 -4 87" c={c} />
      </Part>
      <Part d="M-3.6 112.6 L5 111 L6.6 116.4 L-1.8 118.4Z" c={cuffC(look)} lw={1.2} />
    </g>
  );
}

/** Seated, forearms forward on the desk (typing / writing). Coordinates in the upper-body frame. */
function ArmsDesk({ look, far }: { look: Look; far: boolean }) {
  const c = look.top;
  if (far)
    return (
      <g>
        <Part d="M17 62 C25 66 28 76 27 86 L33 90 C38 92 42 92 46 91 L46 82 C40 83 34 82 30 80 L28 70Z" c={mix(c, '#000000', 0.07)} />
        <g>
          <Anim type="translate" v={['0 0', '0 -1.4', '0 0', '0 -0.6', '0 0']} dur={0.62} begin={-0.3} />
          <Part d="M45 81.6 C50 80.4 55 82 56 86 C56.6 89.6 53 92 48.6 91.6 L45.4 91Z" c={look.skin} lw={1.3} />
        </g>
      </g>
    );
  return (
    <g>
      <Part d="M-26 64 C-31 76 -28 90 -19 97 L-8 91 C-13 85 -16 76 -15 68Z" c={c}>
        <Sh d="M-20 70 C-18 80 -14 88 -8 92 L-6 70Z" />
      </Part>
      <Part d="M-19 97 C-7 103.4 11 103.4 25 99.4 L24 89 C11 92 -1 92 -9 89Z" c={c}>
        <Sh d="M-14 98 C0 104 14 103 26 100 L26 106 L-14 106Z" />
        <Ln d="M-10 92 Q-12 96 -10 99" c={c} />
      </Part>
      <Part d="M21.4 89.2 L25.4 88.8 L26 99.4 L22 99.8Z" c={cuffC(look)} lw={1.1} />
      <g>
        <Anim type="translate" v={['0 0', '0 -1.6', '0 0', '0 -0.8', '0 0']} dur={0.55} />
        <Part d="M25 88.6 C30.6 86.4 37 88 39 92.6 C40 96.6 36.4 100 30.6 100 L25.6 99.4Z" c={look.skin} lw={1.3} />
        <Ln d="M29 87.6 C30.4 85 33.4 85 34.4 87.6 M33 95.6 Q35.6 96.6 37.4 95" c={look.skin} w={0.9} o={0.7} />
      </g>
    </g>
  );
}

/** Standing, reading an open book held at chest height (3/4). Page turns every ~8s. */
function ArmsRead({ look, far }: { look: Look; far: boolean }) {
  const c = look.top;
  const cover = look.extraC === '#2a2140' ? '#9c8fc4' : (look.extraC ?? '#9c8fc4');
  if (far)
    return <Part d="M16 60 C24 62 28 70 28 80 L30 84 L22 86 C20 80 19 72 18 66Z" c={mix(c, '#000000', 0.07)} />;
  return (
    <g>
      <Part d="M-24 62 C-31 68 -34 80 -31 93 L-21 94 C-21 86 -20 76 -17 68Z" c={c}>
        <Sh d="M-24 80 C-22 88 -22 92 -20 96 L-14 96 L-14 70Z" />
        <Hi d="M-30 72 C-32 80 -32 86 -31 90 C-29 84 -28 78 -26 72Z" />
      </Part>
      {/* the open book */}
      <g transform="rotate(-8 12 80)">
        <Part d="M-3 70 L12 74 L28 68 L28 86 L12 92 L-3 88Z" c={cover} lw={1.3} />
        <Part d="M-1 71 L12 75 L12 89.6 L-1 86Z" c="#f6f1ea" lw={1}>
          <Ln d="M1 75 L10 77.6 M1 78.6 L10 81.2 M1 82.2 L8 84.4" c="#d8cfc4" w={0.8} o={0.9} />
        </Part>
        <Part d="M12 75 L26 69.6 L26 84 L12 89.6Z" c="#fbf7f1" lw={1}>
          <Ln d="M14 77.4 L24 73.6 M14 81 L24 77.2 M14 84.6 L21 82" c="#d8cfc4" w={0.8} o={0.9} />
        </Part>
        <g>
          <Anim type="scale" v={['1 1', '1 1', '-1 1', '-1 1']} kt={[0, 0.86, 0.94, 1]} dur={8} />
          <path d="M0 0 L14 -5.4 L14 9 L0 14.6Z" transform="translate(12 75)" fill="#fffdf8" stroke={mix('#fbf7f1', '#2a2140', 0.5)} strokeWidth={0.8}>
            <Tween attr="opacity" v={[0, 0, 1, 1, 0]} kt={[0, 0.85, 0.87, 0.95, 0.97]} dur={8} />
          </path>
        </g>
      </g>
      <Part d="M-31 92 C-26 98 -14 94 -4 86 L-8 78 C-14 83 -19 85 -22 85Z" c={c}>
        <Sh d="M-30 94 C-22 98 -12 94 -2 88 L-2 96 L-30 96Z" />
      </Part>
      <Part d="M-7 77.6 C-3 74 3 75.6 3.6 80 C4 84.6 0 87.6 -4 86.4 C-6.6 85.6 -8 83 -7.6 80.6Z" c={look.skin} lw={1.3} />
      <Part d="M24.6 76.6 C28.6 74.6 32.6 77 32 81 C31.4 85 27.6 85.6 25.4 83.6Z" c={look.skin} lw={1.3} />
    </g>
  );
}

/** Seated with a mug held in both hands; a slow sip every ~9s (forearm rotates at the elbow). */
function ArmsMug({ look }: { look: Look }) {
  const c = look.top;
  const mug = '#e9b072';
  return (
    <g>
      <Part d="M-25 64 C-31 76 -29 90 -22 96 L-12 92 C-16 86 -17 76 -16 68Z" c={c}>
        <Sh d="M-20 72 C-18 82 -16 90 -12 94 L-8 72Z" />
      </Part>
      <g>
        <Anim type="rotate" v={['0 -17 94', '0 -17 94', '-16 -17 94', '-16 -17 94', '0 -17 94']} kt={[0, 0.62, 0.72, 0.84, 1]} dur={9} />
        <Part d="M-22 96 C-14 100 -2 92 5 84 L-1 76.6 C-6 82 -12 87.6 -15 88Z" c={c}>
          <Sh d="M-20 98 C-10 98 0 92 6 86 L8 96 L-20 100Z" />
        </Part>
        <Part d="M2 66 L15 66 L14.4 81 C14.4 83 2.6 83 2.6 81Z" c={mug} lw={1.3}>
          <Hi d="M3.6 67.6 L6 67.6 L6 80 L4 80Z" />
          <Sh d="M11 66 L16 66 L16 84 L11 84Z" />
        </Part>
        <path d="M15 70 C20 70 20 77 14.6 77" stroke={mix(mug, '#2a2140', 0.55)} strokeWidth={1.4} fill="none" />
        <g fill="none" stroke="#fff" strokeWidth={1.2} strokeLinecap="round">
          <path d="M6 62 C4 58 9 56 7 51">
            <Tween attr="opacity" v={[0, 0.7, 0]} dur={3.2} />
            <Anim type="translate" v={['0 2', '0 -3']} dur={3.2} />
          </path>
          <path d="M11 62 C9 58 14 56 12 51">
            <Tween attr="opacity" v={[0, 0.6, 0]} dur={3.2} begin={-1.4} />
            <Anim type="translate" v={['0 2', '0 -3']} dur={3.2} begin={-1.4} />
          </path>
        </g>
        <Part d="M-3 72.6 C1 70 5.6 72 5.4 76.6 C5.2 81 1 82.6 -2 81 C-4.4 79.6 -4.6 75 -3 72.6Z" c={look.skin} lw={1.3} />
        <Part d="M12.4 71.6 C16 70 19.4 72.4 18.6 76 C18 79.6 14.6 80 12.8 78.4Z" c={look.skin} lw={1.3} />
      </g>
    </g>
  );
}

/* ───────── legs & shoes ───────── */

function Shoe({ d, sole, look }: { d: string; sole: string; look: Look }) {
  const light = mix(look.shoe, '#ffffff', 0.0) && parseInt(look.shoe.slice(1), 16) > 0xb0b0b0;
  return (
    <Part d={d} c={look.shoe}>
      <Sh d="M-60 196 L60 196 L60 210 L-60 210Z" k={1.2} />
      <Hi d="M-16 188 C-12 186.6 -8 187 -6 188.6 C-10 189 -13 190 -15 191Z" />
      <Ln d={sole} c={look.shoe} w={light ? 1.6 : 1.1} o={light ? 0.9 : 0.6} />
    </Part>
  );
}

function LegsStandThree({ look }: { look: Look }) {
  const b = look.bottom;
  const skirt = look.bottomKind === 'skirt';
  const wide = look.bottomKind === 'wide';
  const nearShoe = 'M-18.5 185 C-20.5 191 -19 198 -13 199 L1 199 C5 199 7 196 5 193 C2 190 -3 189 -5 185Z';
  const farShoe = 'M13 181 C12 187 14 192 19 193 L31 192 C34 191 34 187 31 185 C28 184 26 183 25 180Z';
  const shoes = (
    <>
      <Shoe d={farShoe} sole="M13 189.6 C18 192.4 26 192.4 33 190" look={look} />
      <Shoe d={nearShoe} sole="M-19.4 194.6 C-14 198.4 -2 199 5.4 196.6" look={look} />
    </>
  );
  if (skirt)
    return (
      <g>
        <Part d="M6 146 C9 160 12 172 14 185 L21 183 C20 170 18 158 16 145Z" c={mix(look.skin, '#000000', 0.08)} />
        <Part d="M12.6 175 L20 174 L21 183 L14 185Z" c={look.sock} lw={1.1} />
        <Part d="M-17 142 C-17 160 -16 176 -15 189 L-7 189 C-7 175 -7 160 -6 144Z" c={look.skin}>
          <Sh d="M-10 140 C-9 160 -9 176 -8 190 L0 190 L0 140Z" />
        </Part>
        <Part d="M-15.6 178 L-7 178 L-7 189 L-15 189Z" c={look.sock} lw={1.1} />
        {shoes}
        <Part d="M-21 104 L21 106 C25 120 28 134 30 146 C14 151 -14 151 -28 145 C-26 132 -24 118 -21 104Z" c={b}>
          <Sh d="M10 104 C16 120 20 136 22 152 L34 152 L34 100Z" />
          <Hi d="M-20 108 C-22 120 -24 132 -25 142 L-22 142 C-21 130 -19 118 -17 108Z" />
          <Ln d="M-12 108 L-17 147 M-3 108 L-5 149.6 M6 108 L8 149.6 M14 108 L20 148" c={b} />
        </Part>
      </g>
    );
  const near = wide ? 'M-21 110 C-23 130 -23 160 -22 190 L-3 190 C-3 168 -2 140 1 118Z' : 'M-21 110 C-22 128 -20 146 -18 158 C-17 170 -17 180 -17 189 L-5 189 C-5 179 -5 168 -6 156 C-6 142 -3 128 1 118Z';
  const farL = wide ? 'M0 118 C4 140 8 165 11 186 L28 184 C27 160 24 135 22 112Z' : 'M0 118 C4 130 7 142 9 152 C10 164 12 175 14 185 L25 183 C24 172 23 162 22 152 C21 138 22 124 22 112Z';
  return (
    <g>
      <Part d={farL} c={mix(b, '#000000', 0.08)}>
        <Ln d={wide ? 'M8 140 Q12 150 12 166' : 'M10 150 Q14 153 20 151'} c={b} />
      </Part>
      {shoes}
      <Part d={near} c={b}>
        <Sh d="M-8 116 C-6 140 -6 164 -4 192 L4 192 L4 116Z" />
        <Hi d="M-20 116 C-21 130 -20 146 -18 156 L-16 156 C-17 144 -18 130 -17 116Z" />
        <Ln d={wide ? 'M-12 124 L-12 188' : 'M-16 154 Q-12 156.4 -8 154 M-17 180 Q-11 182 -6 180'} c={b} />
        {look.bottomKind === 'jeans' && <Ln d="M-19 122 C-19 140 -17 160 -16 182" c={b} o={0.5} />}
      </Part>
      {look.bottomKind === 'jeans' && (
        <>
          <Part d="M-17.4 182 L-5 182 L-5 189 L-17.2 189Z" c={mix(b, '#ffffff', 0.12)} lw={1.1} />
          <Part d="M14 178.6 L24.6 176.6 L25 183 L14.8 185Z" c={mix(b, '#ffffff', 0.06)} lw={1.1} />
        </>
      )}
      <Part d="M-22 106 L22 108 L23 118 C12 123 -10 123 -22 117Z" c={b}>
        <Ln d="M0 109 L1 120" c={b} />
      </Part>
    </g>
  );
}

function LegsFront({ look }: { look: Look }) {
  const b = look.bottom;
  return (
    <g>
      <Part d="M4 145 C5 158 6 170 8 188 L16 188 C15 172 14 158 13 144Z" c={mix(look.skin, '#000000', 0.06)} />
      <Part d="M-14 144 C-14 160 -13 176 -12 189 L-4 189 C-4 176 -4 160 -3 145Z" c={look.skin}>
        <Sh d="M-7 144 L0 144 L0 190 L-6 190Z" />
      </Part>
      <Part d="M-13 178 L-4.2 178 L-4 189 L-12 189Z" c={look.sock} lw={1.1} />
      <Part d="M7.4 177 L15.4 177 L16 188 L8 188Z" c={look.sock} lw={1.1} />
      <Shoe d="M6 185 C4 191 7 197 12 197 C18 197 19.4 192 17 186Z" sole="M5.4 192.6 Q11 196 18.4 192" look={look} />
      <Shoe d="M-14 186 C-16 192 -14 198 -8 198 C-2 198 0 194 -2 188Z" sole="M-15 193.6 Q-8 197 -0.6 193.6" look={look} />
      <Part d="M-22 104 L22 104 C26 118 29 132 31 146 C14 151 -14 151 -31 146 C-29 132 -26 118 -22 104Z" c={b}>
        <Sh d="M12 104 C18 120 22 136 24 152 L34 152 L34 100Z" />
        <Ln d="M-14 108 L-20 148 M-5 108 L-7 150 M5 108 L7 150 M14 108 L20 148" c={b} />
      </Part>
    </g>
  );
}

function LegsSide({ look }: { look: Look }) {
  const b = look.bottom;
  return (
    <g>
      <Part d="M-12 144 C-12 160 -11 176 -11 188 L-4 188 L-4 144Z" c={mix(look.skin, '#000000', 0.08)} />
      <Shoe d="M-13 184 C-14 190 -12 195 -8 195 L5 195 L3 186Z" sole="M-13.6 192 L5 192.6" look={look} />
      <Part d="M-6 144 C-6 160 -5 176 -4 189 L4 189 C4 176 4 160 4 144Z" c={look.skin} />
      <Part d="M-4.6 178 L4 178 L4 189 L-4 189Z" c={look.sock} lw={1.1} />
      <Shoe d="M-6 185 C-7 192 -5 198 0 198 L14 198 C17 198 18 195 16 193 C12 191 8 190 4 185Z" sole="M-6.6 194.6 C0 197.6 10 197.6 17.4 195.6" look={look} />
      <Part d="M-14 104 L13 104 C18 118 22 134 24 146 C10 150 -10 150 -20 146 C-18 132 -16 118 -14 104Z" c={b}>
        <Sh d="M-20 104 L-8 104 C-12 120 -14 136 -14 152 L-24 152Z" k={0.7} />
        <Ln d="M-8 108 L-12 148 M2 108 L4 149 M10 108 L16 147" c={b} />
      </Part>
    </g>
  );
}

/** Seated legs (3/4, facing right), thighs on the seat, shins down, feet flat. */
function LegsSit({ look }: { look: Look }) {
  const b = look.bottom;
  const skirt = look.bottomKind === 'skirt';
  const shin = skirt ? look.skin : b;
  return (
    <g>
      <Part d="M28 134 C30 150 32 168 33 182 L42 180 C42 166 41 150 39 132Z" c={mix(shin, '#000000', 0.1)} />
      {skirt && <Part d="M31.6 172 L41.6 171 L42 180 L33 182Z" c={look.sock} lw={1.1} />}
      <Shoe d="M31 178 C30 184 32 188 36 189 L47 188 C50 187 50 183 47 182 C44 181 42 180 42 177Z" sole="M31 186 C36 188.6 42 188.6 49 186.6" look={look} />
      <Part d="M-4 122 L30 122 C36 122 39 126 38 132 L34 136 L0 132Z" c={mix(skirt ? b : b, '#000000', 0.1)} />
      <Part d="M18 140 C19 156 19 172 19 186 L30 186 C30 172 31 156 31 138Z" c={shin}>
        <Sh d="M25 138 L34 138 L34 188 L26 188Z" />
      </Part>
      {skirt && <Part d="M19 176 L30 176 L30 186 L19 186Z" c={look.sock} lw={1.1} />}
      {look.bottomKind === 'jeans' && <Part d="M18.8 180 L30.2 180 L30.2 186.6 L19 186.6Z" c={mix(b, '#ffffff', 0.12)} lw={1.1} />}
      <Shoe d="M17 183 C16 189 18 194 23 195 L36 195 C39 194 40 190 37 188 C34 187 31 186 30 182Z" sole="M16.6 191.6 C22 194.6 30 195 38.6 192.6" look={look} />
      <Part d={skirt ? 'M-22 118 L22 120 C28 122 36 126 38 134 C38 142 32 146 24 146 L-14 144 C-22 140 -24 130 -22 118Z' : 'M-22 120 C-22 132 -18 140 -10 142 L20 143 C26 143 31 140 31 134 C31 128 27 124 20 124 L-6 122Z'} c={b}>
        <Sh d="M-30 138 C-10 142 10 144 40 142 L40 150 L-30 150Z" />
        <Hi d="M-16 122 C0 124 14 125 24 126 C14 127.4 0 127.4 -16 126Z" />
        {skirt ? <Ln d="M-6 124 L-8 143 M6 124 L6 144 M16 125 L20 145" c={b} /> : <Ln d="M14 130 Q20 134 26 132" c={b} />}
      </Part>
    </g>
  );
}

/* ───────── assembly ───────── */

export type Arms = 'hang' | 'read' | 'desk' | 'mug';

const BREATH = ['0 0', '0 -0.7', '0 0'];

/** Upper body rises a touch with each breath; legs stay planted. */
function Breathe({ children, begin = 0 }: { children: React.ReactNode; begin?: number }) {
  return (
    <g>
      <Anim type="translate" v={BREATH} dur={4.2} begin={begin} />
      {children}
    </g>
  );
}

export function Student({ look, view = 'three', pose = 'stand', arms, shadow = true }: { look: Look; view?: View; pose?: Pose; arms?: Arms; shadow?: boolean }) {
  const dir = useDir();
  const b = -(seed(look.name) % 40) / 10;
  if (pose === 'sit') {
    const a = arms ?? 'desk';
    return (
      <Ink>
        <g>
          <LegsSit look={look} />
          <g transform={`translate(0 16) rotate(${a === 'mug' ? -2 : 3} 0 110)`}>
            <Breathe begin={b}>
              <HeadBack look={look} view="three" />
              {a === 'desk' && <ArmsDesk look={look} far />}
              <Part d="M-7 40 C-7 48 -7 54 -8 60 L8 60 C7 54 6 48 6 42Z" c={look.skin}>
                <Sh d="M-10 40 C-4 50 4 50 10 42 L10 40Z" k={1.6} />
              </Part>
              <Top look={look} view="three" />
              <Hood look={look} />
              <Head look={look} view="three" tilt={a === 'desk' ? 4 : 0} />
              {a === 'desk' ? <ArmsDesk look={look} far={false} /> : <ArmsMug look={look} />}
            </Breathe>
          </g>
        </g>
      </Ink>
    );
  }
  const a = arms ?? 'hang';
  const [bx, by] = dir.body;
  const bodyT = `translate(0 199) scale(${bx} ${by}) translate(0 -199)`;
  const neckUp = -(199 - 50) * (by - 1);
  const three = view === 'three';
  return (
    <Ink>
      <g>
        {shadow && <ellipse cx={three ? 4 : 0} cy={198} rx={30} ry={4.4} fill={dir.shadeC} opacity={dir.shadeOp * 0.9} />}
        <Breathe begin={b}>
          <g transform={`translate(0 ${neckUp})`}>
            <HeadBack look={look} view={view} />
          </g>
        </Breathe>
        <g transform={bodyT}>
          <Breathe begin={b}>
            {three && (a === 'read' ? <ArmsRead look={look} far /> : <ArmsStandThree look={look} far />)}
          </Breathe>
          {three ? <LegsStandThree look={look} /> : view === 'front' ? <LegsFront look={look} /> : <LegsSide look={look} />}
          <Breathe begin={b}>
            <Part d={view === 'side' ? 'M-4 34 C-4 48 -4 54 -5 60 L7 60 C6 54 6 48 6 36Z' : 'M-7 34 C-7 48 -7 54 -8 60 L8 60 C7 54 6 48 6 36Z'} c={look.skin}>
              <Sh d="M-10 34 C-6 48 4 50 10 42 L10 34Z" k={1.6} />
            </Part>
            <Top look={look} view={view} />
            <Hood look={look} />
          </Breathe>
        </g>
        <Breathe begin={b}>
          <g transform={`translate(0 ${neckUp})`}>
            <Head look={look} view={view} tilt={a === 'read' ? 7 : 0} />
          </g>
        </Breathe>
        <g transform={bodyT}>
          <Breathe begin={b}>
            {three && (a === 'read' ? <ArmsRead look={look} far={false} /> : <ArmsStandThree look={look} far={false} />)}
            {view === 'front' && <ArmsFront look={look} />}
            {view === 'side' && <ArmSide look={look} />}
          </Breathe>
        </g>
      </g>
    </Ink>
  );
}
