/**
 * Concept scenes (480×300). Room: side-elevation study corner lit by a window
 * (left) and a desk lamp (right). Garden: layered hills, a proper cottage,
 * trees, a pond and the cast in place at true scale.
 */
import type { ReactNode } from 'react';
import { Grain, Hi, Ink, Ln, Part, Sh, mix, ring, scallop, useDir } from '@/assets/lofi/kit';
import { Student } from './student';
import { BunnyGrooming, CatCurled, FrogStone, FoxWrapped } from './pets';

function Panel({ children, label }: { children: ReactNode; label: string }) {
  return (
    <figure className="overflow-hidden rounded-lg">
      <svg viewBox="0 0 480 300" className="block w-full">
        {children}
        <Grain w={480} h={300} />
      </svg>
      <figcaption className="mt-1 text-[11px] opacity-70">{label}</figcaption>
    </figure>
  );
}

export function Canopy({ x, y, r, c }: { x: number; y: number; r: number; c: string }) {
  const dir = useDir();
  return (
    <g>
      <Part d={`M${x - 4} ${y + r * 0.6} C${x - 5} ${y + r * 1.2} ${x - 6} ${y + r * 1.7} ${x - 8} ${y + r * 2} L${x + 8} ${y + r * 2} C${x + 6} ${y + r * 1.7} ${x + 5} ${y + r * 1.2} ${x + 4} ${y + r * 0.6}Z`} c={dir.scene.woodDark} />
      <Part d={scallop(ring(x, y, r, r * 0.86, 11, 0.4), -0.42)} c={c}>
        <Sh d={`M${x + r * 0.2} ${y - r} C${x + r * 1.2} ${y - r * 0.4} ${x + r * 1.1} ${y + r} ${x - r * 0.2} ${y + r * 1.2} L${x + r * 2} ${y + r * 2} L${x + r * 2} ${y - r * 2}Z`} />
        <Hi d={`M${x - r * 0.7} ${y - r * 0.3} C${x - r * 0.5} ${y - r * 0.8} ${x} ${y - r * 0.9} ${x + r * 0.2} ${y - r * 0.8} C${x - r * 0.2} ${y - r * 0.6} ${x - r * 0.5} ${y - r * 0.3} ${x - r * 0.6} ${y}Z`} />
        <Ln d={`M${x - r * 0.5} ${y + r * 0.1} q${r * 0.1} ${-r * 0.16} ${r * 0.26} ${-r * 0.1} M${x + r * 0.1} ${y + r * 0.45} q${r * 0.1} ${-r * 0.16} ${r * 0.26} ${-r * 0.1}`} c={c} o={0.5} />
      </Part>
    </g>
  );
}

export function Books({ x, y, n = 5, h = 22 }: { x: number; y: number; n?: number; h?: number }) {
  const S = useDir().scene;
  let cx = x;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const w = 5 + ((i * 7) % 4);
        const hh = h - ((i * 5) % 7);
        const tilt = i === n - 1 ? -10 : 0;
        const el = (
          <g key={i} transform={`rotate(${tilt} ${cx} ${y})`}>
            <Part d={`M${cx} ${y} L${cx} ${y - hh} L${cx + w} ${y - hh} L${cx + w} ${y}Z`} c={S.book[i % S.book.length]} lw={1.1}>
              <Ln d={`M${cx + 1} ${y - hh + 4} L${cx + w - 1} ${y - hh + 4}`} c={S.book[i % S.book.length]} w={0.9} />
            </Part>
          </g>
        );
        cx += w + 0.6;
        return el;
      })}
    </g>
  );
}

export function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const S = useDir().scene;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[-34, -12, 10, 30, -50, 48].map((a, i) => (
        <g key={i} transform={`rotate(${a} 0 -12)`}>
          <Part d="M0 -12 C-6 -20 -5 -32 0 -38 C5 -32 6 -20 0 -12Z" c={i % 2 ? S.leaf : S.leafDark} lw={1.1} />
        </g>
      ))}
      <Part d="M-10 -14 L10 -14 L7.6 0 L-7.6 0Z" c={S.roof} lw={1.3}>
        <Sh d="M2 -14 L12 -14 L10 2 L0 2Z" />
        <Ln d="M-10 -10 L10 -10" c={S.roof} />
      </Part>
    </g>
  );
}

