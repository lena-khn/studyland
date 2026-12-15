/**
 * The chosen direction (Dusk Lofi) as one complete, animated study room —
 * rendered in a warm daytime mode and an atmospheric night mode. This is the
 * quality bar to sign off before the art system is rolled out to the app.
 *
 * Cast: Mina typing at her desk, Theo reading by the bookshelf, Ama in the
 * armchair with tea. Companions: the cat asleep on the rug, the rabbit
 * washing an ear on the window seat.
 */
import { useId } from 'react';
import { Anim, Defs, Grain, Hi, Ink, Ln, Part, Sh, Tween, mix, ring, scallop, useDir } from '@/assets/lofi/kit';
import { BunnyGrooming, CatCurled } from './pets';
import { Books, Plant } from './scenes';
import { Student } from './student';

const W = 1120;
const H = 560;
const FLOOR = 486; // where feet meet the floor
const S = 1.12; // figure scale

const ink = (d: ReturnType<typeof useDir>, c: string) => d.ink ?? mix(c, d.inkTint, 0.55);

function HangingPlant({ x, len, begin = 0 }: { x: number; len: number; begin?: number }) {
  const dir = useDir();
  const P = dir.scene;
  return (
    <g>
      <Anim type="rotate" v={[`-1.6 ${x} 0`, `1.6 ${x} 0`, `-1.6 ${x} 0`]} dur={7} begin={begin} />
      <path d={`M${x} 0 L${x - 12} ${len} M${x} 0 L${x + 12} ${len}`} stroke={mix(P.wood, '#000000', 0.2)} strokeWidth={1} />
      <Ink>
        {[-1, 1, -0.4, 0.6].map((s, i) => (
          <path key={i} d={`M${x + s * 8} ${len + 6} C${x + s * 16} ${len + 24} ${x + s * 12} ${len + 40 + i * 8} ${x + s * 18} ${len + 54 + i * 10}`} stroke={P.leafDark} strokeWidth={1.6} fill="none" />
        ))}
        {[-1, 1, -0.4, 0.6].flatMap((s, i) =>
          [0, 1, 2].map((k) => (
            <path key={`${i}${k}`} d={`M${x + s * (12 + k * 2)} ${len + 18 + k * 14 + i * 3} c-5 -2 -6 -7 -1 -8 c4 1 4 5 1 8Z`} fill={k % 2 ? P.leaf : P.leafDark} stroke={ink(dir, P.leaf)} strokeWidth={0.7} />
          )),
        )}
        <Part d={`M${x - 14} ${len} L${x + 14} ${len} L${x + 10} ${len + 16} L${x - 10} ${len + 16}Z`} c={P.roof} lw={1.2}>
          <Sh d={`M${x + 2} ${len} L${x + 16} ${len} L${x + 12} ${len + 18} L${x} ${len + 18}Z`} />
        </Part>
      </Ink>
    </g>
  );
}

