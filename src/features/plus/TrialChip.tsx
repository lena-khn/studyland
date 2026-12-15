/**
 * What's left of a free allowance, shown *before* someone starts: "3 free sessions available",
 * "2 of 3 trials remaining", "2 of 3 left this week", "Trial completed". One quiet paper pill with the
 * Plus star, the same everywhere. Plus members never see it.
 */
import { allowanceLabel, rule, type FeatureId } from '@/game/access';
import { useAllowance } from '@/stores/plus';
import { useAuth } from '@/stores/auth';
import { LockGlyph, PlusStar } from './PlusMark';
import { cn } from '@/lib/utils';

/** Little dots: filled = still available. Only for small trial counts. */
function Pips({ limit, left }: { limit: number; left: number }) {
  return (
    <span className="flex items-center gap-[3px]" aria-hidden>
      {Array.from({ length: limit }, (_, i) => (
        <span key={i} className={cn('h-[7px] w-[7px] rounded-full shadow-[0_0_0_1.2px_var(--sl-outline)]', i < left ? 'bg-[var(--sl-honey)]' : 'bg-transparent')} />
      ))}
    </span>
  );
}

export function TrialChip({ feature, k, className, short = false }: { feature: FeatureId; /** for per-key trials (a season) */ k?: string; className?: string; short?: boolean }) {
  const a = useAllowance(feature, k);
  const signedIn = useAuth((s) => !!s.user);
  if (a.unlimited) return null;
  const r = rule(feature);
  const done = a.left === 0;
  const resets = r.period === 'week' && done && a.resetsAt ? ` · more on ${new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(a.resetsAt)}` : '';
  const text = allowanceLabel(feature, a);
  return (
    <span
      className={cn('inline-flex w-fit items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-[12px] font-semibold leading-none text-ink shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--sl-outline)_55%,transparent)]', done && 'text-muted', className)}
      title={signedIn ? undefined : 'Free tries are saved to a free account'}
    >
      {done && r.period !== 'week' ? <LockGlyph size={11} /> : a.limit <= 5 && r.period !== 'total' ? <Pips limit={a.limit} left={a.left} /> : <PlusStar size={13} title={null} />}
      {short ? (done ? 'Plus' : `${a.left} left`) : `${text}${resets}`}
    </span>
  );
}