/* ───────── room ───────── */

export function StudyRoom() {
  const dir = useDir();
  const S = dir.scene;
  const look = dir.cast[0];
  const fig = 0.62;
  const ox = 250;
  const oy = 262 - 195 * fig;
  return (
    <Panel label="Study room · Mina typing, the cat asleep under the desk light">
      <rect width={480} height={300} fill={S.wall} />
      <rect y={168} width={480} height={64} fill={S.wallLow} />
      <rect y={164} width={480} height={6} fill={S.trim} stroke={inkOf(dir, S.trim)} strokeWidth={dir.lw * 0.6} />
      <rect y={230} width={480} height={70} fill={S.floor} />
      <g stroke={mix(S.floor, '#000000', 0.18)} strokeWidth={1}>
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M0 ${240 + i * 14} L480 ${240 + i * 14}`} opacity={0.5} />
        ))}
        {[60, 170, 300, 410, 110, 240, 360].map((x, i) => (
          <path key={x} d={`M${x} ${230 + (i % 5) * 14} l0 14`} opacity={0.4} />
        ))}
      </g>
      <rect y={228} width={480} height={4} fill={mix(S.trim, '#000000', 0.1)} />
      <Ink>
        {/* window with daylight / night */}
        <Part d="M118 34 L232 34 L232 146 L118 146Z" c={S.trim}>
          <rect x={126} y={42} width={98} height={96} fill={`url(#sky-${dir.id})`} />
          {S.night ? (
            <g>
              <circle cx={200} cy={62} r={8} fill="#fff3d6" />
              <circle cx={204} cy={59} r={7} fill={S.sky} />
              {[[140, 56], [160, 70], [176, 50], [150, 92], [212, 96]].map(([x, y]) => (
                <circle key={x} cx={x} cy={y} r={1} fill="#fff" opacity={0.8} />
              ))}
            </g>
          ) : (
            <g fill="#fff" opacity={0.85}>
              <path d={scallop(ring(152, 70, 16, 7, 6), -0.5)} />
              <path d={scallop(ring(200, 94, 12, 5, 5), -0.5)} />
            </g>
          )}
          <path d="M126 116 C150 104 180 110 224 100 L224 138 L126 138Z" fill={S.hill} opacity={0.9} />
          <Ln d="M175 42 L175 138 M126 90 L224 90" c={S.trim} w={3} o={1} />
        </Part>
        <Part d="M112 146 L238 146 L240 152 L110 152Z" c={S.trim} />
        <Plant x={214} y={146} s={0.7} />
        {/* curtains */}
        <Part d="M106 28 C112 60 108 110 114 150 L124 150 C118 110 122 60 118 28Z" c={S.rug}>
          <Sh d="M114 28 L124 28 L124 150 L118 150Z" />
        </Part>
        <Part d="M244 28 C238 60 242 110 236 150 L226 150 C232 110 228 60 232 28Z" c={S.rug} />
        <Part d="M100 26 L250 26 L250 30 L100 30Z" c={S.woodDark} lw={1.2} />

        {/* bookshelf */}
        <Part d="M16 104 L92 104 L92 262 L16 262Z" c={S.wood}>
          <Sh d="M80 104 L92 104 L92 262 L80 262Z" />
          {[140, 180, 220].map((y) => (
            <Ln key={y} d={`M18 ${y} L90 ${y}`} c={S.wood} w={2.4} o={1} />
          ))}
        </Part>
        <Books x={22} y={139} n={7} />
        <Books x={24} y={179} n={5} />
        <Plant x={74} y={179} s={0.6} />
        <Books x={20} y={219} n={6} h={20} />
        <Plant x={54} y={104} s={0.8} />

        {/* corkboard + shelf above desk */}
        <Part d="M300 56 L392 56 L392 120 L300 120Z" c={mix(S.wood, '#ffffff', 0.25)}>
          <path d="M310 64 L336 62 L338 90 L312 92Z" fill="#fffaf0" />
          <path d="M346 66 L376 68 L374 96 L344 94Z" fill={S.book[2]} opacity={0.85} />
          <path d="M324 96 L350 98 L348 114 L322 112Z" fill={S.book[1]} opacity={0.85} />
          <circle cx={323} cy={64} r={2} fill={S.roof} />
          <circle cx={360} cy={68} r={2} fill={S.door} />
        </Part>
        <Part d="M404 120 L468 120 L468 126 L404 126Z" c={S.wood} />
        <Books x={408} y={120} n={4} h={18} />
        <Plant x={452} y={120} s={0.6} />

        {S.night && (
          <g>
            <path d="M0 14 Q120 34 240 18 T480 16" stroke={mix(S.wall, '#000000', 0.3)} strokeWidth={1} fill="none" />
            {Array.from({ length: 16 }, (_, i) => {
              const x = 15 + i * 30;
              const y = 14 + Math.sin(i * 1.3) * 4 + (i < 8 ? (i / 8) * 8 : ((16 - i) / 8) * 6);
              return <circle key={i} cx={x} cy={y + 3} r={2.4} fill={S.lamp} opacity={0.95} />;
            })}
          </g>
        )}
      </Ink>

      {/* rug + cat */}
      <ellipse cx={250} cy={272} rx={158} ry={17} fill={S.rug} stroke={S.rugEdge} strokeWidth={3} strokeDasharray="1 5" strokeLinecap="round" />
      <ellipse cx={250} cy={272} rx={140} ry={12} fill="none" stroke={S.rugEdge} strokeWidth={1.5} opacity={0.6} />

      {/* lamp glow on the wall */}
      <circle cx={430} cy={176} r={92} fill={`url(#glow-${dir.id})`} opacity={S.night ? 1 : 0.4} />

      <Ink>
        {/* chair (behind the student) */}
        <Part d={`M${ox - 30} ${oy + 120} L${ox - 22} ${oy + 120} L${ox - 20} 262 L${ox - 27} 262Z`} c={S.woodDark} lw={1.3} />
        <Part d={`M${ox - 34} ${oy + 22} C${ox - 36} ${oy + 18} ${ox - 26} ${oy + 16} ${ox - 22} ${oy + 20} L${ox - 18} ${oy + 86} L${ox - 28} ${oy + 86}Z`} c={S.wood}>
          <Sh d={`M${ox - 26} ${oy + 16} L${ox - 16} ${oy + 16} L${ox - 16} ${oy + 90} L${ox - 24} ${oy + 90}Z`} />
        </Part>
        <Part d={`M${ox - 34} ${oy + 82} L${ox + 24} ${oy + 82} L${ox + 24} ${oy + 90} L${ox - 34} ${oy + 90}Z`} c={S.wood} />
        <Part d={`M${ox + 16} ${oy + 90} L${ox + 22} ${oy + 90} L${ox + 24} 262 L${ox + 17} 262Z`} c={S.wood} lw={1.3} />
      </Ink>

      <g transform={`translate(${ox} ${oy}) scale(${fig})`}>
        <Student look={look} pose="sit" />
      </g>

      <Ink>
        {/* desk in front of the student's legs */}
        <Part d="M262 205 L442 205 L442 213 L262 213Z" c={S.wood}>
          <Hi d="M264 206 L440 206 L440 208 L264 208Z" />
        </Part>
        <Part d="M268 213 L276 213 L276 262 L268 262Z" c={S.woodDark} lw={1.3} />
        <Part d="M378 213 L438 213 L438 262 L378 262Z" c={S.wood}>
          <Sh d="M426 213 L440 213 L440 262 L426 262Z" />
          <Ln d="M380 236 L436 236" c={S.wood} w={1.4} />
          <Ln d="M402 223 L414 223 M402 247 L414 247" c={S.wood} w={2} o={1} />
        </Part>
        {/* laptop */}
        <Part d="M288 205 L346 205 L350 200 L292 200Z" c="#c9ccd3" lw={1.2} />
        <Part d="M302 200 L346 200 L352 166 L310 166Z" c="#5a6070">
          <path d="M308 196 L343 196 L348 170 L313 170Z" fill={S.night ? '#a9c8f0' : '#dfeaf2'} opacity={0.9} />
        </Part>
        {/* mug, books, lamp */}
        <Part d="M360 190 L372 190 L371 204 L361 204Z" c={S.roof} lw={1.2}>
          <Hi d="M361.4 192 L364 192 L364 202 L362 202Z" />
        </Part>
        <path d="M372 194 C377 194 377 201 371 201" stroke={inkOf(dir, S.roof)} strokeWidth={1.4} fill="none" />
        <path d="M364 186 C362 182 367 180 365 176 M368 186 C366 182 371 180 369 176" stroke="#fff" strokeWidth={1.2} fill="none" opacity={0.6} strokeLinecap="round" />
        <Part d="M384 196 L416 196 L416 205 L384 205Z" c={S.book[0]} lw={1.2} />
        <Part d="M388 188 L414 188 L414 196 L388 196Z" c={S.book[1]} lw={1.2} />
        <Part d="M426 205 C426 200 440 200 440 205Z" c={S.woodDark} lw={1.2} />
        <path d="M433 202 L424 176 L436 158" stroke={inkOf(dir, S.woodDark)} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Part d="M428 160 C430 150 446 148 450 156 L452 164 L430 166Z" c={S.lamp}>
          <Sh d="M440 150 L454 150 L454 168 L444 168Z" />
        </Part>
        <path d="M430 166 L452 164 L470 210 L414 214Z" fill={S.glow} opacity={S.night ? 0.28 : 0.12} />
      </Ink>
      <g transform="translate(176 268) scale(0.62)">
        <CatCurled />
      </g>
      {S.night && <rect width={480} height={300} fill="#1a1838" opacity={0.12} style={{ mixBlendMode: 'multiply' }} />}
    </Panel>
  );
}

const inkOf = (dir: ReturnType<typeof useDir>, c: string) => dir.ink ?? mix(c, dir.inkTint, 0.55);

/* ───────── garden ───────── */

function Cottage({ x, y }: { x: number; y: number }) {
  const dir = useDir();
  const S = dir.scene;
  const win = S.night ? S.glow : S.window;
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* chimney + smoke */}
      <Part d="M88 -118 L104 -118 L104 -84 L88 -84Z" c={S.roofDark}>
        <Ln d="M88 -108 L104 -108 M88 -98 L104 -98 M96 -118 L96 -108 M92 -108 L92 -98 M100 -108 L100 -98" c={S.roofDark} />
      </Part>
      <Part d="M85 -122 L107 -122 L107 -116 L85 -116Z" c={S.roofDark} lw={1.3} />
      <g fill="#fff" opacity={0.6}>
        <circle cx={100} cy={-132} r={5} />
        <circle cx={108} cy={-142} r={6.4} />
        <circle cx={118} cy={-154} r={7.6} />
      </g>
      {/* walls */}
      <Part d="M0 -70 L140 -70 L140 0 L0 0Z" c={S.plaster}>
        <Sh d="M100 -70 L140 -70 L140 0 L104 0Z" />
        <Sh d="M0 -70 L140 -70 L140 -60 L0 -58Z" k={1.4} />
        <Ln d="M10 -20 l10 0 M112 -34 l12 0 M24 -50 l8 0" c={S.plaster} />
      </Part>
      <Part d="M-4 0 L144 0 L144 6 L-4 6Z" c={mix(S.plaster, '#000000', 0.15)} lw={1.3} />
      {/* roof with shingle rows */}
      <Part d="M-14 -66 C-4 -90 20 -118 70 -132 C120 -118 144 -90 154 -66 C120 -72 20 -72 -14 -66Z" c={S.roof}>
        {[-78, -92, -106].map((yy, i) => (
          <Ln key={yy} d={scallop(Array.from({ length: 12 - i * 3 }, (_, k) => [6 + i * 14 + k * (128 - i * 28) / (11 - i * 3), yy] as [number, number]), 0.18).replace(/Z$/, '')} c={S.roof} o={0.6} />
        ))}
        <Sh d="M70 -132 C120 -118 144 -90 154 -66 L160 -66 L160 -140Z" />
        <Hi d="M-6 -70 C6 -92 30 -114 68 -126 C36 -112 12 -92 0 -70Z" />
      </Part>
      {/* door */}
      <Part d="M58 0 L58 -38 C58 -50 82 -50 82 -38 L82 0Z" c={S.door}>
        <Ln d="M64 -36 L64 -4 M70 -42 L70 -4 M76 -36 L76 -4" c={S.door} o={0.6} />
        <Sh d="M74 -48 L84 -48 L84 0 L76 0Z" />
      </Part>
      <circle cx={77} cy={-20} r={1.6} fill={S.lamp} />
      <Part d="M52 6 L88 6 L86 11 L54 11Z" c={S.path} lw={1.3} />
      {/* windows with flower boxes */}
      {[14, 100].map((wx) => (
        <g key={wx}>
          <Part d={`M${wx} -54 L${wx + 28} -54 L${wx + 28} -28 L${wx} -28Z`} c={S.trim}>
            <rect x={wx + 3} y={-51} width={22} height={20} fill={win} opacity={S.night ? 0.95 : 1} />
            <Ln d={`M${wx + 14} -51 L${wx + 14} -31 M${wx + 3} -41 L${wx + 25} -41`} c={S.trim} w={2.2} o={1} />
          </Part>
          <Part d={`M${wx - 3} -28 L${wx + 31} -28 L${wx + 29} -20 L${wx - 1} -20Z`} c={S.woodDark} lw={1.3} />
          {[3, 9, 15, 21, 27].map((fx, i) => (
            <circle key={fx} cx={wx + fx} cy={-30 - (i % 2) * 2} r={2.6} fill={S.flowers[i % S.flowers.length]} stroke={inkOf(dir, S.flowers[i % S.flowers.length])} strokeWidth={0.8} />
          ))}
        </g>
      ))}
      {/* climbing vine */}
      <path d="M2 0 C6 -20 -2 -36 6 -56" stroke={S.leafDark} strokeWidth={1.6} fill="none" />
      {[[3, -12], [5, -26], [2, -40], [6, -52]].map(([lx, ly], i) => (
        <path key={i} d={`M${lx} ${ly} c-6 -2 -8 -8 -2 -9 c4 1 4 5 2 9Z`} fill={S.leaf} stroke={inkOf(dir, S.leaf)} strokeWidth={0.8} />
      ))}
    </g>
  );
}

