/**
 * Renders a study-room diorama (see ./scenes.tsx) with members seated in
 * order, a few ambient villagers and the player's companion. Static scenery
 * is memoised per room; only seated members change between renders.
 *
 * Motion is deliberately calm: slow breathing on characters, steam and lamp
 * glow; anything that flies carries `.sl-ambient` (hidden during focus).
 */
import { memo, useId, useMemo, type ReactNode } from 'react';
import { Avatar, Companion, type AvatarConfig, type CompanionKind, type Mood, type Pose } from '@/assets/characters';
import { iso } from '@/assets/draw';
import { MaterialDefs } from '@/assets/structure';
import { ItemArt, WallDecorArt } from '@/assets/registry';
import { getItem } from '@/engine/catalog';
import { depthSort, type DepthItem } from '@/features/town/depth';
import { Villager } from '@/features/town/villagers';
import { Butterflies, FloorPatternDef, Gulls, Island, Walls, type DecorSpec, type RoomSpec, type SeatSpec } from './kit';

export interface RoomMember {
  cfg: AvatarConfig;
  pose: Pose;
  label: string;
  status?: string;
  /** this member's own pet, sitting at their feet */
  pet?: { kind: CompanionKind; accessory?: string; coat?: string } | null;
}

const ROOM_CSS = `
.rm-scroll { animation: rm-scroll 70s linear infinite; }
@keyframes rm-scroll { from { transform: translateX(0); } to { transform: translateX(var(--rm-w)); } }
@media (prefers-reduced-motion: reduce) { .rm-scroll { animation: none !important; } }
`;

const STATUS_COLORS: Record<string, string> = { focusing: '#ef8fb0', break: '#f2bd4b', available: '#57ad82' };

/** Focusing members study at their seat; everyone else relaxes in it. */
function seatedPose(p: Pose, seat: SeatSpec): Pose {
  if (p === 'study' || p === 'read') return 'study';
  if (p === 'sleep') return seat.act === 'read' ? 'study' : 'sit';
  return 'sit';
}

function decorNode(d: DecorSpec): ReactNode {
  if (d.draw) return d.draw;
  return d.item ? <WallDecorArt itemId={d.item} color={d.color ?? 0} /> : null;
}

function staticItems(spec: RoomSpec): { flat: ReactNode[]; items: DepthItem[] } {
  const flat: ReactNode[] = [];
  const items: DepthItem[] = [];
  (spec.items ?? []).forEach((o, i) => {
    const it = getItem(o.item);
    const [w0, d0] = it?.size ?? [1, 1];
    const [w, d] = o.rot ? [d0, w0] : [w0, d0];
    const [sx, sy] = iso(o.x, o.y, 0);
    const node = (
      <g transform={`translate(${sx} ${sy})${o.rot ? ' scale(-1 1)' : ''}`}>
        <ItemArt itemId={o.item} color={o.color ?? 0} />
      </g>
    );
    if (it?.category === 'rug') flat.push(<g key={`i${i}`}>{node}</g>);
    else items.push({ id: `i${i}`, x0: o.x, x1: o.x + w, y0: o.y, y1: o.y + d, node });
  });
  (spec.props ?? []).forEach((p) => {
    if (p.flat) flat.push(<g key={p.id}>{p.node}</g>);
    else items.push({ id: p.id, x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1, bias: p.bias, node: p.node });
  });
  (spec.npcs ?? []).forEach((n, i) => {
    const [sx, sy] = iso(n.x, n.y, n.z ?? 0);
    items.push({
      id: `n${i}`,
      x0: n.x - 0.2,
      x1: n.x + 0.2,
      y0: n.y - 0.2,
      y1: n.y + 0.2,
      bias: 0.15,
      node: (
        <g transform={`translate(${sx} ${sy})`}>
          <g className="anim-breathe" style={{ animationDelay: `${-i * 0.9}s` }}>
            <Villager look={n.look} pose={n.pose} scale={n.scale ?? (n.look.type === 'avatar' ? 0.95 : 1.05)} />
          </g>
        </g>
      ),
    });
  });
  return { flat, items };
}

