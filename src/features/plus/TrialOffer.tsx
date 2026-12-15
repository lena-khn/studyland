/**
 * The card-free Plus week, offered next to the paid plans. It is a row with an end date on the server,
 * not a subscription, so there is nothing to cancel and nothing that could charge.
 */
import { useState } from 'react';
import { Button } from '@/components/ui';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { usePlus } from '@/stores/plus';
import { cn } from '@/lib/utils';

export const trialDay = (ms: number) => new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(ms);

/** Nothing at all when the week isn't on offer for this account (used, switched off, under 13, past member). */
export function TrialOffer({ className, onStarted }: { className?: string; onStarted?: () => void }) {
  const user = useAuth((s) => s.user);
  const trial = usePlus((s) => s.ent.trial);
  const plus = usePlus((s) => s.ent.plus);
  const start = usePlus((s) => s.startTrial);
  const [busy, setBusy] = useState(false);
  if (!user || plus || !trial || (trial.blocked && trial.blocked !== 'study-first')) return null;
  const waiting = trial.blocked === 'study-first';
  return (
    <div className={cn('flex flex-col gap-2 rounded-tile bg-[color-mix(in_srgb,var(--sl-mint)_55%,var(--sl-card))] p-3.5', className)}>
      <p className="text-[14px] leading-snug">
        <b>Try all of Plus free for {trial.days} days.</b>{' '}
        {waiting ? 'It opens after your first focus session of 10 minutes or more.' : 'No card, so it can’t turn into a charge. It ends by itself and you keep what you make.'}
      </p>
      {!waiting && (
        <Button
          variant="secondary"
          className="w-full"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            const ok = await start();
            setBusy(false);
            if (!ok) return;
            useGame.getState().toast(`Plus is open for ${trial.days} days. Enjoy the whole world!`);
            onStarted?.();
          }}
        >
          Start my free week
        </Button>
      )}
    </div>
  );
}
