import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { COMPANIONS, Companion, type CompanionKind, type Mood } from '@/assets/characters';
import { useGame } from '@/stores/game';
import { Button, Card, Input, PageHeader, Pill, SectionTitle } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { PointCoin } from '@/components/brand';
import { CharacterStage, OptionTile } from '@/features/avatar/AvatarEditor';
import { cn } from '@/lib/utils';
import { cleanText } from '@/lib/sanitize';
import { CritterArt } from '@/assets/critters';
import { COATS } from '@/features/plus/coats';
import { PlusBadge, PlusStar } from '@/features/plus/PlusMark';
import { openLimit, plusGate, useHasPlus } from '@/stores/plus';
import { TrialChip } from '@/features/plus/TrialChip';
import { Outings } from '@/features/outings/Outings';
import { FriendshipCard, PalsCard } from '@/features/companions/Friendship';

const ACCESSORIES = [
  { id: 'none', name: 'None', price: 0 },
  { id: 'bow', name: 'Ribbon bow', price: 25 },
  { id: 'scarf', name: 'Cozy scarf', price: 30 },
  { id: 'hat', name: 'Little hat', price: 35 },
];
const MOODS: Array<{ id: Mood; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'wave', label: 'Waving' },
  { id: 'walk', label: 'Walking' },
  { id: 'focus', label: 'Studying' },
  { id: 'read', label: 'Reading' },
  { id: 'break', label: 'Tea break' },
  { id: 'eat', label: 'Snack' },
  { id: 'cook', label: 'Cooking' },
  { id: 'garden', label: 'Gardening' },
  { id: 'build', label: 'Building' },
  { id: 'paint', label: 'Painting' },
  { id: 'play', label: 'Playing' },
  { id: 'sleep', label: 'Napping' },
  { id: 'wake', label: 'Waking up' },
  { id: 'happy', label: 'Happy' },
  { id: 'cheer', label: 'Cheering' },
];

