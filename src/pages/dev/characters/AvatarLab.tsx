/** /dev/avatars — every pose, hairstyle, outfit and view of the live avatar rig. DEV only. */
import { Avatar, COMPANIONS, Companion, DEFAULT_AVATAR, HAIR_STYLES, OUTFITS, type AvatarConfig, type Pose } from '@/assets/characters';
import { LlamaArt, PandaArt } from '@/world/mascots';

const CAST: AvatarConfig[] = [
  { ...DEFAULT_AVATAR, skin: '#e4b08a', hair: 'messy', hairColor: '#2b2422', outfit: 'hoodie', outfitColor: '#9fb39a', bottom: 'cargo', bottomColor: '#6e6a5a', shoes: 'sneakers', accessory: 'headphones' },
  { ...DEFAULT_AVATAR, skin: '#9c6a4b', hair: 'curtain', hairColor: '#2b2422', outfit: 'cardigan', outfitColor: '#d8cab0', bottom: 'wide', bottomColor: '#4b504c', shoes: 'loafers', glasses: 'round' },
  { ...DEFAULT_AVATAR, skin: '#f2d5c0', hair: 'wavy', hairColor: '#4a3329', outfit: 'sweater', outfitColor: '#aec7d4', bottom: 'skirt', bottomColor: '#c9b896', shoes: 'loafers', bag: 'tote', bagColor: '#e7dac2' },
  { ...DEFAULT_AVATAR, skin: '#c98e66', hair: 'hijab', hairColor: '#c7a59b', outfit: 'denim', outfitColor: '#7f97ad', bottom: 'skirt', bottomColor: '#ebe3d3', shoes: 'sneakers', bag: 'backpack', bagColor: '#a87b57' },
];
const OLD: AvatarConfig = { ...DEFAULT_AVATAR, bottom: 'auto' }; // a saved look from the old candy palette

const POSES: Pose[] = ['stand', 'wave', 'cheer', 'happy', 'proud', 'read', 'eat', 'sleep', 'wake', 'cook', 'garden', 'build', 'paint', 'play', 'sit', 'study', 'type', 'write', 'think', 'relax'];

function Cell({ children, label, vb = '-26 -64 52 68', h = 150 }: { children: React.ReactNode; label: string; vb?: string; h?: number }) {
  return (
    <figure className="flex flex-col items-center rounded-tile border border-line bg-card p-1">
      <svg viewBox={vb} height={h} className="block">
        {children}
      </svg>
      <figcaption className="text-[11px] text-muted">{label}</figcaption>
    </figure>
  );
}

export default function AvatarLab() {
  return (
    <main className="min-h-dvh bg-bg p-5">
      <h1 className="font-display text-display">Avatar lab</h1>
      <section className="mt-4">
        <h2 className="mb-2 font-display text-title">Poses</h2>
        <div className="flex flex-wrap gap-2">
          {POSES.map((p, i) => (
            <Cell key={p} label={p}>
              <Avatar cfg={CAST[i % 4]} pose={p} snack={p === 'eat' ? 'mug' : 'cookie'} />
            </Cell>
          ))}
          <Cell label="walk (front)">
            <Avatar cfg={CAST[0]} pose="walk" />
          </Cell>
          <Cell label="walk (right)">
            <Avatar cfg={CAST[2]} pose="walk" facing="right" />
          </Cell>
          <Cell label="walk (left)">
            <Avatar cfg={CAST[3]} pose="walk" facing="left" />
          </Cell>
          <Cell label="old saved look">
            <Avatar cfg={OLD} pose="stand" />
          </Cell>
        </div>
      </section>
      <section className="mt-5">
        <h2 className="mb-2 font-display text-title">Back view</h2>
        <div className="flex flex-wrap gap-2">
          {CAST.map((c, i) => (
            <Cell key={i} label={i % 2 ? 'sit, back' : 'stand, back'}>
              <Avatar cfg={c} pose={i % 2 ? 'type' : 'stand'} view="back" />
            </Cell>
          ))}
        </div>
      </section>
      <section className="mt-5">
        <h2 className="mb-2 font-display text-title">Hair</h2>
        <div className="flex flex-wrap gap-2">
          {HAIR_STYLES.map((h, i) => (
            <Cell key={h} label={h} vb="-17 -64 34 34" h={90}>
              <Avatar cfg={{ ...CAST[i % 4], hair: h, hairColor: ['#2b2422', '#6b4a35', '#a7764f', '#4a3329'][i % 4], accessory: 'none', glasses: 'none' }} />
            </Cell>
          ))}
        </div>
      </section>
      <section className="mt-5">
        <h2 className="mb-2 font-display text-title">Outfits</h2>
        <div className="flex flex-wrap gap-2">
          {OUTFITS.map((o, i) => (
            <Cell key={o} label={o}>
              <Avatar cfg={{ ...CAST[(i + 1) % 4], outfit: o, bag: 'none' }} />
            </Cell>
          ))}
          {(['beanie', 'cap', 'bucket', 'beret', 'sunhat'] as const).map((h, i) => (
            <Cell key={h} label={h} vb="-20 -68 40 40" h={100}>
              <Avatar cfg={{ ...CAST[i % 4], hat: h, hatColor: '#7f8a78', accessory: 'none' }} />
            </Cell>
          ))}
        </div>
      </section>
      <section className="mt-5">
        <h2 className="mb-2 font-display text-title">Companions</h2>
        <div className="flex flex-wrap gap-2">
          {COMPANIONS.map((c, i) => (
            <Cell key={c.kind} label={c.kind} vb="-22 -38 44 42" h={100}>
              <Companion kind={c.kind} mood={(['idle', 'happy', 'focus', 'wave', 'sleep', 'eat', 'read'] as const)[i % 7]} />
            </Cell>
          ))}
          <figure className="flex items-end gap-2 rounded-tile border border-line bg-card p-1">
            <PandaArt mood="wave" bush={false} className="h-28 w-28" />
            <LlamaArt mood="idle" className="h-28 w-28" />
          </figure>
        </div>
      </section>
      <section className="mt-5">
        <h2 className="mb-2 font-display text-title">In-app sizes, with a companion</h2>
        <div className="flex items-end gap-6 rounded-card border border-line bg-[#e9efe4] p-4">
          {[40, 64, 110].map((h) => (
            <svg key={h} viewBox="-40 -64 80 68" height={h} className="block">
              <g transform="translate(-10 0)">
                <Avatar cfg={CAST[0]} pose="play" />
              </g>
              <g transform="translate(20 0)">
                <Companion kind="panda" mood="happy" />
              </g>
            </svg>
          ))}
        </div>
      </section>
    </main>
  );
}
