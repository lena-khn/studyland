/**
 * Mascot cameos for page headers: the llama or panda peeks over the top edge
 * of the header sign, resting their paws on it and holding something that
 * fits the page (a shopping bag in the Shop, a clipboard in the Planner…).
 *
 * Drawn in two layers so the sign can sit between them: `back` (the body,
 * hidden below the sign's edge) and `front` (paws + prop, over the edge).
 * In both layers the sign's top edge is at y = EDGE.
 */
import type { ReactNode } from 'react';
import { Llama, Panda } from './mascots';

export const EDGE = -88;
export type CameoProp = 'bag' | 'clipboard' | 'trophy' | 'box' | 'heart' | 'bubble' | 'map' | 'gear' | 'chart' | 'letter' | 'frame' | 'star' | 'shield' | 'hammer';
export interface CameoSpec {
  who: 'llama' | 'panda';
  prop: CameoProp;
}


/** Props are drawn around (0,0) = the point being held, roughly 56 units tall. */
function PropArt({ prop }: { prop: CameoProp }): ReactNode {
  switch (prop) {
    case 'bag':
      return (
        <g>
          <path d="M-12 -30 a12 12 0 0 1 24 0" stroke="#e58aab" strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d="M-24 -26 h48 l-4 40 q-1 6 -7 6 h-26 q-6 0 -7 -6z" fill="#f9bdd1" />
          <path d="M-24 -26 h48 l-1 8 h-46z" fill="#f4a3c0" />
          <circle cx={0} cy={0} r={7} fill="#fff" opacity={0.9} />
          <path d="M-3 0 l2 2 l4 -5" stroke="#e58aab" strokeWidth={2} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'clipboard':
      return (
        <g transform="rotate(-6)">
          <rect x={-24} y={-30} width={48} height={58} rx={6} fill="#c98f5f" />
          <rect x={-19} y={-23} width={38} height={46} rx={3} fill="#fffaf0" />
          <rect x={-10} y={-34} width={20} height={9} rx={3} fill="#9aa59e" />
          {[-12, -2, 8].map((y, i) => (
            <g key={y}>
              <rect x={-14} y={y - 3} width={6} height={6} rx={1.5} fill={i < 2 ? '#6cc58f' : '#e6dfd2'} />
              <path d={`M-4 ${y} h16`} stroke="#cbbca4" strokeWidth={2.4} strokeLinecap="round" />
            </g>
          ))}
        </g>
      );
    case 'trophy':
      return (
        <g>
          <path d="M-14 -22 q-14 0 -12 10 q2 9 12 9" stroke="#f2bd4b" strokeWidth={4} fill="none" />
          <path d="M14 -22 q14 0 12 10 q-2 9 -12 9" stroke="#f2bd4b" strokeWidth={4} fill="none" />
          <path d="M-17 -28 h34 v8 q0 20 -17 22 q-17 -2 -17 -22z" fill="#ffd45e" />
          <path d="M-10 -24 v10" stroke="#fff" strokeOpacity={0.7} strokeWidth={3} strokeLinecap="round" />
          <rect x={-4} y={2} width={8} height={10} fill="#f2bd4b" />
          <rect x={-14} y={11} width={28} height={9} rx={3} fill="#c98f5f" />
        </g>
      );
    case 'box':
      return (
        <g>
          <path d="M-26 -14 L0 -26 L26 -14 L0 -2Z" fill="#f3cf8f" />
          <path d="M-26 -14 V14 L0 26 V-2Z" fill="#e2b06a" />
          <path d="M26 -14 V14 L0 26 V-2Z" fill="#d49b55" />
          <path d="M-13 -20 L13 -8 V2" stroke="#fff6e0" strokeWidth={4} fill="none" opacity={0.8} />
        </g>
      );
    case 'heart':
      return <path d="M0 18 C-30 -2 -26 -28 -10 -28 C-4 -28 0 -22 0 -18 C0 -22 4 -28 10 -28 C26 -28 30 -2 0 18Z" fill="#f58ba8" />;
    case 'bubble':
      return (
        <g>
          <path d="M-28 -26 h56 q8 0 8 8 v22 q0 8 -8 8 h-30 l-12 10 l2 -10 h-16 q-8 0 -8 -8 v-22 q0 -8 8 -8z" fill="#fff" stroke="#b3e3f6" strokeWidth={3} />
          {[-12, 0, 12].map((x) => (
            <circle key={x} cx={x} cy={-8} r={3.6} fill="#6cb9d8" />
          ))}
        </g>
      );
    case 'map':
      return (
        <g>
          <path d="M-30 -22 L-10 -28 L10 -22 L30 -28 V20 L10 26 L-10 20 L-30 26Z" fill="#fff3d6" />
          <path d="M-10 -28 V20 M10 -22 V26" stroke="#ecd8b0" strokeWidth={2} />
          <path d="M-22 10 q10 -20 20 -6 t18 -14" stroke="#e58aab" strokeWidth={2.6} strokeDasharray="4 4" fill="none" />
          <circle cx={18} cy={-12} r={5} fill="#6cc58f" />
        </g>
      );
    case 'gear':
      return (
        <g>
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={-6} y={-30} width={12} height={14} rx={3} fill="#9d86e0" transform={`rotate(${i * 45})`} />
          ))}
          <circle r={20} fill="#b9a6f0" />
          <circle r={8} fill="#fff" />
        </g>
      );
    case 'chart':
      return (
        <g>
          <rect x={-28} y={-28} width={56} height={52} rx={8} fill="#fff" stroke="#c9ebcb" strokeWidth={3} />
          {[
            [-16, 10, '#b3e3f6'],
            [-4, 20, '#6cc58f'],
            [8, 30, '#ffe08a'],
          ].map(([x, h, c]) => (
            <rect key={String(x)} x={Number(x)} y={14 - Number(h)} width={9} height={Number(h)} rx={3} fill={String(c)} />
          ))}
        </g>
      );
    case 'letter':
      return (
        <g transform="rotate(-8)">
          <rect x={-28} y={-20} width={56} height={38} rx={5} fill="#fff" stroke="#f9bdd1" strokeWidth={3} />
          <path d="M-26 -17 L0 4 L26 -17" stroke="#f9bdd1" strokeWidth={3} fill="none" strokeLinejoin="round" />
          <path d="M0 4 c-6 -5 -6 -11 -2 -11 c1 0 2 1 2 2 c0 -1 1 -2 2 -2 c4 0 4 6 -2 11z" fill="#f58ba8" />
        </g>
      );
    case 'frame':
      return (
        <g transform="rotate(5)">
          <rect x={-28} y={-26} width={56} height={46} rx={4} fill="#c98f5f" />
          <rect x={-22} y={-20} width={44} height={34} rx={2} fill="#bfe7f6" />
          <path d="M-22 14 L-8 -2 L2 8 L10 0 L22 14Z" fill="#6cc58f" />
          <circle cx={12} cy={-10} r={5} fill="#ffe08a" />
        </g>
      );
    case 'star':
      return <path d="M0 -28 L8 -9 L28 -8 L12 5 L18 25 L0 14 L-18 25 L-12 5 L-28 -8 L-8 -9Z" fill="#ffd84a" stroke="#f2bd4b" strokeWidth={3} strokeLinejoin="round" />;
    case 'shield':
      return (
        <g>
          <path d="M0 -28 L24 -20 V0 Q24 18 0 28 Q-24 18 -24 0 V-20Z" fill="#b3e3f6" stroke="#6cb9d8" strokeWidth={3} />
          <path d="M-9 0 l6 6 l12 -13" stroke="#357f58" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'hammer':
      return (
        <g transform="rotate(-30)">
          <rect x={-4} y={-14} width={8} height={44} rx={3} fill="#c98f5f" />
          <rect x={-18} y={-26} width={36} height={14} rx={4} fill="#9aa59e" />
        </g>
      );
  }
}