export default function CompanionsPage() {
  const companion = useGame((s) => s.companion);
  const ownedList = useGame((s) => s.companionsOwned);
  const accOwned = useGame((s) => s.accessoriesOwned);
  const points = useGame((s) => s.wallet.points);
  const setCompanion = useGame((s) => s.setCompanion);
  const choose = useGame((s) => s.chooseCompanion);
  const buyCompanion = useGame((s) => s.buyCompanion);
  const buyAccessory = useGame((s) => s.buyAccessory);
  const [name, setName] = useState(companion.name);
  const [mood, setMood] = useState<Mood>('happy');
  const [msg, setMsg] = useState<string | null>(null);
  const info = COMPANIONS.find((c) => c.kind === companion.kind);
  const hasPlus = useHasPlus();
  // the name box follows whoever is chosen
  useEffect(() => setName(companion.name), [companion.kind, companion.name]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <PageHeader mascot={{ who: 'panda', prop: 'heart' }}
        title="Companions"
        subtitle="Friends who keep you company — always happy to see you."
        art={<NavIcon name="companion" size={40} />}
        actions={
          <Pill tone="butter" className="px-3 py-1 text-sm">
            <PointCoin size={16} /> {points}
          </Pill>
        }
      />

      <Card className="grid items-start gap-6 p-4 md:grid-cols-[minmax(260px,340px)_1fr] md:p-6">
        <div className="flex flex-col gap-3">
          <CharacterStage night={mood === 'sleep'} viewBox="-34 -46 68 56" className="aspect-[68/56] w-full shadow-soft" label={`${companion.name}, ${MOODS.find((m) => m.id === mood)?.label ?? mood}`}>
            <g>
              <Companion kind={companion.kind} mood={mood} accessory={companion.accessory} coat={companion.coat} />
            </g>
          </CharacterStage>
          <div className="text-center">
            <p className="font-display text-2xl leading-tight">{companion.name}</p>
            {info && <p className="text-xs font-bold text-muted">{info.name.split(' ').slice(1).join(' ')}</p>}
          </div>
          <div role="group" aria-label="Preview mood" className="flex flex-wrap justify-center gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMood(m.id)}
                aria-pressed={mood === m.id}
                className={cn('rounded-full px-3 py-1 text-xs font-extrabold transition-colors', mood === m.id ? 'bg-brand text-[#1f3a2b] shadow-[0_2px_0_var(--sl-green-edge)]' : 'bg-ink/[0.05] text-muted hover:text-ink')}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = cleanText(name, 20);
              if (n) setCompanion({ name: n });
              setMsg('Name saved!');
            }}
          >
            <label className="flex flex-1 flex-col gap-1.5 text-sm font-extrabold text-muted">
              Name
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} />
            </label>
            <Button type="submit" variant="secondary">
              Rename
            </Button>
          </form>

          <fieldset>
            <legend className="mb-2 text-sm font-extrabold text-muted">Accessories</legend>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2.5">
              {ACCESSORIES.map((a) => {
                const has = a.price === 0 || accOwned.includes(a.id);
                return (
                  <OptionTile
                    key={a.id}
                    label={a.name}
                    selected={companion.accessory === a.id}
                    onClick={() => {
                      if (!has) {
                        const r = buyAccessory(a.id, a.price);
                        if (!r.ok) return setMsg(r.reason ?? null);
                      }
                      setCompanion({ accessory: a.id });
                      setMsg(null);
                    }}
                    badge={
                      !has ? (
                        <Pill tone="butter">
                          <PointCoin size={12} /> {a.price}
                        </Pill>
                      ) : undefined
                    }
                  >
                    <svg viewBox="-17 -33 34 34" className="h-16 w-16 rounded-2xl bg-card" aria-hidden>
                      <Companion kind={companion.kind} mood="idle" accessory={a.id} />
                    </svg>
                  </OptionTile>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-muted">
              Coats <PlusStar size={14} />
            </legend>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2.5">
              <OptionTile label="Natural" selected={!companion.coat} onClick={() => setCompanion({ coat: undefined })}>
                <svg viewBox="-17 -33 34 34" className="h-16 w-16 rounded-2xl bg-card" aria-hidden>
                  <Companion kind={companion.kind} mood="idle" accessory={companion.accessory} />
                </svg>
              </OptionTile>
              {COATS.map((c) => (
                <OptionTile
                  key={c.id}
                  label={c.name}
                  selected={companion.coat === c.id}
                  onClick={() => {
                    // keeping the coat you already wear never needs Plus; choosing a new one does
                    if (companion.coat !== c.id && !plusGate('coat', c.id, { title: `${c.name} ${companion.name}`, preview: <CritterArt kind={companion.kind} mood="happy" color={c.color} accessory={companion.accessory} size={220} /> })) return;
                    setCompanion({ coat: c.id });
                    setMsg(null);
                  }}
                  badge={!hasPlus ? <PlusBadge size={20} locked={companion.coat !== c.id} /> : <PlusBadge size={20} />}
                >
                  <svg viewBox="-17 -33 34 34" className="h-16 w-16 rounded-2xl bg-card" aria-hidden>
                    <Companion kind={companion.kind} mood="idle" accessory={companion.accessory} coat={c.id} />
                  </svg>
                </OptionTile>
              ))}
            </div>
            {!hasPlus && companion.coat && <p className="mt-1.5 text-xs text-muted">{companion.name} keeps the coat they’re wearing. New coats come with StudyLand Plus.</p>}
          </fieldset>
          {msg && (
            <p className="self-start rounded-full bg-mint px-3 py-1 text-sm font-bold" role="status">
              {msg}
            </p>
          )}
        </div>
      </Card>

      <FriendshipCard />
      <PalsCard />
      <Outings />

      <section id="collection" aria-label="Collection" className="flex scroll-mt-6 flex-col gap-3">
        <div className="sl-surface rounded-tile px-5 pb-3 pt-4">
        <SectionTitle action={<TrialChip feature="companions" />}>Collection</SectionTitle>
        {!hasPlus && <p className="-mt-1 text-sm text-muted">{companion.name} is yours for good. Plus opens the door to everyone else, adopted with Study Points.</p>}
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {COMPANIONS.map((c) => {
            const has = ownedList.includes(c.kind);
            const active = companion.kind === c.kind;
            // everyone after your starter is adopted with Plus; whoever you've adopted stays, with or without it
            const plusLocked = !has && !active && !hasPlus;
            const gate = () => openLimit('companions', { title: c.name, preview: <CritterArt kind={c.kind as CompanionKind} mood="happy" size={220} /> });
            return (
              <li key={c.kind}>
                <Card className={cn('flex h-full flex-col items-center gap-2 p-4 text-center transition-transform hover:-translate-y-0.5', active && 'ring-2 ring-[var(--sl-green-deep)]')}>
                  <div className="relative grid w-full place-items-center rounded-tile pt-2" style={{ background: `color-mix(in srgb, ${c.color} 30%, var(--sl-card-2))` }}>
                    <svg viewBox="-22 -38 44 42" width={120} height={115} overflow="visible" aria-hidden>
                      <ellipse cx={0} cy={1.5} rx={18} ry={4.5} fill="#9ddc7f" opacity={0.55} />
                      <Companion kind={c.kind as CompanionKind} mood={active ? 'happy' : has ? 'idle' : 'sleep'} accessory={active ? companion.accessory : undefined} />
                    </svg>
                    {plusLocked ? (
                      <PlusBadge className="absolute right-2 top-2" size={24} locked />
                    ) : (
                      !has && (
                        <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-card text-muted shadow-soft" aria-label="Not adopted yet">
                          <Lock size={14} />
                        </span>
                      )
                    )}
                  </div>
                  <h3 className="text-base">{c.name}</h3>
                  <p className="flex-1 text-xs text-muted">{c.blurb}</p>
                  {active ? (
                    <Pill tone="sage">With you now</Pill>
                  ) : plusLocked ? (
                    <Button size="sm" variant="secondary" onClick={gate}>
                      <PlusStar size={14} title={null} /> adopt with plus
                    </Button>
                  ) : has ? (
                    <Button size="sm" variant="secondary" onClick={() => choose(c.kind)}>
                      Choose
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={points < c.price}
                      onClick={() => {
                        const r = buyCompanion(c.kind, c.price);
                        setMsg(r.ok ? `Welcome home, ${c.name}!` : r.reason ?? null);
                      }}
                    >
                      {c.price ? <>Adopt · <PointCoin size={14} /> {c.price}</> : 'Welcome home'}
                    </Button>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