function NameTag({ label, status, y }: { label: string; status?: string; y: number }) {
  const text = label.slice(0, 12);
  const w = Math.max(34, text.length * 5.6 + 16);
  return (
    <g transform={`translate(0 ${y})`}>
      <rect x={-w / 2} y={-9} width={w} height={15} rx={7.5} fill="#fffaf3" opacity={0.95} stroke="#e9dccb" />
      <text textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#39473e" y={1.6} style={{ fontFamily: 'var(--font-display)' }}>
        {text}
      </text>
      {status && <circle cx={w / 2 - 1} cy={-7} r={4.2} fill={STATUS_COLORS[status] ?? '#57ad82'} stroke="#fff" strokeWidth={1.5} />}
    </g>
  );
}

export const RoomScene = memo(function RoomScene({
  spec,
  members,
  companion,
  ariaLabel,
  className,
}: {
  spec: RoomSpec;
  members: RoomMember[];
  companion?: { kind: CompanionKind; mood: Mood; accessory?: string; coat?: string } | null;
  ariaLabel: string;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const floorId = `${uid}floor`;
  const base = useMemo(() => staticItems(spec), [spec]);

  const sorted = useMemo(() => {
    const dyn: DepthItem[] = members.slice(0, spec.seats.length).map((m, i) => {
      const seat = spec.seats[i];
      const pose = seatedPose(m.pose, seat);
      const [sx, sy] = iso(seat.x, seat.y, seat.z ?? 0);
      return {
        id: `m${i}`,
        x0: seat.x - 0.2,
        x1: seat.x + 0.2,
        y0: seat.y - 0.2,
        y1: seat.y + 0.2,
        bias: 0.2,
        node: (
          <g transform={`translate(${sx} ${sy})`}>
            <g className="anim-breathe" style={{ animationDelay: `${-i * 0.7}s`, animationDuration: '4.2s' }}>
              <Avatar cfg={m.cfg} pose={pose} />
            </g>
            {m.pet && (
              <g transform="translate(20 6) scale(0.5)" className="anim-breathe" style={{ animationDelay: `${-i * 0.5}s` }}>
                <Companion kind={m.pet.kind} mood={m.status === 'focusing' ? 'focus' : m.status === 'break' ? 'break' : 'idle'} accessory={m.pet.accessory} coat={m.pet.coat} />
              </g>
            )}
            <NameTag label={m.label} status={m.status} y={-64} />
          </g>
        ),
      };
    });
    if (companion && spec.pet) {
      const [sx, sy] = iso(spec.pet.x, spec.pet.y, 0);
      dyn.push({
        id: 'pet',
        x0: spec.pet.x - 0.2,
        x1: spec.pet.x + 0.2,
        y0: spec.pet.y - 0.2,
        y1: spec.pet.y + 0.2,
        bias: 0.2,
        node: (
          <g transform={`translate(${sx} ${sy})`}>
            <g className="anim-breathe">
              <Companion kind={companion.kind} mood={companion.mood} accessory={companion.accessory} coat={companion.coat} />
            </g>
          </g>
        ),
      });
    }
    return depthSort([...base.items, ...dyn]);
  }, [base, members, companion, spec]);

  const H = spec.walls?.height ?? (spec.walls ? 96 : 0);
  const top = Math.max(H, 110) + (spec.backdrop ? 70 : 40);
  const vb = { x: -spec.d * 32 - 56, y: -top, w: (spec.w + spec.d) * 32 + 112, h: (spec.w + spec.d) * 16 + top + 44 };
  const [bx, by] = iso(spec.w * 0.35, spec.d * 0.2, 120);

  return (
    <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className={className} role="img" aria-label={ariaLabel} preserveAspectRatio="xMidYMid meet">
      <style>{ROOM_CSS}</style>
      <defs>
        <FloorPatternDef id={floorId} floor={spec.floor} />
      </defs>
      <MaterialDefs />
      {spec.backdrop}
      <Island spec={spec} floorFill={`url(#${floorId})`} />
      <Walls spec={spec} uid={uid} decorNode={decorNode} />
      {base.flat}
      {sorted.map((d) => (
        <g key={d.id}>{d.node}</g>
      ))}
      {spec.ambient?.includes('butterflies') && <Butterflies cx={bx} cy={by} colors={['#f7a7bf', '#ffd86b']} />}
      {spec.ambient?.includes('gulls') && <Gulls cx={bx - 60} cy={by - 50} />}
    </svg>
  );
});
