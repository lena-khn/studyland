import { useState, type ReactNode } from 'react';
import { Check, Footprints, Scissors, Shirt, Shuffle, Smile, Sparkles } from 'lucide-react';
import {
  ACCENT_PICK,
  ACCESSORIES,
  BAGS,
  BOTTOM_PICK,
  BOTTOMS,
  GLASSES,
  HATS,
  SHOE_STYLES,
  wornGlasses,
  wornHat,
  EXPRESSIONS,
  EYE_COLORS,
  EYE_STYLES,
  HAIR_PICK,
  HAIR_STYLES,
  OUTFIT_PICK,
  OUTFITS,
  SKIN_PICK,
  type AvatarConfig,
} from '@/assets/characters';
import { Button, Tabs } from '@/components/ui';
import { cn } from '@/lib/utils';
import { isPlus } from '@/game/plans';
import { plusGate, useHasPlus } from '@/stores/plus';
import { PlusBadge } from '@/features/plus/PlusMark';

/** Avatar fields with Plus pieces (see PLUS_CONTENT / AVATAR_GATES in game/plans). */
type WardrobeKind = 'hair' | 'outfit' | 'hat' | 'glasses' | 'bag' | 'expression';
import { AVATAR_MOODS, Avatar, AvatarPortrait, type AvatarFrame, type Pose } from '@/assets/characters';

/* ───────── Illustrated stage (shared with the companions page) ───────── */

/** A little garden stage: soft sky, sun (or moon), clouds, a grassy island with flowers. Children are drawn standing at (0,0). */
export function CharacterStage({ children, night = false, className, viewBox = '-44 -74 88 84', label }: { children: ReactNode; night?: boolean; className?: string; viewBox?: string; label?: string }) {
  const [vx, vy, vw, vh] = viewBox.split(' ').map(Number);
  return (
    <div className={cn('relative overflow-hidden rounded-blob', night ? 'bg-lav' : 'bg-sky/60', className)}>
      <svg viewBox={viewBox} className="block h-full w-full" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        {/* sky decorations */}
        {night ? (
          <g>
            <path d={`M${vx + vw - 16} ${vy + 10} a7 7 0 1 0 6 11 a5.6 5.6 0 1 1 -6 -11z`} fill="#fff3b0" opacity={0.95} />
            {[
              [vx + 14, vy + 12],
              [vx + 30, vy + 22],
              [vx + vw - 34, vy + 30],
            ].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r={0.9} fill="#fff" className="anim-twinkle" />
            ))}
          </g>
        ) : (
          <g>
            <circle cx={vx + vw - 15} cy={vy + 15} r={7} fill="#ffe08a" />
            <circle cx={vx + vw - 15} cy={vy + 15} r={10} fill="#ffe08a" opacity={0.3} className="anim-glow" />
          </g>
        )}
        <g fill="#fff" opacity={night ? 0.35 : 0.9}>
          <path d={`M${vx + 8} ${vy + 26} a4 4 0 0 1 4 -4 a5 5 0 0 1 9 -1 a3.6 3.6 0 0 1 4 5 z`} />
          <path d={`M${vx + vw - 40} ${vy + 34} a3 3 0 0 1 3 -3 a4 4 0 0 1 7 -1 a3 3 0 0 1 3 4 z`} />
        </g>
        {/* distant hill */}
        <ellipse cx={0} cy={vy + vh + 2} rx={vw * 0.75} ry={vh * 0.42} fill={night ? '#b9c8b6' : '#c9ebcb'} />
        {/* grass island */}
        <ellipse cx={0} cy={4} rx={36} ry={9.5} fill="#c08955" />
        <ellipse cx={0} cy={1.5} rx={36} ry={9} fill="#9ddc7f" stroke={'#57ad82'} strokeOpacity={0.4} strokeWidth={0.8} />
        <path d="M-30 -1 Q-20 -6 -6 -6.6" stroke="#fff" strokeOpacity={0.45} strokeWidth={1} fill="none" strokeLinecap="round" />
        {/* flowers + sprout (storytelling details) */}
        {[
          [-26, 2, '#f7a7bf'],
          [24, 4, '#ffe08a'],
          [29, -1, '#fffaf3'],
        ].map(([x, y, c]) => (
          <g key={`${x}`}>
            <path d={`M${x} ${y} v-3`} stroke="#57ad82" strokeWidth={0.8} />
            {[0, 72, 144, 216, 288].map((a) => (
              <circle key={a} cx={(x as number) + Math.cos((a * Math.PI) / 180) * 1.2} cy={(y as number) - 3.4 + Math.sin((a * Math.PI) / 180) * 1.2} r={0.95} fill={c as string} />
            ))}
            <circle cx={x as number} cy={(y as number) - 3.4} r={0.6} fill="#f2bd4b" />
          </g>
        ))}
        <g className="anim-sway">
          <path d="M-20 5 v-4" stroke="#57ad82" strokeWidth={0.9} strokeLinecap="round" />
          <path d="M-20 2 c-1 -2.4 -3.6 -2.6 -4.4 -1.6 c0.8 1.6 2.8 2.2 4.4 1.6z M-20 1.4 c0.8 -2.6 3.6 -3 4.4 -2 c-0.6 1.8 -2.8 2.6 -4.4 2z" fill="#8fd18a" />
        </g>
        {children}
      </svg>
    </div>
  );
}

