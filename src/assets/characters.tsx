/**
 * StudyLand characters: the public entry point for avatars and companions.
 *
 * Every character is drawn in one shared 2D plush line (./plush/kit.tsx): soft
 * rounded shapes, clean warm outlines, felt sheen, stitched seams, glossy eyes
 * and blush. The avatar lives in ./plush/avatar.tsx, the companions in
 * ./critters.tsx; both are anchored with their feet at (0,0) so every scene,
 * card and town sprite places them the same way.
 */
import { Critter, type CritterKind, type CritterMood } from './critters';
import { coatColor } from '@/features/plus/coats';

export * from './plush/config';
export { Avatar, AvatarPortrait, type AvatarFrame, type AvatarProps } from './plush/avatar';

/** Kept for older callers: plush shading now ships inside every avatar, so this renders nothing. */
export function PlushDefs() {
  return null;
}

/* ═════════════════════════ Companions ═════════════════════════ */

/* ───────────────────────── companions ─────────────────────────
 * The art lives in ./critters.tsx (one shared skeleton for every species).
 * This wrapper keeps the original small coordinate frame (≈ 40 units tall,
 * origin on the ground) so every scene, card and town sprite that already
 * places companions keeps working unchanged. */

export type CompanionKind = CritterKind;
export type Mood = CritterMood;
export const MOODS: Mood[] = ['idle', 'walk', 'wave', 'focus', 'read', 'break', 'eat', 'cook', 'garden', 'build', 'paint', 'play', 'sleep', 'wake', 'happy', 'cheer'];

export const COMPANIONS: Array<{ kind: CompanionKind; name: string; color: string; price: number; blurb: string }> = [
  { kind: 'cat', name: 'Mochi the Cat', color: '#ffc99c', price: 0, blurb: 'Naps in sunbeams, purrs at good notes.' },
  { kind: 'bunny', name: 'Puff the Bunny', color: '#fffaf3', price: 0, blurb: 'Hops over to cheer every finished task.' },
  { kind: 'panda', name: 'Bao the Panda', color: '#fffdf9', price: 0, blurb: 'Munches bamboo slowly and never rushes you.' },
  { kind: 'hamster', name: 'Nibbles the Hamster', color: '#f7bd7c', price: 60, blurb: 'Stuffs its cheeks with seeds and squeaks at every tick-off.' },
  { kind: 'duckling', name: 'Sunny the Duckling', color: '#ffe27a', price: 80, blurb: 'Still wearing its eggshell — learning right alongside you.' },
  { kind: 'frog', name: 'Mossy the Frog', color: '#93d47d', price: 90, blurb: 'Sits perfectly still while you focus, then does a happy hop.' },
  { kind: 'bear', name: 'Bun the Bear', color: '#cf9a6c', price: 120, blurb: 'Gives the coziest hugs after long days.' },
  { kind: 'llama', name: 'Lulu the Llama', color: '#fdf3e2', price: 140, blurb: 'Hums quietly while you work and never takes off its scarf.' },
  { kind: 'capybara', name: 'Yuzu the Capybara', color: '#c99b6c', price: 160, blurb: 'The calmest friend in town. Keeps a yuzu on its head for luck.' },
  { kind: 'fox', name: 'Maple the Fox', color: '#f69a57', price: 180, blurb: 'Curls up by the window and guards your quiet hours.' },
  { kind: 'penguin', name: 'Pip the Penguin', color: '#55689a', price: 0, blurb: 'Waddles beside you during breaks.' },
  { kind: 'dog', name: 'Biscuit the Puppy', color: '#f4d4a6', price: 100, blurb: 'Wags so hard at every streak, the whole room wiggles.' },
  { kind: 'star', name: 'Twinkle the Star', color: '#ffd860', price: 0, blurb: 'Glows a little brighter when you focus.' },
  { kind: 'cloud', name: 'Nimbus the Cloud', color: '#f8fbff', price: 150, blurb: 'Floats softly and hums rainy lullabies.' },
];

/** Companion in the shared small frame (fits viewBox "-22 -36 44 40"). */
export function Companion({ kind, mood = 'idle', color, accessory, coat }: { kind: CompanionKind; mood?: Mood; color?: string; accessory?: string; /** StudyLand Plus coat id */ coat?: string }) {
  const k = COMPANIONS.some((c) => c.kind === kind) ? kind : 'cat';
  return (
    <g transform="translate(0 1.4) scale(0.158)">
      <Critter kind={k} mood={mood} color={color ?? coatColor(coat)} accessory={accessory} />
    </g>
  );
}

/** Helper for UIs: renders a single portrait of a companion inside its own SVG. */
export function CompanionPortrait({ kind, mood = 'idle', accessory, size = 96, className }: { kind: CompanionKind; mood?: Mood; accessory?: string; size?: number; className?: string }) {
  return (
    <svg viewBox="-20 -38 40 42" width={size} height={(size * 42) / 40} className={className} aria-hidden>
      <Companion kind={kind} mood={mood} accessory={accessory} />
    </svg>
  );
}
