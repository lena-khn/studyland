/** "Skies & seasons": pick the weather or the season over your land. */
import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { TrialChip } from '@/features/plus/TrialChip';
import { PlusBadge } from '@/features/plus/PlusMark';
import { startUse, useAllowance } from '@/stores/plus';
import { SKIES, useSky, type Sky } from './sky';
import { SkyLayer } from './SkyLayer';
import { cn } from '@/lib/utils';

const TREE: Partial<Record<Sky['id'], string>> = { spring: '#f3c3d0', summer: '#7fae5c', autumn: '#d58a43', winter: '#eef4f6', snow: '#eef4f6' };

/** A cottage under that sky: the swatch here, and the moving preview on the paywall and pricing page. */
export function SkyScene({ sky, still = false, className }: { sky: Sky; still?: boolean; className?: string }) {
  const white = sky.id === 'winter' || sky.id === 'snow';
  const lit = sky.id === 'stars' || sky.id === 'winter';
  return (
    <span className={cn('relative block overflow-hidden', className)} style={{ background: sky.swatch[0] }}>
      <svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <path d="M-4 62C20 48 44 50 66 57s40 4 60-3v30H-4Z" fill={sky.swatch[1]} stroke="var(--sl-ink)" strokeWidth="1.4" />
        <path d="M46 39h24v17H46Z" fill="#fff4e2" stroke="var(--sl-ink)" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M42 40 58 26l16 14Z" fill={white ? '#f3f7f9' : '#d98a63'} stroke="var(--sl-ink)" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M55 56v-9h6v9" fill="#8aae8a" stroke="var(--sl-ink)" strokeWidth="1.2" />
        <path d="M49 43h4v4h-4ZM63 43h4v4h-4Z" fill={lit ? '#ffe08a' : '#cfe4ea'} stroke="var(--sl-ink)" strokeWidth="1" />
        <path d="M92 57V42" stroke="#7a5a42" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="92" cy="36" r="10" fill={TREE[sky.id] ?? '#83a97c'} stroke="var(--sl-ink)" strokeWidth="1.4" />
      </svg>
      <SkyLayer sky={sky} still={still} box />
    </span>
  );
}

function Option({ sky, busy, pick }: { sky: Sky; busy: boolean; pick: (s: Sky) => void }) {
  const on = useSky((s) => s.current === sky.id);
  const opened = useSky((s) => s.opened.includes(sky.id));
  const season = sky.kind === 'season';
  const a = useAllowance(season ? 'seasons' : 'custom-weather', season ? sky.id : undefined);
  const locked = !opened && a.left === 0;
  return (
    <li>
      <button
        type="button"
        disabled={busy}
        onClick={() => pick(sky)}
        aria-pressed={on}
        className={cn('relative flex h-full w-full flex-col overflow-hidden rounded-tile bg-card text-left transition', on ? 'shadow-[0_0_0_2.5px_var(--sl-outline),0_0_0_6px_var(--sl-honey)]' : 'shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--sl-outline)_45%,transparent)] hover:-translate-y-0.5')}
      >
        <SkyScene sky={sky} className="h-24 w-full shrink-0" />
        {locked && <PlusBadge className="absolute right-2 top-2" size={22} locked />}
        {on && (
          <span className="absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-inkfill text-on-ink">
            <Check size={14} strokeWidth={3} />
          </span>
        )}
        <span className="flex flex-1 flex-col gap-1 px-3 py-2.5">
          <span className="font-display text-[1rem] font-bold leading-tight">{sky.name}</span>
          <span className="text-[12.5px] leading-snug text-muted">{sky.blurb}</span>
          {season && !opened && <TrialChip feature="seasons" k={sky.id} className="mt-auto" />}
        </span>
      </button>
    </li>
  );
}

export function SkyPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const current = useSky((s) => s.current);
  const { unlimited } = useAllowance('custom-weather');
  const [busy, setBusy] = useState(false);
  const pick = async (s: Sky) => {
    if (!useSky.getState().opened.includes(s.id)) {
      setBusy(true);
      const preview = <SkyScene sky={s} className="h-56 w-72 rounded-tile shadow-[0_0_0_2px_var(--sl-outline)]" />;
      const ok = await (s.kind === 'season' ? startUse('seasons', { key: s.id, title: `${s.name} on your land`, preview }) : startUse('custom-weather', { title: s.name, preview }));
      setBusy(false);
      // the paywall, if any, needs the room: this sheet steps aside
      if (!ok) return onClose();
    }
    useSky.getState().show(s.id);
    onClose();
  };
  const list = (kind: Sky['kind']) => (
    <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {SKIES.filter((s) => s.kind === kind).map((s) => (
        <Option key={s.id} sky={s} busy={busy} pick={(x) => void pick(x)} />
      ))}
    </ul>
  );
  return (
    <Modal open={open} onClose={onClose} title="Skies & seasons" wide>
      <p className="text-sm text-muted">
        Pick something different for the air over your land. It stays until you change it or close StudyLand.
        {!unlimited && ' Switching back to one you’ve opened this visit doesn’t use another try.'}
      </p>
      {current && (
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => (useSky.getState().clear(), onClose())}>
          Back to today’s sky
        </Button>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold">Weather</h3>
        <TrialChip feature="custom-weather" />
      </div>
      {list('weather')}
      <h3 className="mt-6 font-display text-lg font-bold">Seasons</h3>
      {list('season')}
    </Modal>
  );
}
