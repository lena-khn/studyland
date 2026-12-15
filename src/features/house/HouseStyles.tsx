/**
 * House styles, from Build. Looking at any style on the sample cottage is always free. Seeing a Plus
 * style on *your* house uses one of three tries (and then stays open); keeping it needs Plus. The saved
 * house is only changed by "Use this style", after the cost is shown, and Undo brings the old one back.
 */
import { useMemo, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { HouseScene } from '@/engine/HouseScene';
import { MiniHouse } from '@/assets/miniHouse';
import { PointCoin } from '@/components/brand';
import { Button, Modal, Toggle } from '@/components/ui';
import { PlusBadge } from '@/features/plus/PlusMark';
import { TrialChip } from '@/features/plus/TrialChip';
import { hasExterior } from '@/features/exterior/apply';
import { unlockLabel } from '@/game/config';
import { useGame } from '@/stores/game';
import { openLimit, startUse, useHasPlus, usePlus } from '@/stores/plus';
import { cn, uid } from '@/lib/utils';
import { freeHouse } from './demo';
import { HOUSE_STYLES, applyStyle, plantGarden, quoteStyle, type HouseStyle } from './styles';

export function HouseStyles({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  return (
    <Modal open={open} onClose={onClose} title="House styles" wide>
      {open && <Body onClose={onClose} onDone={onDone} />}
    </Modal>
  );
}

function Body({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const house = useGame((s) => s.house);
  const owned = useGame((s) => s.owned);
  const wallet = useGame((s) => s.wallet);
  const commit = useGame((s) => s.commitHouse);
  const buy = useGame((s) => s.buy);
  const snapshot = useGame((s) => s.takeSnapshot);
  const plus = useHasPlus();
  const opened = usePlus((s) => s.access['house-styles']?.refs);
  const [style, setStyle] = useState<HouseStyle>(HOUSE_STYLES[0]);
  const [garden, setGarden] = useState(false);
  const [night, setNight] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const mine = hasExterior(house);
  // a Plus style is shown on the sample cottage until it has been opened on this house
  const onMine = mine && (!style.plus || plus || !!opened?.[style.id]);
  const look = useMemo(() => {
    const base = applyStyle(onMine ? house : freeHouse(), style);
    return garden ? plantGarden(base, style, () => uid('obj')).next : base;
  }, [onMine, house, style, garden]);
  const q = useMemo(() => quoteStyle(look, owned, wallet.studyMin), [look, owned, wallet.studyMin]);
  const same = onMine && JSON.stringify(look) === JSON.stringify(house);
  const short = q.cost - wallet.points;

  const seeOnMine = async () => {
    setBusy(true);
    await startUse('house-styles', { ref: style.id, title: style.name });
    setBusy(false);
  };
  const use = () => {
    if (style.plus && !plus) return onClose(), openLimit('house-styles', { title: style.name });
    setErr(null);
    snapshot(`Before ${style.name}`);
    for (const id of q.unlock) {
      const r = buy(id);
      if (!r.ok) return setErr(r.reason ?? 'That couldn’t be unlocked.');
    }
    const r = commit(look, { label: style.name });
    if (!r.ok) return setErr(r.reason ?? 'That style couldn’t be used.');
    onClose();
    onDone(`${style.name} is on your land. Undo brings the last look back.`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-64 overflow-hidden rounded-tile bg-[linear-gradient(180deg,#dff0f7_0%,#eef6e4_62%,#dcebc8_100%)] shadow-[0_0_0_2px_var(--sl-outline)] sm:h-80">
        <HouseScene house={look} view="exterior" fit="land" interactive={false} setting="flat" className={cn('h-full w-full', night && 'sl-night-grade')} ariaLabel={`${style.name} on ${onMine ? 'your house' : 'a sample cottage'}`} />
        {night && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[#1b2550]/25" />}
        <span className="sl-sticker absolute left-3 top-3 px-2.5 py-1 text-[12px]">{onMine ? 'On your house' : 'On a sample cottage'}</span>
        <button type="button" aria-pressed={night} aria-label={night ? 'Show it by day' : 'Show it at night'} onClick={() => setNight(!night)} className="sl-ctl absolute right-3 top-3 grid place-items-center">
          {night ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1 basis-56">
          <h3 className="font-display text-xl font-bold">{style.name}</h3>
          <p className="text-sm text-muted">{style.blurb}</p>
        </div>
        <Toggle checked={garden} onChange={setGarden} label="Add its garden" />
      </div>

      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        {!mine ? (
          <p className="text-sm">Build your first walls and roof, then any of these can go on them.</p>
        ) : !onMine ? (
          <>
            <Button onClick={seeOnMine} loading={busy}>
              See it on my house
            </Button>
            <TrialChip feature="house-styles" />
          </>
        ) : same ? (
          <p className="text-sm font-semibold">Your house looks like this now.</p>
        ) : (
          <>
            <Button onClick={use} disabled={short > 0 || q.needsStep !== null}>
              Use this style · {q.cost ? <><PointCoin size={16} /> {q.cost}</> : 'free'}
            </Button>
            {q.needsStep !== null ? <span className="text-sm text-muted">{unlockLabel(q.needsStep)}.</span> : short > 0 && <span className="text-sm text-muted">{short} more Study Points to go.</span>}
          </>
        )}
        {err && <p role="alert" className="text-sm font-semibold text-danger">{err}</p>}
      </div>

      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6" aria-label="Styles">
        {HOUSE_STYLES.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              aria-pressed={style.id === s.id}
              onClick={() => (setStyle(s), setErr(null))}
              className={cn('relative flex h-full w-full flex-col rounded-tile p-1.5 text-center transition-colors', style.id === s.id ? 'bg-[color-mix(in_srgb,var(--sl-honey)_40%,var(--sl-card))] shadow-[0_0_0_2px_var(--sl-outline)]' : 'bg-bg2 hover:bg-ink/10')}
            >
              <MiniHouse spec={{ exterior: { paint: s.paint, facade: s.facade, roofColor: s.roofColor, decor: s.decor }, roof: s.roof, door: { id: s.door[0], color: s.door[1] }, window: { id: s.window[0], color: s.window[1] } }} className="h-20 w-full" />
              <span className="mt-1 text-[12.5px] font-semibold leading-tight">{s.name}</span>
              {s.plus && <PlusBadge size={18} locked={!plus} className="absolute right-1.5 top-1.5" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
