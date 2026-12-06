/**
 * Pre-rendered world sprites (public/sprites/**.png).
 *
 * Rendered from CC0 Kenney 3D kits by tools/sprites/render.mjs with one fixed
 * 2:1 dimetric camera, one light and the StudyLand palette, so every sprite
 * shares the engine grid (64×32 px tiles) and lighting. See
 * docs/ASSET_LICENSES.md for sources and docs/ASSET_STYLE_GUIDE.md §9.
 *
 * The manifest stores each sprite's 1× size and its anchor: the screen
 * position of grid point (0, 0, 0) — the back corner of the footprint.
 */
import { memo } from 'react';
import { iso } from '@/engine/iso';
import manifest from './manifest.json';

export type SpriteName = keyof typeof manifest;
interface Meta {
  w: number;
  h: number;
  ax: number;
  ay: number;
}
const META = manifest as Record<string, Meta>;

export const spriteUrl = (name: SpriteName) => `${import.meta.env.BASE_URL}sprites/${name}.png`;
export const spriteMeta = (name: SpriteName): Meta => META[name];
export const hasSprite = (name: string): name is SpriteName => name in META;

interface SpriteProps {
  name: SpriteName;
  /** grid position of the sprite's footprint origin */
  x: number;
  y: number;
  z?: number;
  /** uniform scale around the anchor */
  s?: number;
  /** mirror horizontally around the anchor (a quarter-turn for symmetric pieces) */
  flip?: boolean;
  /** extra class on an inner wrapper (CSS animations need transform-box: fill-box) */
  className?: string;
  opacity?: number;
  /** animation delay for the inner wrapper */
  delay?: string;
}

/** Draws a sprite with its grid anchor at (x, y, z). */
export const Sprite = memo(function Sprite({ name, x, y, z = 0, s = 1, flip, className, opacity, delay }: SpriteProps) {
  const m = META[name];
  if (!m) return null;
  const [sx, sy] = iso(x, y, z);
  const img = <image href={spriteUrl(name)} x={-m.ax} y={-m.ay} width={m.w} height={m.h} opacity={opacity} />;
  const scale = s !== 1 || flip ? ` scale(${flip ? -s : s} ${s})` : '';
  return <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})${scale}`}>{className ? <g className={className} style={delay ? { animationDelay: delay } : undefined}>{img}</g> : img}</g>;
});

/**
 * A sprite rendered flat in the y = const plane (camera "faceY") and projected
 * onto that wall face here — so in-plane animation (spinning windmill sails)
 * stays correct in perspective.
 */
export function FaceSprite({ name, x, y, z = 0, className }: { name: SpriteName; x: number; y: number; z?: number; className?: string }) {
  const m = META[name];
  if (!m) return null;
  const [sx, sy] = iso(x, y, z);
  // face-space px are 45.25 per tile; map to the dimetric y-face (u → +x, v → down)
  return (
    <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) matrix(0.7071 0.3536 0 0.866 0 0)`}>
      <g className={className}>
        <image href={spriteUrl(name)} x={-m.ax} y={-m.ay} width={m.w} height={m.h} />
      </g>
    </g>
  );
}