function Window() {
  const dir = useDir();
  const P = dir.scene;
  const id = 'w' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <g>
      <clipPath id={id}>
        <rect x={344} y={74} width={202} height={186} />
      </clipPath>
      <Ink>
        <Part d="M330 60 L560 60 L560 274 L330 274Z" c={P.trim} />
      </Ink>
      <g clipPath={`url(#${id})`}>
        <rect x={344} y={74} width={202} height={186} fill={`url(#sky-${dir.id})`} />
        {P.night ? (
          <g>
            <circle cx={500} cy={110} r={13} fill="#fff3d6" />
            <circle cx={506} cy={105} r={11.4} fill={P.sky} />
            {[[370, 96], [410, 120], [438, 88], [392, 150], [520, 160], [470, 140], [360, 180]].map(([x, y], i) => (
              <circle key={x} cx={x} cy={y} r={1.2} fill="#fff">
                <Tween attr="opacity" v={[0.3, 1, 0.3]} dur={2.6 + (i % 3)} begin={-i * 0.7} />
              </circle>
            ))}
          </g>
        ) : (
          <g fill="#fff" opacity={0.9}>
            <g>
              <Anim type="translate" v={['-40 0', '240 0']} kt={[0, 1]} dur={60} begin={-20} />
              <path d={scallop(ring(380, 112, 26, 9, 7), -0.5)} />
            </g>
            <g>
              <Anim type="translate" v={['-60 0', '220 0']} kt={[0, 1]} dur={80} begin={-50} />
              <path d={scallop(ring(400, 150, 18, 6, 6), -0.5)} opacity={0.8} />
            </g>
          </g>
        )}
        {/* rooftops across the street */}
        <path d="M344 212 L372 196 L400 212 L400 260 L344 260Z M404 226 L440 206 L476 226 L476 260 L404 260Z M480 214 L510 194 L546 214 L546 260 L480 260Z" fill={P.night ? '#3c4270' : P.hillFar} />
        {P.night ? (
          [[356, 230], [418, 236], [446, 240], [500, 226], [520, 240]].map(([x, y]) => <rect key={x} x={x} y={y} width={7} height={8} fill={P.glow} opacity={0.85} />)
        ) : (
          <path d="M344 240 C380 232 420 238 460 236 C500 234 530 238 546 236 L546 260 L344 260Z" fill={P.leaf} opacity={0.8} />
        )}
      </g>
      <Ink>
        <path d="M445 74 L445 260 M344 167 L546 167" stroke={P.trim} strokeWidth={6} />
        <path d="M344 74 L546 74 L546 260 L344 260Z M445 74 L445 260 M344 167 L546 167" fill="none" stroke={ink(dir, P.trim)} strokeWidth={dir.lw * 0.8} />
        <Part d="M320 272 L570 272 L574 282 L316 282Z" c={P.trim} />
        {/* sheer curtains, tied back, breathing in the draught */}
        {[
          ['M318 50 C326 110 316 180 342 250 L356 252 C340 190 344 120 340 50Z', 318],
          ['M572 50 C564 110 574 180 548 250 L534 252 C550 190 546 120 550 50Z', 572],
        ].map(([d, x]) => (
          <g key={x as number}>
            <Anim type="skewX" v={[0, x === 318 ? 1.2 : -1.2, 0]} dur={6.4} />
            <Part d={d as string} c={mix(P.trim, P.rug, 0.35)}>
              <Sh d={x === 318 ? 'M330 50 L344 50 L356 252 L342 252Z' : 'M546 50 L560 50 L548 252 L534 252Z'} k={0.8} />
            </Part>
          </g>
        ))}
        <Part d="M300 44 L590 44 L590 50 L300 50Z" c={P.woodDark} lw={1.3} />
      </Ink>
    </g>
  );
}

function WindowSeat() {
  const P = useDir().scene;
  return (
    <Ink>
      <Part d="M316 330 L574 330 L574 404 L316 404Z" c={P.trim}>
        <Sh d="M316 330 L574 330 L574 340 L316 338Z" k={1.4} />
        <Ln d="M330 344 L430 344 L430 394 L330 394Z M460 344 L560 344 L560 394 L460 394Z" c={P.trim} />
      </Part>
      <Part d="M320 316 C318 310 324 306 330 306 L560 306 C566 306 572 310 570 316 L568 330 L322 330Z" c={P.rug}>
        <Hi d="M330 308 L560 308 L558 313 L332 313Z" />
        <Ln d="M400 308 Q404 318 400 328 M480 308 Q484 318 480 328" c={P.rug} />
      </Part>
      <Part d="M332 296 C326 280 352 276 364 284 C372 292 368 306 352 308 C340 309 334 304 332 296Z" c={mix(P.wallLow, '#ffffff', 0.25)} lw={1.3} />
    </Ink>
  );
}