function Paw({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} ${EDGE - 4})`}>
      <ellipse cx={0} cy={0} rx={15} ry={10.5} fill="#3c3a38" stroke="#3b2f29" strokeWidth={6} paintOrder="stroke" />
      <path d="M-4 -3 v6 M4 -3 v6" stroke="#6a6662" strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

export function CameoBack({ spec }: { spec: CameoSpec }) {
  // Only what rises above the sign is drawn, so nothing shows through the frosted board.
  return (
    <>
      <defs>
        <clipPath id="sl-cameo-edge">
          <rect x={-200} y={-400} width={400} height={400 + EDGE + 8} />
        </clipPath>
      </defs>
      <g clipPath="url(#sl-cameo-edge)">
        {spec.who === 'panda' ? (
          <g transform="translate(0 4)">
            <Panda mood="peek" bush={false} sparks={false} />
          </g>
        ) : (
          // centre the llama's head over the sign
          <g transform="translate(-6 54)">
            <Llama mood="idle" sparks={false} />
          </g>
        )}
      </g>
    </>
  );
}

export function CameoFront({ spec }: { spec: CameoSpec }) {
  if (spec.who === 'panda')
    return (
      <g>
        <g transform={`translate(0 ${EDGE - 18}) scale(0.95)`}>
          <PropArt prop={spec.prop} />
        </g>
        <Paw x={-34} />
        <Paw x={34} />
      </g>
    );
  return (
    <g transform={`translate(-80 ${EDGE - 22})`}>
      <g className="m-sprout">
        <PropArt prop={spec.prop} />
      </g>
    </g>
  );
}