export function Garden() {
  const dir = useDir();
  const S = dir.scene;
  const [mina, , theo] = dir.cast;
  const fig = 0.42;
  return (
    <Panel label="Garden · two friends on the path, rabbit grooming, frog on a stone by the pond">
      <rect width={480} height={300} fill={`url(#sky-${dir.id})`} />
      {S.night ? (
        <g>
          <circle cx={392} cy={52} r={14} fill="#fff3d6" opacity={0.95} />
          {[[40, 30], [90, 60], [150, 24], [230, 44], [300, 20], [440, 90], [200, 80]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={1.1} fill="#fff" opacity={0.85} />
          ))}
        </g>
      ) : (
        <g>
          <circle cx={404} cy={50} r={20} fill="#fff4c8" opacity={0.9} />
          <path d={scallop(ring(110, 56, 30, 10, 7), -0.5)} fill="#fff" opacity={0.85} />
          <path d={scallop(ring(260, 36, 22, 7, 6), -0.5)} fill="#fff" opacity={0.8} />
        </g>
      )}
      <path d="M0 150 C60 128 120 132 180 144 C250 158 320 122 400 130 C440 134 470 142 480 146 L480 300 L0 300Z" fill={S.hillFar} />
      <path d="M0 178 C80 160 160 172 240 168 C320 164 400 154 480 166 L480 300 L0 300Z" fill={S.hill} />
      <path d="M0 206 C120 196 260 200 480 194 L480 300 L0 300Z" fill={S.grass} />
      <Ink>
        <Canopy x={440} y={128} r={30} c={S.leafDark} />
        <Canopy x={60} y={150} r={34} c={S.leaf} />
        <Cottage x={262} y={214} />
        {/* path from the door */}
        <path d="M316 226 C300 246 230 252 200 270 C180 282 186 296 196 300 L264 300 C252 290 252 278 276 266 C306 252 340 242 342 226Z" fill={S.path} stroke={inkOf(dir, S.path)} strokeWidth={dir.lw * 0.8} />
        {[[226, 262], [262, 252], [296, 242], [214, 284]].map(([sx, sy]) => (
          <ellipse key={sx} cx={sx} cy={sy} rx={7} ry={3} fill={mix(S.path, '#000000', 0.1)} />
        ))}
        {/* fence */}
        {[150, 168, 186, 204, 222].map((fx) => (
          <Part key={fx} d={`M${fx} 222 L${fx} 200 L${fx + 3} 196 L${fx + 6} 200 L${fx + 6} 222Z`} c={S.trim} lw={1.2} />
        ))}
        <Part d="M146 204 L232 204 L232 208 L146 208Z" c={S.trim} lw={1.1} />
        <Part d="M146 214 L232 214 L232 218 L146 218Z" c={S.trim} lw={1.1} />
        {/* pond */}
        <Part d="M20 268 C18 252 60 240 110 242 C160 244 176 258 168 272 C160 286 100 292 60 288 C34 286 22 280 20 268Z" c={S.water}>
          <Hi d="M40 258 C60 250 90 248 110 250 C90 252 64 256 48 262Z" k={1.2} />
          <Ln d="M70 270 q8 -3 16 0 M110 262 q6 -2 12 0" c={S.water} />
        </Part>
        {[[54, 272], [130, 266]].map(([lx, ly]) => (
          <path key={lx} d={`M${lx} ${ly} a9 4 0 1 1 2 1 l-4 -1Z`} fill={S.leaf} stroke={inkOf(dir, S.leaf)} strokeWidth={0.9} />
        ))}
        {/* grass tufts and flowers */}
        {[[30, 230], [120, 236], [380, 250], [450, 270], [350, 290], [180, 292]].map(([gx, gy]) => (
          <path key={gx} d={`M${gx} ${gy} q-2 -7 -5 -9 M${gx} ${gy} q0 -8 1 -11 M${gx} ${gy} q3 -6 6 -8`} stroke={S.grassDark} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        ))}
        {[[400, 238], [416, 244], [430, 236], [100, 226], [362, 262], [444, 254]].map(([fx, fy], i) => (
          <g key={fx}>
            <path d={`M${fx} ${fy + 8} L${fx} ${fy}`} stroke={S.leafDark} strokeWidth={1.3} />
            <circle cx={fx} cy={fy} r={3.2} fill={S.flowers[i % S.flowers.length]} stroke={inkOf(dir, S.flowers[i % S.flowers.length])} strokeWidth={0.8} />
          </g>
        ))}
      </Ink>
      <g transform="translate(140 270) scale(0.42)">
        <FrogStone />
      </g>
      <g transform="translate(396 280) scale(0.5)">
        <BunnyGrooming />
      </g>
      <g transform="translate(118 222) scale(0.4)">
        <FoxWrapped />
      </g>
      <g transform={`translate(226 ${276 - 199 * fig}) scale(${fig})`}>
        <Student look={mina} />
      </g>
      <g transform={`translate(270 ${282 - 199 * fig}) scale(${-fig} ${fig})`}>
        <Student look={theo} />
      </g>
      {S.night && (
        <>
          <rect width={480} height={300} fill="#1a1838" opacity={0.2} style={{ mixBlendMode: 'multiply' }} />
          <circle cx={300} cy={190} r={50} fill={`url(#glow-${dir.id})`} opacity={0.5} />
        </>
      )}
    </Panel>
  );
}