function Bookshelf() {
  const P = useDir().scene;
  return (
    <Ink>
      <Part d="M34 118 L178 118 L178 476 L34 476Z" c={P.wood}>
        <Sh d="M162 118 L178 118 L178 476 L162 476Z" />
        <Hi d="M36 120 L44 120 L44 474 L36 474Z" />
      </Part>
      <Part d="M30 110 L182 110 L182 120 L30 120Z" c={P.woodDark} lw={1.3} />
      {[190, 262, 334, 406].map((y) => (
        <Part key={y} d={`M40 ${y} L172 ${y} L172 ${y + 6} L40 ${y + 6}Z`} c={P.woodDark} lw={1.1} />
      ))}
      <Books x={44} y={190} n={8} h={34} />
      <Plant x={152} y={190} s={0.9} />
      <Books x={48} y={262} n={5} h={32} />
      <Part d="M110 262 L150 262 L150 232 L110 232Z" c={P.trim} lw={1.2}>
        <rect x={115} y={237} width={30} height={20} fill={P.wallLow} />
        <path d="M118 254 C124 246 130 248 134 244 C138 248 142 250 144 254Z" fill={P.leaf} />
      </Part>
      <Books x={44} y={334} n={9} h={30} />
      <Part d="M60 406 C58 392 90 388 106 392 C120 396 120 406 112 406Z" c={P.rug} lw={1.2} />
      <Books x={120} y={406} n={4} h={28} />
      <Part d="M40 412 L172 412 L172 476 L40 476Z" c={P.wood}>
        <Ln d="M106 414 L106 474 M96 444 L100 444 M112 444 L116 444" c={P.wood} w={1.6} />
      </Part>
    </Ink>
  );
}

function Desk({ ox, oy }: { ox: number; oy: number }) {
  const dir = useDir();
  const P = dir.scene;
  const top = oy + 120;
  return (
    <Ink>
      <Part d={`M${ox + 18} ${top} L${ox + 262} ${top} L${ox + 262} ${top + 10} L${ox + 18} ${top + 10}Z`} c={P.wood}>
        <Hi d={`M${ox + 20} ${top + 1} L${ox + 260} ${top + 1} L${ox + 260} ${top + 3.4} L${ox + 20} ${top + 3.4}Z`} />
      </Part>
      <Part d={`M${ox + 26} ${top + 10} L${ox + 36} ${top + 10} L${ox + 36} ${FLOOR} L${ox + 26} ${FLOOR}Z`} c={P.woodDark} lw={1.3} />
      <Part d={`M${ox + 186} ${top + 10} L${ox + 256} ${top + 10} L${ox + 256} ${FLOOR} L${ox + 186} ${FLOOR}Z`} c={P.wood}>
        <Sh d={`M${ox + 242} ${top + 10} L${ox + 258} ${top + 10} L${ox + 258} ${FLOOR} L${ox + 242} ${FLOOR}Z`} />
        <Ln d={`M${ox + 188} ${top + 40} L${ox + 254} ${top + 40} M${ox + 188} ${top + 70} L${ox + 254} ${top + 70} M${ox + 212} ${top + 25} L${ox + 230} ${top + 25} M${ox + 212} ${top + 55} L${ox + 230} ${top + 55} M${ox + 212} ${top + 85} L${ox + 230} ${top + 85}`} c={P.wood} w={1.6} />
      </Part>
    </Ink>
  );
}