/* ───────── option controls ───────── */

function Swatches({ label, values, value, onChange }: { label: string; values: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-extrabold text-muted">{label}</legend>
      <div className="flex flex-wrap gap-2.5">
        {(value && !values.includes(value) ? [value, ...values] : values).map((c, i) => {
          const on = value === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => onChange(c)}
              aria-pressed={on}
              aria-label={`${label} ${i + 1}`}
              className={cn(
                'grid h-10 w-10 place-items-center rounded-full shadow-[inset_0_-3px_0_rgba(57,71,62,.12)] transition-transform duration-150',
                on ? 'scale-110 ring-[3px] ring-[var(--sl-green-deep)] ring-offset-2 ring-offset-[var(--sl-card)]' : 'ring-1 ring-ink/10 hover:scale-105',
              )}
              style={{ background: c }}
            >
              {on && (
                <span className="grid h-5 w-5 place-items-center rounded-full bg-white/85 text-leaf">
                  <Check size={13} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** A big tappable option with an illustrated thumbnail. */
export function OptionTile({ selected, onClick, label, children, badge }: { selected: boolean; onClick: () => void; label: string; children: ReactNode; badge?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'relative flex flex-col items-center gap-1 rounded-tile p-2 pb-2.5 transition-all duration-150',
        selected ? '-translate-y-0.5 bg-mint shadow-soft ring-2 ring-[var(--sl-green-deep)]' : 'bg-card2 ring-1 ring-line hover:-translate-y-0.5 hover:bg-mint/40',
      )}
    >
      {selected && (
        <span className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-brand text-[#1f3a2b] shadow-soft">
          <Check size={14} strokeWidth={3} />
        </span>
      )}
      {children}
      <span className="text-xs font-extrabold capitalize">{label}</span>
      {badge}
    </button>
  );
}

function Thumb({ cfg, frame }: { cfg: AvatarConfig; frame: AvatarFrame }) {
  return (
    <span className="block h-16 w-16 overflow-hidden rounded-2xl bg-card" aria-hidden>
      <AvatarPortrait cfg={cfg} frame={frame} className="block h-full w-full" />
    </span>
  );
}

/** Preview moods and activities for the live plush preview. */
const PREVIEW_POSES: Array<{ id: string; label: string; pose: Pose }> = [
  ...AVATAR_MOODS,
  { id: 'garden', label: 'Gardening', pose: 'garden' },
  { id: 'cook', label: 'Cooking', pose: 'cook' },
  { id: 'build', label: 'Building', pose: 'build' },
];

/** The live preview: the avatar on its little garden island. */
function PreviewStage({ cfg, pose, className }: { cfg: AvatarConfig; pose: Pose; className?: string }) {
  return (
    <CharacterStage night={pose === 'sleep'} className={className} viewBox="-36 -67 72 79" label="Your avatar">
      <Avatar cfg={cfg} pose={pose} />
    </CharacterStage>
  );
}

const NICE: Record<string, string> = {
  auto: 'Matching', maryjanes: 'Mary Janes', sunhat: 'Sun hat', none: 'None',
  curtain: 'Curtain bangs', hijab: 'Hijab', messy: 'Messy', wavy: 'Wavy', pony: 'Ponytail',
  denim: 'Denim jacket', varsity: 'Varsity jacket', wide: 'Wide leg', cargo: 'Cargo', loafers: 'Loafers',
};
const nice = (v: string) => NICE[v] ?? v;

/** A labelled grid of illustrated option tiles. */
function Choices<T extends string>({ label, values, value, onPick, thumb, badge }: { label: string; values: readonly T[]; value: T; onPick: (v: T) => void; thumb: (v: T) => ReactNode; badge?: (v: T) => ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-extrabold text-muted">{label}</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2.5">
        {values.map((v) => (
          <OptionTile key={v} label={nice(v)} selected={value === v} onClick={() => onPick(v)} badge={badge?.(v)}>
            {thumb(v)}
          </OptionTile>
        ))}
      </div>
    </fieldset>
  );
}

type Section = 'face' | 'hair' | 'outfit' | 'shoes' | 'extras';
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];

/** A random, complete look. Without Plus it only uses free pieces (onboarding starts everyone here). */
export function randomAvatar(hasPlus = false): AvatarConfig {
  const freeOnly = <T extends string>(k: WardrobeKind, xs: readonly T[]) => (hasPlus ? xs : xs.filter((x) => !isPlus(k, x)));
  return {
    skin: pick(SKIN_PICK),
    hair: pick(freeOnly('hair', HAIR_STYLES)),
    hairColor: pick(HAIR_PICK),
    outfit: pick(freeOnly('outfit', OUTFITS)),
    outfitColor: pick(OUTFIT_PICK),
    accessory: pick(ACCESSORIES.filter((a) => a !== 'glasses' && a !== 'beanie')),
    expression: pick(freeOnly('expression', EXPRESSIONS)),
    bottom: pick(BOTTOMS),
    bottomColor: pick(BOTTOM_PICK),
    shoes: pick(SHOE_STYLES),
    shoeColor: pick(ACCENT_PICK),
    hat: Math.random() < 0.5 ? 'none' : pick(freeOnly('hat', HATS)),
    hatColor: pick(ACCENT_PICK),
    glasses: Math.random() < 0.6 ? 'none' : pick(freeOnly('glasses', GLASSES)),
    bag: Math.random() < 0.5 ? 'none' : pick(freeOnly('bag', BAGS)),
    bagColor: pick(ACCENT_PICK),
    eyes: pick(EYE_STYLES),
    eyeColor: pick(EYE_COLORS),
  };
}

export function AvatarEditor({ value, onChange }: { value: AvatarConfig; onChange: (a: AvatarConfig) => void }) {
  const set = (p: Partial<AvatarConfig>) => onChange({ ...value, ...p });
  const [tab, setTab] = useState<Section>('hair');
  const [pose, setPose] = useState(PREVIEW_POSES[0]);
  // Plus wardrobe: what you were wearing when you opened the editor stays yours (fair downgrade);
  // choosing a different Plus piece needs Plus. The server enforces the same rule on save.
  const hasPlus = useHasPlus();
  const [orig] = useState(value);
  // trying on a locked piece dresses the preview only; it never reaches the saved look
  const [fitting, setFitting] = useState<{ kind: WardrobeKind; v: string; cfg: Partial<AvatarConfig> } | null>(null);
  const shown: AvatarConfig = fitting ? { ...value, ...fitting.cfg } : value;
  const origOf = (k: WardrobeKind): string | undefined => (k === 'hat' ? wornHat(orig) : k === 'glasses' ? wornGlasses(orig) : (orig[k] as string | undefined));
  const locked = (k: WardrobeKind, v: string) => isPlus(k, v) && !hasPlus && origOf(k) !== v;
  const badge = (k: WardrobeKind) => (v: string) => (isPlus(k, v) ? <PlusBadge className="absolute left-1 top-1" size={20} locked={locked(k, v)} /> : undefined);
  const choose = (k: WardrobeKind, v: string, apply: () => void) => {
    if (locked(k, v)) {
      setFitting({ kind: k, v, cfg: { [k]: v, ...(k === 'hat' || k === 'glasses' ? { accessory: 'none' as const } : {}) } as Partial<AvatarConfig> });
      return;
    }
    setFitting(null);
    apply();
  };
  const fitName = () => {
    if (!fitting) return '';
    const label = nice(fitting.v);
    return `${label.charAt(0).toUpperCase()}${label.slice(1)} ${fitting.kind === 'expression' ? 'face' : fitting.kind === 'hair' ? 'hairstyle' : fitting.kind === 'outfit' || fitting.kind === 'glasses' || fitting.kind === 'hat' ? '' : fitting.kind}`.trim();
  };
  const shuffle = () => onChange(randomAvatar(hasPlus));
  const hat = wornHat(value);
  const glasses = wornGlasses(value);
  // choosing a hat/glasses layer retires the old single-slot accessory of the same kind
  const legacyClear = (kind: 'beanie' | 'glasses') => (value.accessory === kind ? { accessory: 'none' as const } : {});

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(240px,320px)_1fr]">
      {/* live preview */}
      <div className="flex flex-col gap-3 lg:sticky lg:top-4">
        <PreviewStage cfg={shown} pose={pose.pose} className="aspect-[4/5] w-full shadow-soft" />
        {fitting && (
          <div role="status" className="flex flex-col items-center gap-2 rounded-tile bg-card p-3 text-center shadow-[0_0_0_1.5px_var(--sl-outline)]">
            <p className="text-sm">
              Trying on <b>{fitName()}</b>. It isn’t saved with your look.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={() => plusGate(fitting.kind, fitting.v, { title: fitName(), preview: <PreviewStage cfg={shown} pose="wave" className="h-72 w-56" /> })}>
                Keep it with Plus
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setFitting(null)}>
                Take it off
              </Button>
            </div>
          </div>
        )}
        <div role="group" aria-label="Preview pose" className="flex flex-wrap justify-center gap-1.5">
          {PREVIEW_POSES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPose(p)}
              aria-pressed={pose.id === p.id}
              className={cn('rounded-full px-3 py-1 text-xs font-extrabold transition-colors', pose.id === p.id ? 'bg-brand text-[#1f3a2b] shadow-[0_2px_0_var(--sl-green-edge)]' : 'bg-ink/[0.05] text-muted hover:text-ink')}
            >
              {p.label}
            </button>
          ))}
        </div>
        <Button variant="soft" size="sm" onClick={shuffle} className="self-center">
          <Shuffle size={15} /> Surprise me
        </Button>
      </div>

      {/* options */}
      <div className="flex min-w-0 flex-col gap-5">
        <Tabs<Section>
          label="Customize"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'hair', label: <span className="flex items-center gap-1.5"><Scissors size={15} /> Hair</span> },
            { id: 'face', label: <span className="flex items-center gap-1.5"><Smile size={15} /> Face</span> },
            { id: 'outfit', label: <span className="flex items-center gap-1.5"><Shirt size={15} /> Clothes</span> },
            { id: 'shoes', label: <span className="flex items-center gap-1.5"><Footprints size={15} /> Shoes</span> },
            { id: 'extras', label: <span className="flex items-center gap-1.5"><Sparkles size={15} /> Hats & bags</span> },
          ]}
        />

        {tab === 'hair' && (
          <>
            <fieldset>
              <legend className="mb-2 text-sm font-extrabold text-muted">Hairstyle</legend>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2.5">
                {HAIR_STYLES.map((h) => (
                  <OptionTile key={h} label={nice(h)} selected={value.hair === h} onClick={() => choose('hair', h, () => set({ hair: h }))} badge={badge('hair')(h)}>
                    <Thumb cfg={{ ...value, hair: h, accessory: 'none', hat: 'none' }} frame="head" />
                  </OptionTile>
                ))}
              </div>
            </fieldset>
            <Swatches label="Hair color" values={HAIR_PICK} value={value.hairColor} onChange={(hairColor) => set({ hairColor })} />
          </>
        )}

        {tab === 'face' && (
          <>
            <fieldset>
              <legend className="mb-2 text-sm font-extrabold text-muted">Expression</legend>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2.5">
                {EXPRESSIONS.map((e) => (
                  <OptionTile key={e} label={nice(e)} selected={value.expression === e} onClick={() => choose('expression', e, () => set({ expression: e }))} badge={badge('expression')(e)}>
                    <Thumb cfg={{ ...value, expression: e }} frame="face" />
                  </OptionTile>
                ))}
              </div>
            </fieldset>
            <Choices label="Eyes" values={EYE_STYLES} value={value.eyes ?? 'lashes'} onPick={(eyes) => set({ eyes })} thumb={(v) => <Thumb cfg={{ ...value, eyes: v }} frame="face" />} />
            <Swatches label="Eye color" values={EYE_COLORS} value={value.eyeColor ?? EYE_COLORS[0]} onChange={(eyeColor) => set({ eyeColor })} />
            <Swatches label="Skin tone" values={SKIN_PICK} value={value.skin} onChange={(skin) => set({ skin })} />
          </>
        )}

        {tab === 'outfit' && (
          <>
            <fieldset>
              <legend className="mb-2 text-sm font-extrabold text-muted">Outfit</legend>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2.5">
                {OUTFITS.map((o) => (
                  <OptionTile key={o} label={nice(o)} selected={value.outfit === o} onClick={() => choose('outfit', o, () => set({ outfit: o }))} badge={badge('outfit')(o)}>
                    <Thumb cfg={{ ...value, outfit: o, accessory: value.accessory === 'scarf' ? 'none' : value.accessory }} frame="body" />
                  </OptionTile>
                ))}
              </div>
            </fieldset>
            <Swatches label="Top color" values={OUTFIT_PICK} value={value.outfitColor} onChange={(outfitColor) => set({ outfitColor })} />
            {value.outfit === 'dress' || value.outfit === 'overalls' || value.outfit === 'pajamas' ? (
              <p className="text-sm font-semibold text-muted">This outfit comes with its own bottoms.</p>
            ) : (
              <>
                <Choices label="Bottoms" values={BOTTOMS} value={value.bottom ?? 'auto'} onPick={(bottom) => set({ bottom })} thumb={(b) => <Thumb cfg={{ ...value, bottom: b, bag: 'none' }} frame="body" />} />
                <Swatches label="Bottoms color" values={BOTTOM_PICK} value={value.bottomColor ?? ''} onChange={(bottomColor) => set({ bottomColor })} />
              </>
            )}
          </>
        )}

        {tab === 'shoes' && (
          <>
            <Choices label="Shoes" values={SHOE_STYLES} value={value.shoes ?? 'auto'} onPick={(shoes) => set({ shoes })} thumb={(v) => <Thumb cfg={{ ...value, shoes: v }} frame="feet" />} />
            <Swatches label="Shoe color" values={ACCENT_PICK} value={value.shoeColor ?? ''} onChange={(shoeColor) => set({ shoeColor })} />
          </>
        )}

        {tab === 'extras' && (
          <>
            <Choices label="Hat" values={HATS} value={hat} badge={badge('hat')} onPick={(v) => choose('hat', v, () => set({ hat: v, ...legacyClear('beanie') }))} thumb={(v) => <Thumb cfg={{ ...value, hat: v, accessory: 'none' }} frame="head" />} />
            {hat !== 'none' && <Swatches label="Hat color" values={ACCENT_PICK} value={value.hatColor ?? ''} onChange={(hatColor) => set({ hatColor })} />}
            <Choices label="Glasses" values={GLASSES} value={glasses} badge={badge('glasses')} onPick={(v) => choose('glasses', v, () => set({ glasses: v, ...legacyClear('glasses') }))} thumb={(v) => <Thumb cfg={{ ...value, glasses: v, hat: 'none', accessory: 'none' }} frame="face" />} />
            <Choices label="Bag" values={BAGS} value={value.bag ?? 'none'} badge={badge('bag')} onPick={(bag) => choose('bag', bag, () => set({ bag }))} thumb={(v) => <Thumb cfg={{ ...value, bag: v }} frame="full" />} />
            {(value.bag ?? 'none') !== 'none' && <Swatches label="Bag color" values={ACCENT_PICK} value={value.bagColor ?? ''} onChange={(bagColor) => set({ bagColor })} />}
            <Choices
              label="Extras"
              values={ACCESSORIES.filter((a) => a !== 'glasses' && a !== 'beanie')}
              value={value.accessory === 'glasses' || value.accessory === 'beanie' ? 'none' : value.accessory}
              onPick={(accessory) => set({ accessory, ...(value.accessory === 'glasses' ? { glasses: 'round' as const } : value.accessory === 'beanie' ? { hat: 'beanie' as const } : {}) })}
              thumb={(a) => <Thumb cfg={{ ...value, accessory: a, hat: a === 'headphones' || a === 'flower' || a === 'sprout' || a === 'bow' ? 'none' : value.hat }} frame={a === 'scarf' ? 'body' : 'head'} />}
            />
          </>
        )}
        <p className="text-xs text-muted">Mix and match as often as you like. Pieces marked with a star are part of StudyLand Plus. Try them on as often as you like.</p>
      </div>
    </div>
  );
}
