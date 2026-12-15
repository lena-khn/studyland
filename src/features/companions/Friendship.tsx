/** Who they are, how well you know each other, and the photos you've collected along the way. */
import { useState } from 'react';
import { Companion, COMPANIONS } from '@/assets/characters';
import { CritterArt } from '@/assets/critters';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { coatColor } from '@/features/plus/coats';
import { PlusLockInline } from '@/features/plus/PlusMark';
import { Card, Modal, SectionTitle } from '@/components/ui';
import { MEMORIES, PERSONALITY, friendship } from '@/game/companions';
import { formatStudyTime } from '@/game/config';
import { useGame } from '@/stores/game';
import { openLimit, useAllowance } from '@/stores/plus';
import { cn } from '@/lib/utils';

export function FriendshipCard() {
  const c = useGame((s) => s.companion);
  const minutes = c.book?.[c.kind]?.[1] ?? 0;
  const f = friendship(minutes);
  const who = PERSONALITY[c.kind];
  const [open, setOpen] = useState<number | null>(null);
  const say = (t: string) => t.replace('{n}', c.name);
  return (
    <Card className="flex flex-col gap-4 p-4 md:p-6">
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <SectionTitle>About {c.name}</SectionTitle>
          <p className="text-[15px]">{who.traits}.</p>
          <p className="text-[15px] text-muted">Loves {who.loves}.</p>
        </div>
        <div>
          <p className="font-display text-lg font-semibold">{f.title}</p>
          <div className="my-2 h-3 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label={`Friendship with ${c.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(f.pct * 100)}>
            <div className="h-full rounded-full bg-[var(--sl-pink-strong)] transition-[width] duration-700" style={{ width: `${f.pct * 100}%` }} />
          </div>
          <p className="text-sm text-muted">
            {minutes ? `${formatStudyTime(minutes)} of focus together.` : 'Every focus session together counts.'}
            {f.next && ` Next photo at ${formatStudyTime(f.next.min)}.`}
          </p>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label={`Photos with ${c.name}`}>
        {MEMORIES.map((m, i) => {
          const got = i < f.memories;
          return (
            <li key={m.title}>
              {got ? (
                <button type="button" onClick={() => setOpen(i)} className="block w-full rounded-md bg-[#fffdf8] p-2 pb-3 text-left text-[#1d2a24] shadow-[0_0_0_1.5px_var(--sl-outline),2px_3px_0_rgba(29,42,36,.18)] transition-transform hover:-translate-y-1">
                  <Photo i={i} className="aspect-[4/3]" />
                  <span className="mt-2 block text-center font-display text-sm font-semibold">{m.title}</span>
                </button>
              ) : (
                <div className="rounded-md border-2 border-dashed border-line p-2 pb-3">
                  <div className="grid aspect-[4/3] place-items-center rounded-sm bg-bg2 text-sm font-semibold text-muted">{formatStudyTime(m.min)}</div>
                  <span className="mt-2 block text-center text-sm text-muted">{m.title}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {open !== null && (
        <Modal open onClose={() => setOpen(null)} title={MEMORIES[open].title}>
          <Photo i={open} className="aspect-[4/3]" />
          <p className="mt-3 text-center font-display text-lg">{say(MEMORIES[open].caption)}</p>
        </Modal>
      )}
    </Card>
  );
}

function Photo({ i, className }: { i: number; className?: string }) {
  const c = useGame((s) => s.companion);
  return (
    <div className={cn('relative overflow-hidden rounded-sm', className)} role="img" aria-label={`${c.name}: ${MEMORIES[i].title}`}>
      <PlaceVignette place={MEMORIES[i].place} />
      <div className="absolute bottom-0 left-1/2 w-[42%] -translate-x-1/2">
        <CritterArt kind={c.kind} mood={MEMORIES[i].mood} color={coatColor(c.coat)} accessory={c.accessory} size={140} className="h-auto w-full" />
      </div>
    </div>
  );
}

/** Who else is out on your land. Free has one companion out; Plus has up to three. */
export function PalsCard() {
  const c = useGame((s) => s.companion);
  const owned = useGame((s) => s.companionsOwned);
  const toggle = useGame((s) => s.togglePal);
  const a = useAllowance('active-companions');
  const pals = c.pals ?? [];
  const others = owned.filter((k) => k !== c.kind);
  const max = Math.max(a.limit - 1, pals.length);
  if (!others.length) return null; // nobody else to bring along yet
  return (
    <Card className="flex flex-col gap-3 p-4 md:p-6">
      <SectionTitle>Out on your land</SectionTitle>
      <p className="-mt-2 text-sm text-muted">
        {a.limit > 1 ? `${c.name} can bring up to ${a.limit - 1} friends along. ${pals.length} of ${a.limit - 1} out.` : `${c.name} is out with you.`}
      </p>
      <ul className="flex flex-wrap gap-2">
        {others.map((k) => {
          const on = pals.some((p) => p.kind === k);
          const full = !on && pals.length >= max;
          const name = c.book?.[k]?.[0] ?? COMPANIONS.find((x) => x.kind === k)?.name.split(' ')[0] ?? k;
          return (
            <li key={k}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => (full && a.limit === 1 ? openLimit('active-companions', { title: `${name} and ${c.name}, together` }) : toggle(k))}
                disabled={full && a.limit > 1}
                className={cn('flex min-h-12 items-center gap-2 rounded-full py-1 pl-1.5 pr-4 font-semibold transition-colors disabled:opacity-50', on ? 'bg-[var(--sl-mint)] shadow-[0_0_0_2px_var(--sl-outline)]' : 'bg-bg2 hover:bg-ink/10')}
              >
                <svg viewBox="-20 -36 40 40" width={40} height={40} aria-hidden>
                  <Companion kind={k} mood={on ? 'happy' : 'idle'} />
                </svg>
                {name}
                {full && a.limit === 1 && <PlusLockInline />}
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