function DeskTop({ ox, oy }: { ox: number; oy: number }) {
  const dir = useDir();
  const P = dir.scene;
  const top = oy + 120;
  const screen = P.night ? '#a9c0e8' : '#e6edf0';
  return (
    <Ink>
      {/* laptop */}
      <Part d={`M${ox + 52} ${top} L${ox + 128} ${top} L${ox + 132} ${top - 5} L${ox + 56} ${top - 5}Z`} c="#c9c6cf" lw={1.2} />
      <Part d={`M${ox + 70} ${top - 5} L${ox + 128} ${top - 5} L${ox + 136} ${top - 52} L${ox + 80} ${top - 52}Z`} c="#5a5a6a">
        <path d={`M${ox + 76} ${top - 9} L${ox + 124} ${top - 9} L${ox + 131} ${top - 48} L${ox + 84} ${top - 48}Z`} fill={screen}>
          {P.night && <Tween attr="opacity" v={[0.92, 1, 0.92]} dur={3} />}
        </path>
        <path d={`M${ox + 88} ${top - 40} L${ox + 112} ${top - 40} M${ox + 87} ${top - 34} L${ox + 120} ${top - 34} M${ox + 86} ${top - 28} L${ox + 108} ${top - 28}`} stroke={P.night ? '#6a7ab0' : '#b9c4cc'} strokeWidth={1.6} strokeLinecap="round" />
      </Part>
      {/* mug with steam, notebook, pencil cup, plant, lamp */}
      <Part d={`M${ox + 146} ${top - 18} L${ox + 160} ${top - 18} L${ox + 159} ${top} L${ox + 147} ${top}Z`} c={P.door} lw={1.2}>
        <Hi d={`M${ox + 147.6} ${top - 16} L${ox + 150} ${top - 16} L${ox + 150} ${top - 2} L${ox + 148} ${top - 2}Z`} />
      </Part>
      <path d={`M${ox + 160} ${top - 14} C${ox + 166} ${top - 14} ${ox + 166} ${top - 5} ${ox + 159} ${top - 5}`} stroke={ink(dir, P.door)} strokeWidth={1.4} fill="none" />
      {[0, 1].map((i) => (
        <path key={i} d={`M${ox + 150 + i * 5} ${top - 22} c-2 -4 3 -6 1 -10`} stroke="#fff" strokeWidth={1.3} fill="none" strokeLinecap="round">
          <Tween attr="opacity" v={[0, 0.7, 0]} dur={3.4} begin={-i * 1.6} />
          <Anim type="translate" v={['0 2', '0 -4']} dur={3.4} begin={-i * 1.6} />
        </path>
      ))}
      <Part d={`M${ox + 170} ${top - 7} L${ox + 206} ${top - 9} L${ox + 207} ${top} L${ox + 170} ${top}Z`} c={P.book[3]} lw={1.2} />
      <Part d={`M${ox + 174} ${top - 15} L${ox + 204} ${top - 16} L${ox + 205} ${top - 8} L${ox + 174} ${top - 7}Z`} c={P.book[1]} lw={1.2} />
      <Part d={`M${ox + 212} ${top - 18} L${ox + 222} ${top - 18} L${ox + 221} ${top} L${ox + 213} ${top}Z`} c={P.trim} lw={1.2} />
      <path d={`M${ox + 214} ${top - 18} L${ox + 211} ${top - 30} M${ox + 218} ${top - 18} L${ox + 219} ${top - 31} M${ox + 220} ${top - 18} L${ox + 225} ${top - 28}`} stroke={ink(dir, P.book[0])} strokeWidth={1.6} strokeLinecap="round" />
      <Part d={`M${ox + 236} ${top} C${ox + 236} ${top - 7} ${ox + 256} ${top - 7} ${ox + 256} ${top}Z`} c={P.woodDark} lw={1.2} />
      <path d={`M${ox + 246} ${top - 5} L${ox + 232} ${top - 46} L${ox + 250} ${top - 76}`} stroke={ink(dir, P.woodDark)} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Part d={`M${ox + 238} ${top - 72} C${ox + 240} ${top - 88} ${ox + 266} ${top - 92} ${ox + 272} ${top - 80} L${ox + 276} ${top - 66} L${ox + 242} ${top - 62}Z`} c={P.lamp}>
        <Sh d={`M${ox + 258} ${top - 92} L${ox + 280} ${top - 92} L${ox + 280} ${top - 60} L${ox + 264} ${top - 60}Z`} />
      </Part>
    </Ink>
  );
}

