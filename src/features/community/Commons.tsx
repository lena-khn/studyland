/**
 * The Together page's opening picture: the town commons, a café-front on a quiet
 * square with a long study table outside. Your own avatar and companion sit at it,
 * the other chairs are empty — waiting for whoever you invite. No stand-in people:
 * the only characters drawn are real (you), the rest is place.
 *
 * Motion (all honours Reduce motion):
 *   - the title rises letter by letter out of a mask; the picture opens with an
 *     organic (elliptical) reveal from the table outwards
 *   - layered parallax planes and springy details via the shared pointer field
 *     (data-fx: layer / swing / bend / nudge) — the same physics as the landing world
 *   - slow ambient life only where it means something: steam, string lights breathing
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { createField } from '@/pages/public/landing/field';
import { Avatar, Companion, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { cn } from '@/lib/utils';

const P = {
  cream: '#f5f0e6',
  paper: '#fffcf6',
  sageLt: '#dfe7d9',
  sage: '#a9c2a5',
  sageDk: '#6c8f73',
  deep: '#4a7757',
  peach: '#efdccb',
  terra: '#c98a6b',
  terraDk: '#a96f53',
  wall: '#f1e6d4',
  wallSh: '#e4d5bd',
  roof: '#b98269',
  glass: '#f6e2b0',
  wood: '#c99a6a',
  woodDk: '#a87a4f',
  ink: '#1d2a24',
};
// the landing's comic ink: one solid contour on every shape (see .sl-inked in index.css)
const line = { stroke: '#1d2a24', strokeWidth: 2.2, vectorEffect: 'non-scaling-stroke' as const, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function Chair({ x, y, flip }: { x: number; y: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`}>
      <path d="M-14 0 v26 M12 0 v26" stroke={P.woodDk} strokeWidth={3} strokeLinecap="round" />
      <path d="M-16 -2 h30 l-2 6 h-26z" fill={P.wood} {...line} />
      <path d="M-14 -2 v-34 q0 -5 5 -5 h16 q5 0 5 5 v34" fill="none" stroke={P.woodDk} strokeWidth={3.2} strokeLinecap="round" />
      <path d="M-10 -30 h18 M-10 -20 h18" stroke={P.woodDk} strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

function Pot({ x, y, children, s = 1 }: { x: number; y: number; children?: ReactNode; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g data-fx="bend" style={{ transformOrigin: '0px 0px', transformBox: 'view-box' }}>{children}</g>
      <path d="M-15 -2 h30 l-4 26 h-22z" fill={P.terra} {...line} />
      <path d="M-17 -6 h34 v6 h-34z" fill={P.terraDk} {...line} />
    </g>
  );
}

export function CommonsScene({ avatar, pet, className }: { avatar: AvatarConfig; pet?: { kind: CompanionKind; accessory?: string; coat?: string } | null; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced || !root.current) return;
    const f = createField(root.current);
    return () => f.destroy();
  }, [reduced]);

  return (
    <div ref={root} className={cn('relative', className)} aria-hidden>
      <motion.div
        className="absolute inset-0"
        initial={reduced ? false : { clipPath: 'ellipse(0% 0% at 66% 78%)' }}
        animate={{ clipPath: 'ellipse(120% 140% at 66% 78%)' }}
        transition={{ duration: 1.3, ease: [0.65, 0, 0.35, 1], delay: 0.15 }}
      >
        <svg viewBox="0 0 1200 400" preserveAspectRatio="xMaxYMax slice" className="sl-inked h-full w-full">
          {/* far: soft organic shapes and a pale sun */}
          <g data-fx="layer" data-depth="0.25">
            <path d="M560 400 C520 250 640 120 820 110 C980 100 1120 150 1220 120 V400Z" fill={P.sageLt} />
            <path d="M-20 400 C40 320 160 300 260 320 C360 340 420 300 470 330 C520 360 520 400 520 400Z" fill={P.peach} opacity={0.55} />
            <circle cx={1010} cy={92} r={40} fill="#f3e3b5" opacity={0.75} />
            <path d="M880 150 c20 -26 60 -26 74 -4 c22 -10 46 4 44 24 h-128 c-6 -12 0 -22 10 -20z" fill={P.paper} opacity={0.9} />
          </g>

          {/* middle: the café-front on the commons */}
          <g data-fx="layer" data-depth="0.5">
            {/* trees behind the building */}
            <circle cx={640} cy={168} r={44} fill={P.sage} />
            <circle cx={676} cy={140} r={36} fill="#b7cdb2" />
            <circle cx={1150} cy={176} r={50} fill={P.sage} />
            <path d="M640 210 v40 M1150 220 v40" stroke={P.woodDk} strokeWidth={5} strokeLinecap="round" />
            {/* building */}
            <path d="M676 330 V168 h420 V330z" fill={P.wall} {...line} />
            <path d="M1046 168 h50 V330 h-50z" fill={P.wallSh} />
            <path d="M660 172 l40 -52 h372 l40 52z" fill={P.roof} {...line} />
            <path d="M690 146 h392 M676 160 h420" stroke="#9f6e58" strokeOpacity={0.45} strokeWidth={1.4} />
            <path d="M940 120 v-26 h26 v26" fill={P.terraDk} {...line} />
            {/* arched windows, warm inside */}
            {[700, 800].map((x) => (
              <g key={x}>
                <path d={`M${x} 300 v-74 a34 34 0 0 1 68 0 v74z`} fill={P.glass} {...line} />
                <path d={`M${x + 34} 192 v108 M${x} 252 h68`} stroke={P.paper} strokeWidth={3} />
                <rect x={x - 6} y={298} width={80} height={10} rx={3} fill={P.paper} {...line} />
                {[0, 1, 2, 3].map((i) => (
                  <circle key={i} cx={x + 6 + i * 19} cy={294} r={6} fill={i % 2 ? '#c7b4d6' : '#e9b3a6'} />
                ))}
              </g>
            ))}
            {/* door */}
            <path d="M914 330 v-96 a30 30 0 0 1 60 0 v96z" fill={P.sageDk} {...line} />
            <path d="M924 330 v-90 a20 20 0 0 1 40 0 v90" fill="none" stroke="#5a7b62" strokeWidth={2} />
            <circle cx={960} cy={286} r={2.6} fill="#e8c46c" />
            {/* awning */}
            <path d="M688 190 h178 l10 26 h-198z" fill={P.paper} {...line} />
            {Array.from({ length: 9 }, (_, i) => (
              <path key={i} d={`M${688 + i * 19.8} 190 h9.9 l1.2 26 h-11.6z`} fill={P.terra} opacity={0.85} />
            ))}
            <path d={`M678 216 ${Array.from({ length: 9 }, () => 'q11 10 22 0').join(' ')}`} fill={P.paper} {...line} />
            {/* hanging sign */}
            <g data-fx="swing" style={{ transformOrigin: '1010px 196px', transformBox: 'view-box' }}>
              <path d="M1000 196 v14 M1020 196 v14" stroke={P.ink} strokeWidth={1.4} />
              <rect x={984} y={210} width={52} height={34} rx={8} fill={P.paper} {...line} />
              <path d="M1000 236 q10 -18 20 0 M998 236 h24" fill="none" stroke={P.deep} strokeWidth={2.2} strokeLinecap="round" />
              <circle cx={1010} cy={222} r={3.4} fill={P.terra} />
            </g>
            {/* string lights to the lamp post */}
            <g data-fx="swing" style={{ transformOrigin: '676px 178px', transformBox: 'view-box' }}>
              <path d="M676 178 Q600 222 520 190" fill="none" stroke={P.ink} strokeOpacity={0.55} strokeWidth={1.4} />
              {Array.from({ length: 7 }, (_, i) => {
                const t = (i + 0.5) / 7;
                const x = (1 - t) * (1 - t) * 676 + 2 * (1 - t) * t * 600 + t * t * 520;
                const y = (1 - t) * (1 - t) * 178 + 2 * (1 - t) * t * 222 + t * t * 190;
                return <circle key={i} cx={x} cy={y + 5} r={4.2} fill="#f4d98f" className="cm-bulb" style={{ animationDelay: `${i * 0.4}s` }} />;
              })}
            </g>
            {/* lamp post */}
            <path d="M520 338 V190" stroke={P.ink} strokeOpacity={0.7} strokeWidth={4} strokeLinecap="round" />
            <path d="M508 190 h24 l-4 -20 h-16z" fill="#f4d98f" {...line} />
            <path d="M504 170 h32 l-6 -9 h-20z" fill={P.ink} opacity={0.75} />
          </g>

          {/* near: the square, the long table, you */}
          <g data-fx="layer" data-depth="0.85">
            <path d="M380 400 C420 350 520 334 640 336 C800 338 980 328 1220 344 V400Z" fill="#ece2d0" />
            <path d="M470 372 h40 M560 364 h56 M700 382 h44 M860 372 h60 M1010 386 h44" stroke="#dccdb4" strokeWidth={3} strokeLinecap="round" />
            {/* table */}
            <ellipse cx={828} cy={384} rx={210} ry={10} fill="#2b3a32" opacity={0.08} />
            <path d="M650 342 v40 M1006 342 v40" stroke={P.woodDk} strokeWidth={5} strokeLinecap="round" />
            <Chair x={690} y={350} />
            <Chair x={968} y={350} flip />
            {/* you, at the table */}
            <g transform="translate(790 354)">
              <Avatar cfg={avatar} pose="study" scale={1.9} seated />
            </g>
            <rect x={630} y={330} width={396} height={14} rx={5} fill={P.wood} {...line} />
            <path d="M640 334 h376" stroke="#e2bd92" strokeWidth={2} strokeLinecap="round" />
            {/* things on the table */}
            <g data-fx="nudge">
              <rect x={846} y={318} width={30} height={12} rx={2} fill="#9fb8c9" {...line} />
              <rect x={850} y={310} width={26} height={9} rx={2} fill={P.terra} {...line} />
            </g>
            <g data-fx="nudge">
              <path d="M724 330 v-16 h18 v16z" fill={P.paper} {...line} />
              <path d="M742 318 q7 0 7 5 q0 5 -7 5" fill="none" {...line} />
              <path d="M729 308 q-4 -7 1 -12 M736 306 q-4 -7 1 -12" fill="none" stroke="#c9bfb0" strokeWidth={1.6} strokeLinecap="round" className="cm-steam" />
            </g>
            <path d="M920 330 l26 -3 l2 4 l-26 3z" fill={P.paper} {...line} />
            {pet && (
              <g transform="translate(1062 390)" data-fx="nudge">
                <g transform="scale(1.7)">
                  <Companion kind={pet.kind} mood="idle" accessory={pet.accessory} coat={pet.coat} />
                </g>
              </g>
            )}
            <Pot x={598} y={352} s={1.1}>
              <path d="M0 -4 C-2 -30 -16 -40 -26 -46 M0 -4 C4 -30 16 -46 28 -50 M0 -6 C0 -34 2 -48 0 -62" fill="none" stroke="#7c9a72" strokeWidth={2.4} strokeLinecap="round" />
              {[
                [-24, -46, -30],
                [26, -50, 30],
                [0, -62, 0],
                [-12, -30, -40],
                [14, -34, 40],
              ].map(([cx, cy, r], i) => (
                <ellipse key={i} cx={cx} cy={cy} rx={9} ry={4.6} transform={`rotate(${r} ${cx} ${cy})`} fill={i % 2 ? '#9ab88f' : '#87a77c'} />
              ))}
            </Pot>
            <Pot x={1110} y={352} s={0.9}>
              <circle cx={0} cy={-26} r={22} fill="#93b28a" />
              <circle cx={-10} cy={-34} r={10} fill="#a7c39d" />
              {[[-8, -20], [10, -30], [2, -40]].map(([cx, cy], i) => (
                <circle key={i} cx={cx} cy={cy} r={3} fill="#efc6b8" />
              ))}
            </Pot>
          </g>

          {/* foreground: out-of-focus grass at the corners */}
          <g data-fx="layer" data-depth="1.2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <path key={i} data-fx="bend" style={{ transformOrigin: `${1150 + i * 9}px 400px`, transformBox: 'view-box' }} d={`M${1150 + i * 9} 400 q${-6 + i * 2} -28 ${-2 + i * 3} -${44 + (i % 3) * 10}`} stroke="#86a67d" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.8} />
            ))}
          </g>
        </svg>
      </motion.div>
    </div>
  );
}

/** Big display title that rises letter by letter out of a mask. */
export function RisingTitle({ text, className }: { text: string; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <h1 className={className} aria-label={text}>
      {text.split('').map((ch, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom" aria-hidden>
          <motion.span
            className="inline-block"
            initial={reduced ? false : { y: '105%', rotate: 6 }}
            animate={{ y: '0%', rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22, delay: 0.1 + i * 0.045 }}
          >
            {ch === ' ' ? ' ' : ch}
          </motion.span>
        </span>
      ))}
    </h1>
  );
}
