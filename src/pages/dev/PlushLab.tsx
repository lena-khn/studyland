/**
 * Development-only character sheet (not routed in production builds): the 2D
 * plush cast side by side — every mood/pose, a spread of customisations,
 * seated and back views, and the companions in the same line — to check that
 * people and animals read as one family.
 */
import { useState } from 'react';
import {
  AVATAR_MOODS,
  Avatar,
  COMPANIONS,
  Companion,
  DEFAULT_AVATAR,
  EXPRESSIONS,
  type AvatarConfig,
  type Mood,
  type Pose,
} from '@/assets/characters';

const CAST: AvatarConfig[] = [
  DEFAULT_AVATAR,
  { ...DEFAULT_AVATAR, skin: '#e4b08a', hair: 'short', hairColor: '#2f2626', outfit: 'tee', outfitColor: '#b9d8b5', bottom: 'shorts', bottomColor: '#8098c0', shoes: 'sneakers', eyes: 'round', glasses: 'round' },
  { ...DEFAULT_AVATAR, skin: '#9c6a4b', hair: 'puffs', hairColor: '#2f2626', outfit: 'overalls', outfitColor: '#ffe5a3', eyes: 'sparkle', accessory: 'flower' },
  { ...DEFAULT_AVATAR, skin: '#ffe3cf', hair: 'long', hairColor: '#f1d28b', outfit: 'dress', outfitColor: '#d8c9f1', eyes: 'lashes', accessory: 'bow' },
  { ...DEFAULT_AVATAR, skin: '#c98e66', hair: 'curly', hairColor: '#8a5a3c', outfit: 'sweater', outfitColor: '#f2a7a0', hat: 'beanie', hatColor: '#9ed8f7', bag: 'backpack', bagColor: '#f4735d' },
  { ...DEFAULT_AVATAR, skin: '#6f4a35', hair: 'braids', hairColor: '#2f2626', outfit: 'cardigan', outfitColor: '#bfdff0', bottom: 'skirt', bottomColor: '#5d6b62', shoes: 'maryjanes', eyes: 'gentle', glasses: 'heart' },
  { ...DEFAULT_AVATAR, skin: '#f6cfae', hair: 'pony', hairColor: '#e98aa9', outfit: 'pajamas', outfitColor: '#c6b3f2', accessory: 'headphones' },
  { ...DEFAULT_AVATAR, skin: '#e4b08a', hair: 'buns', hairColor: '#5b4036', outfit: 'hoodie', outfitColor: '#9ed8f7', hat: 'sunhat', bag: 'tote', bagColor: '#ffd86b', accessory: 'scarf' },
];

const COMPANION_MOODS: Mood[] = ['idle', 'wave', 'happy', 'focus', 'read', 'sleep', 'cheer', 'walk'];
const EXTRA_POSES: Pose[] = ['study', 'type', 'think', 'eat', 'cook', 'garden', 'build', 'paint'];

function Tile({ label, children, h = 70 }: { label: string; children: React.ReactNode; h?: number }) {
  return (
    <figure className="flex flex-col items-center gap-1 rounded-xl border border-ink/10 bg-white/70 p-2">
      <svg viewBox={`-27 ${-h + 6} 54 ${h}`} className="h-36 w-28">
        {children}
      </svg>
      <figcaption className="text-xs font-bold text-ink/70">{label}</figcaption>
    </figure>
  );
}

export default function PlushLab() {
  const [who, setWho] = useState(0);
  const cfg = CAST[who];
  return (
    <main className="min-h-screen bg-paper p-6 text-ink">
      <h1 className="font-display text-3xl font-extrabold">Plush cast sheet</h1>
      <p className="mb-4 text-sm text-ink/70">2D plush avatars and companions, one material. Pick a cast member to see every mood.</p>

      <section className="mb-6 flex flex-wrap gap-2">
        {CAST.map((c, i) => (
          <button key={i} onClick={() => setWho(i)} className={`rounded-xl border p-1 ${i === who ? 'border-moss bg-mint' : 'border-ink/10 bg-white/70'}`} aria-label={`Cast ${i + 1}`}>
            <svg viewBox="-27 -60 54 64" className="h-24 w-20">
              <Avatar cfg={c} pose="stand" />
            </svg>
          </button>
        ))}
      </section>

      <h2 className="mb-2 font-display text-xl font-bold">Moods</h2>
      <section className="mb-6 grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
        {AVATAR_MOODS.map((m) => (
          <Tile key={m.id} label={m.label}>
            <Avatar cfg={cfg} pose={m.pose} />
          </Tile>
        ))}
        {EXTRA_POSES.map((p) => (
          <Tile key={p} label={p}>
            <Avatar cfg={cfg} pose={p} />
          </Tile>
        ))}
        {EXPRESSIONS.map((e) => (
          <Tile key={e} label={`face: ${e}`}>
            <Avatar cfg={{ ...cfg, expression: e }} pose="stand" />
          </Tile>
        ))}
        <Tile label="back, walking">
          <Avatar cfg={cfg} pose="walk" view="back" />
        </Tile>
        <Tile label="back, seated">
          <Avatar cfg={cfg} pose="type" view="back" />
        </Tile>
      </section>

      <h2 className="mb-2 font-display text-xl font-bold">With a companion</h2>
      <section className="mb-6 grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2">
        {COMPANIONS.slice(0, 8).map((c, i) => (
          <figure key={c.kind} className="flex flex-col items-center rounded-xl border border-ink/10 bg-white/70 p-2">
            <svg viewBox="-30 -60 72 64" className="h-36 w-44">
              <Avatar cfg={CAST[i % CAST.length]} pose={i % 2 ? 'wave' : 'happy'} />
              <g transform="translate(25 0) scale(0.95)">
                <Companion kind={c.kind} mood={i % 2 ? 'wave' : 'happy'} />
              </g>
            </svg>
            <figcaption className="text-xs font-bold text-ink/70">{c.name}</figcaption>
          </figure>
        ))}
      </section>

      <h2 className="mb-2 font-display text-xl font-bold">Companions</h2>
      <section className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
        {COMPANIONS.map((c) =>
          COMPANION_MOODS.slice(0, 1).map((m) => (
            <figure key={c.kind + m} className="flex flex-col items-center rounded-xl border border-ink/10 bg-white/70 p-2">
              <svg viewBox="-22 -38 44 42" className="h-20 w-20">
                <Companion kind={c.kind} mood={m} />
              </svg>
              <figcaption className="text-xs font-bold text-ink/70">{c.kind}</figcaption>
            </figure>
          )),
        )}
      </section>
    </main>
  );
}