function Chair({ ox, oy }: { ox: number; oy: number }) {
  const P = useDir().scene;
  return (
    <g transform={`translate(${ox} ${oy}) scale(${S})`}>
      <Ink>
        <Part d="M-52 34 C-55 26 -42 24 -39 31 L-33 140 L-45 140Z" c={P.wood}>
          <Sh d="M-44 24 L-36 24 L-30 142 L-40 142Z" />
        </Part>
        <Part d="M-56 34 C-56 28 -38 26 -36 32 L-36 70 C-40 66 -52 66 -56 70Z" c={P.rug} lw={1.2} />
        <Part d="M-52 142 L-44 142 L-42 195 L-50 195Z" c={P.woodDark} lw={1.3} />
        <Part d="M-58 130 L38 130 L38 140 L-58 140Z" c={P.wood} />
        <Part d="M28 140 L36 140 L38 195 L30 195Z" c={P.wood} lw={1.3} />
      </Ink>
    </g>
  );
}

/** Armchair, drawn in Ama's (mirrored) figure frame. `front` is the near side panel that hides her thighs. */
function Armchair({ front }: { front: boolean }) {
  const P = useDir().scene;
  const c = P.night ? '#8a7aa8' : '#b7a6c4';
  if (front)
    return (
      <Ink>
        <Part d="M-70 136 C-74 124 -62 120 -52 122 L38 124 C50 124 54 134 50 142 L48 176 L-66 176Z" c={c}>
          <Sh d="M-70 160 L60 160 L60 180 L-70 180Z" />
          <Hi d="M-60 124 L36 126 L36 130 L-60 128Z" />
          <Ln d="M-40 146 Q-36 156 -40 170 M10 146 Q14 156 10 170" c={c} />
        </Part>
        <Part d="M-62 176 L-54 176 L-52 195 L-60 195Z" c={P.woodDark} lw={1.2} />
        <Part d="M36 176 L44 176 L42 195 L34 195Z" c={P.woodDark} lw={1.2} />
      </Ink>
    );
  return (
    <Ink>
      <Part d="M-78 40 C-82 20 -54 12 -36 22 L-22 140 L-74 150Z" c={mix(c, '#000000', 0.06)}>
        <Sh d="M-50 16 L-20 16 L-20 150 L-40 150Z" />
        <Ln d="M-64 60 Q-56 64 -48 60 M-66 96 Q-56 100 -46 96" c={c} />
      </Part>
      <Part d="M-64 128 L46 130 C52 130 54 138 50 142 L-64 146Z" c={mix(c, '#ffffff', 0.1)} />
      <Part d="M-66 100 C-70 90 -60 86 -50 88 L40 92 C50 92 52 100 48 106 L-62 108Z" c={mix(c, '#000000', 0.1)} />
    </Ink>
  );
}

function FloorLamp({ x }: { x: number }) {
  const dir = useDir();
  const P = dir.scene;
  return (
    <g>
      <Ink>
        <Part d={`M${x - 14} ${FLOOR - 4} C${x - 14} ${FLOOR - 10} ${x + 14} ${FLOOR - 10} ${x + 14} ${FLOOR - 4}Z`} c={P.woodDark} lw={1.2} />
        <path d={`M${x} ${FLOOR - 8} L${x} 196`} stroke={ink(dir, P.woodDark)} strokeWidth={3} />
        <Part d={`M${x - 26} 198 L${x + 26} 198 L${x + 18} 160 L${x - 18} 160Z`} c={mix(P.lamp, '#ffffff', 0.35)}>
          <Sh d={`M${x + 4} 160 L${x + 26} 160 L${x + 30} 200 L${x + 8} 200Z`} k={0.7} />
        </Part>
      </Ink>
    </g>
  );
}

function StringLights() {
  const P = useDir().scene;
  return (
    <g>
      <path d={`M0 20 Q140 44 280 26 T560 26 T840 28 T${W} 22`} stroke={mix(P.wall, '#000000', 0.35)} strokeWidth={1.2} fill="none" />
      {Array.from({ length: 30 }, (_, i) => {
        const x = 18 + i * 37.4;
        const t = (x % 280) / 280;
        const y = 24 + Math.sin(t * Math.PI) * 14;
        return (
          <g key={i}>
            <circle cx={x} cy={y + 5} r={7} fill={P.glow} opacity={0.25} />
            <circle cx={x} cy={y + 5} r={2.8} fill={P.lamp}>
              <Tween attr="opacity" v={[0.75, 1, 0.75]} dur={3 + (i % 4) * 0.6} begin={-i * 0.37} />
            </circle>
          </g>
        );
      })}
    </g>
  );
}

function Motes() {
  return (
    <g fill="#fff6dc">
      {[[420, 330, 0], [470, 370, 1.2], [520, 300, 2.6], [560, 420, 3.4], [600, 360, 4.8], [500, 440, 6]].map(([x, y, b]) => (
        <circle key={x} cx={x} cy={y} r={1.4}>
          <Tween attr="opacity" v={[0, 0.8, 0]} dur={7} begin={-b} />
          <Anim type="translate" v={['0 0', '10 -18']} dur={7} begin={-b} />
        </circle>
      ))}
    </g>
  );
}

export function LofiRoom() {
  const dir = useDir();
  const P = dir.scene;
  const night = P.night;
  const [mina, ama, theo] = dir.cast;
  const oy = FLOOR - 195 * S;
  const mx = 650; // Mina
  const ax = 1000; // Ama (mirrored, facing into the room)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full rounded-xl" role="img" aria-label={`StudyLand study room, ${night ? 'night' : 'day'}`}>
      <Defs />
      {/* room shell */}
      <rect width={W} height={H} fill={P.wall} />
      <rect y={302} width={W} height={100} fill={P.wallLow} />
      <g stroke={mix(P.wallLow, '#000000', 0.12)} strokeWidth={1.2} fill="none">
        {Array.from({ length: 14 }, (_, i) => (
          <rect key={i} x={14 + i * 80} y={316} width={64} height={72} rx={2} />
        ))}
      </g>
      <rect y={296} width={W} height={7} fill={P.trim} stroke={mix(P.trim, dir.inkTint, 0.45)} strokeWidth={1} />
      <rect y={402} width={W} height={H - 402} fill={P.floor} />
      <g stroke={P.floorDark} strokeWidth={1.2}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M0 ${414 + i * 24} L${W} ${414 + i * 24}`} opacity={0.55} />
        ))}
        {[80, 300, 520, 760, 980, 190, 420, 640, 870, 1060].map((x, i) => (
          <path key={x} d={`M${x} ${402 + (i % 6) * 24} l0 24`} opacity={0.45} />
        ))}
      </g>
      <rect y={398} width={W} height={8} fill={mix(P.trim, '#000000', 0.1)} />

      {night && <StringLights />}
      <HangingPlant x={232} len={70} />
      <HangingPlant x={640} len={40} begin={-3} />

      {/* wall pieces */}
      <Ink>
        <Part d="M700 116 L830 116 L830 212 L700 212Z" c={mix(P.wood, '#ffffff', 0.3)}>
          <path d="M712 126 L748 124 L750 162 L714 164Z" fill={P.trim} />
          <path d="M760 130 L812 132 L810 170 L758 168Z" fill={P.book[2]} opacity={0.85} />
          <path d="M730 172 L768 174 L766 200 L728 198Z" fill={P.book[1]} opacity={0.85} />
          <path d="M782 178 L816 176 L818 202 L784 204Z" fill={P.book[0]} opacity={0.8} />
          <circle cx={730} cy={126} r={2.2} fill={P.roof} />
          <circle cx={786} cy={131} r={2.2} fill={P.door} />
        </Part>
        <Part d="M872 128 m-22 0 a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0Z" c={P.trim}>
          <Sh d="M872 106 A22 22 0 0 1 872 150 L900 150 L900 106Z" k={0.6} />
        </Part>
        <path d="M872 128 L872 114 M872 128 L882 132" stroke={ink(dir, P.trim)} strokeWidth={1.6} strokeLinecap="round" />
        <Part d="M960 96 L1060 96 L1060 220 L960 220Z" c={P.trim}>
          <rect x={970} y={106} width={80} height={104} fill={night ? '#4a4a72' : '#dcd3cf'} />
          <path d="M970 180 C990 160 1010 170 1030 150 C1040 142 1046 146 1050 150 L1050 210 L970 210Z" fill={P.rug} opacity={0.85} />
          <circle cx={1020} cy={134} r={10} fill={P.lamp} opacity={0.9} />
        </Part>
      </Ink>

      <Window />
      {!night && (
        <g>
          <path d="M346 272 L546 272 L760 548 L470 556Z" fill={P.glow} opacity={0.3}>
            <Tween attr="opacity" v={[0.26, 0.36, 0.26]} dur={9} />
          </path>
          <Motes />
        </g>
      )}
      <WindowSeat />
      <g transform="translate(470 307) scale(0.82)">
        <BunnyGrooming />
      </g>

      <Bookshelf />

      {/* rug */}
      <ellipse cx={600} cy={506} rx={330} ry={36} fill={P.rug} stroke={P.rugEdge} strokeWidth={4} strokeDasharray="1 7" strokeLinecap="round" />
      <ellipse cx={600} cy={506} rx={300} ry={26} fill="none" stroke={P.rugEdge} strokeWidth={1.6} opacity={0.6} />
      <ellipse cx={600} cy={506} rx={240} ry={16} fill="none" stroke={mix(P.rug, '#000000', 0.12)} strokeWidth={1.2} opacity={0.6} />

      {/* Theo reading by the shelf */}
      <g transform={`translate(232 ${FLOOR + 8 - 199 * S}) scale(${S})`}>
        <Student look={theo} arms="read" />
      </g>

      {/* desk corner: chair → Mina → desk front */}
      <circle cx={mx + 262} cy={oy + 60} r={night ? 170 : 110} fill={`url(#glow-${dir.id})`} opacity={night ? 0.9 : 0.35} />
      <Chair ox={mx} oy={oy} />
      <g transform={`translate(${mx} ${oy}) scale(${S})`}>
        <Student look={mina} pose="sit" />
      </g>
      <Desk ox={mx} oy={oy} />
      <DeskTop ox={mx} oy={oy} />
      {night && <path d={`M${mx + 242} ${oy + 58} L${mx + 278} ${oy + 54} L${mx + 330} ${oy + 124} L${mx + 160} ${oy + 126}Z`} fill={P.glow} opacity={0.28} />}

      {/* reading nook: lamp → chair back → Ama → chair front */}
      <FloorLamp x={1086} />
      <circle cx={1086} cy={190} r={night ? 130 : 80} fill={`url(#glow-${dir.id})`} opacity={night ? 0.85 : 0.3} />
      <g transform={`translate(${ax} ${oy}) scale(${-S} ${S})`}>
        <Armchair front={false} />
        <Student look={ama} pose="sit" arms="mug" />
        <Armchair front />
      </g>
      <Ink>
        <Plant x={900} y={FLOOR} s={2.2} />
      </Ink>

      {/* the cat asleep on the rug, between desk and armchair */}
      <g transform="translate(560 512) scale(0.95)">
        <CatCurled />
      </g>

      {/* light & atmosphere */}
      {night ? (
        <rect width={W} height={H} fill="#141432" opacity={0.16} style={{ mixBlendMode: 'multiply' }} pointerEvents="none" />
      ) : (
        <rect width={W} height={H} fill="#fff4e0" opacity={0.08} pointerEvents="none" />
      )}
      <Grain w={W} h={H} />
    </svg>
  );
}
