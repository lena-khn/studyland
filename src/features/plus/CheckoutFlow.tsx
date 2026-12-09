/**
 * What the person sees around Paddle's checkout overlay:
 *  - verifying: a calm "your companion is checking with the bank" card while
 *    the server confirms the payment with Paddle (never a celebration before);
 *  - success: a short welcome: a Plus place opens like a window, companions in
 *    Plus coats hop in, a few leaves and stars drift down, then "back to <thing>";
 *  - pending / failed / closed: plain, kind words and a way back.
 *
 * Short (under 3s of motion), skippable, and reduced-motion aware.
 */
import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { CritterArt } from '@/assets/critters';
import { Button } from '@/components/ui';
import { useGame } from '@/stores/game';
import { usePlus } from '@/stores/plus';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { COATS } from './coats';
import { PlusStar, PlusWordmark } from './PlusMark';
import { SPRING, useReducedMotion } from '@/lib/motion';
import type { CritterKind } from '@/assets/critters';

const FRIENDS: Array<{ kind: CritterKind; coat: number; x: string; delay: number; flip?: boolean }> = [
  { kind: 'bunny', coat: 1, x: '8%', delay: 0.55 },
  { kind: 'panda', coat: 3, x: '70%', delay: 0.7, flip: true },
  { kind: 'fox', coat: 4, x: '82%', delay: 0.85, flip: true },
];

function Drift({ reduced }: { reduced: boolean }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        x: (i * 61) % 100,
        d: 1.6 + ((i * 37) % 10) / 10,
        delay: 0.3 + ((i * 13) % 9) / 10,
        r: (i * 47) % 360,
        star: i % 3 === 0,
        c: ['#7fa88f', '#e9c27a', '#f2c3cf', '#a9bf92'][i % 4],
      })),
    [],
  );
  if (reduced) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute top-0"
          style={{ left: `${b.x}%` }}
          initial={{ y: -30, rotate: b.r, opacity: 0 }}
          animate={{ y: 320, rotate: b.r + 220, opacity: [0, 1, 1, 0] }}
          transition={{ duration: b.d, delay: b.delay, ease: 'easeIn' }}
        >
          {b.star ? (
            <PlusStar size={14} title={null} />
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12">
              <path d="M1 11C1 5 5 1 11 1 11 7 7 11 1 11Z" fill={b.c} stroke="var(--sl-ink)" strokeWidth="1" />
            </svg>
          )}
        </motion.span>
      ))}
    </div>
  );
}

function Welcome({ onDone }: { onDone: (goBack: boolean) => void }) {
  const reduced = useReducedMotion();
  const kind = useGame((s) => s.companion.kind);
  const flow = usePlus((s) => s.flow);
  const title = flow.ctx?.title;
  return (
    <>
      <div className="relative h-56 overflow-hidden border-b-[length:var(--sl-line)] border-[var(--sl-outline)] sm:h-64">
        {/* the window opens onto a Plus place */}
        <motion.div className="absolute inset-0" initial={reduced ? false : { clipPath: 'inset(48% 48% 48% 48% round 24px)' }} animate={{ clipPath: 'inset(0% 0% 0% 0% round 0px)' }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.3, 1] }}>
          <PlaceVignette place={flow.ctx?.kind === 'environment' && flow.ctx.id ? flow.ctx.id : 'sakura-garden'} />
        </motion.div>
        <Drift reduced={reduced} />
        {/* your companion in the middle, friends hop in */}
        <motion.div className="absolute bottom-0 left-1/2 w-[26%] -translate-x-1/2" initial={reduced ? false : { y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...SPRING.bouncy, delay: 0.35 }}>
          <motion.div animate={reduced ? undefined : { y: [0, -14, 0] }} transition={{ delay: 1.2, duration: 0.5, repeat: 2, repeatDelay: 0.35 }}>
            <CritterArt kind={kind} mood="cheer" color={COATS[0].color} size={140} className="h-auto w-full drop-shadow-[2px_3px_0_rgba(29,42,36,.2)]" />
          </motion.div>
        </motion.div>
        {FRIENDS.filter((f) => f.kind !== kind).map((f) => (
          <motion.div key={f.kind} className="absolute bottom-0 w-[16%]" style={{ left: f.x }} initial={reduced ? false : { y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...SPRING.bouncy, delay: f.delay }}>
            <CritterArt kind={f.kind} mood="happy" color={COATS[f.coat].color} size={90} className={f.flip ? 'h-auto w-full -scale-x-100' : 'h-auto w-full'} />
          </motion.div>
        ))}
        <motion.span className="sl-sticker absolute left-1/2 top-4 -translate-x-1/2 px-3 py-1 text-[13px]" initial={reduced ? false : { scale: 0.4, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: -2, opacity: 1 }} transition={{ ...SPRING.bouncy, delay: 0.95 }}>
          <PlusStar size={16} title={null} /> welcome to plus
        </motion.span>
      </div>
      <div className="flex flex-col items-center gap-3 p-6 text-center">
        <h2 id="flow-title" className="sl-display text-[2rem]">
          Your world just <span className="sl-mark">grew</span>.
        </h2>
        <p className="max-w-sm text-[14.5px] text-muted">
          Payment confirmed. {title ? <><b className="text-text">{title}</b> is unlocked, and so is everything else in Plus.</> : 'Plus places, collections, coats and the wardrobe are all unlocked.'}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button autoFocus onClick={() => onDone(true)}>{title ? `back to ${title.toLowerCase()}` : 'carry on'}</Button>
          <Button variant="ghost" onClick={() => onDone(false)}>
            look around plus
          </Button>
        </div>
        <p className="text-[12px] text-muted">A receipt is on its way to your email. Manage Plus any time in Settings → Subscription.</p>
      </div>
    </>
  );
}

export function CheckoutFlow() {
  const flow = usePlus((s) => s.flow);
  const end = usePlus((s) => s.endFlow);
  const open = usePlus((s) => s.open);
  const nav = useNavigate();
  const kind = useGame((s) => s.companion.kind);
  const visible = flow.phase === 'verifying' || flow.phase === 'success' || flow.phase === 'pending' || flow.phase === 'failed' || flow.phase === 'closed';

  // a closed checkout is just a quiet note that fades by itself
  useEffect(() => {
    if (flow.phase !== 'closed') return;
    const t = window.setTimeout(end, 5000);
    return () => window.clearTimeout(t);
  }, [flow.phase, end]);

  const finish = (goBack: boolean) => {
    const back = flow.returnTo;
    end();
    if (goBack && back) nav(back);
    else if (!goBack) nav('/app/plus');
  };

  if (flow.phase === 'closed')
    return createPortal(
      <div role="status" className="sl-surface fixed bottom-5 left-1/2 z-[85] flex -translate-x-1/2 items-center gap-3 px-4 py-2.5 text-[14px]">
        <span>Checkout closed. Nothing was charged.</span>
        <button type="button" className="underline underline-offset-2" onClick={() => (end(), open(flow.ctx ?? { kind: 'general' }))}>
          back to plans
        </button>
        <button type="button" aria-label="Dismiss" onClick={end} className="text-muted hover:text-text">
          <X className="h-4 w-4" />
        </button>
      </div>,
      document.body,
    );

  return createPortal(
    <AnimatePresence>
      {visible && (
        <motion.div key="flow" className="fixed inset-0 z-[85] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[#1d2a24]/45" aria-hidden />
          <motion.div role="dialog" aria-modal="true" aria-labelledby="flow-title" className="relative w-full max-w-lg overflow-hidden rounded-sheet bg-card shadow-[0_0_0_var(--sl-line)_var(--sl-outline),var(--sl-drop)]" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={SPRING.soft}>
            {flow.phase === 'success' ? (
              <Welcome onDone={finish} />
            ) : (
              <div className="flex flex-col items-center gap-3 p-7 text-center" aria-live="polite">
                <CritterArt kind={kind} mood={flow.phase === 'failed' ? 'idle' : 'read'} size={120} />
                {flow.phase === 'verifying' && (
                  <>
                    <PlusWordmark />
                    <h2 id="flow-title" className="sl-display text-[1.7rem]">Checking with the bank…</h2>
                    <p className="max-w-sm text-[14px] text-muted">Paddle is confirming your payment. Plus unlocks the moment it’s confirmed, usually within a few seconds.</p>
                    <span className="mt-1 flex gap-1.5" aria-hidden>
                      {[0, 1, 2].map((i) => (
                        <motion.span key={i} className="h-2 w-2 rounded-full bg-[var(--sl-ink)]" animate={{ opacity: [0.25, 1, 0.25] }} transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18 }} />
                      ))}
                    </span>
                  </>
                )}
                {flow.phase === 'pending' && (
                  <>
                    <h2 id="flow-title" className="sl-display text-[1.7rem]">Payment received, still confirming</h2>
                    <p className="max-w-sm text-[14px] text-muted">Paddle hasn’t confirmed it to us yet. This sometimes takes a minute. Plus will switch on by itself, on every device, as soon as it does. You won’t be charged twice.</p>
                    <div className="flex gap-2">
                      <Button onClick={() => (end(), nav('/app/settings/subscription'))}>see subscription</Button>
                      <Button variant="ghost" onClick={end}>
                        close
                      </Button>
                    </div>
                  </>
                )}
                {flow.phase === 'failed' && (
                  <>
                    <h2 id="flow-title" className="sl-display text-[1.7rem]">That didn’t go through</h2>
                    <p className="max-w-sm text-[14px] text-muted">{flow.message ?? 'The checkout ran into a problem.'} Nothing changed in StudyLand and nothing was charged.</p>
                    <div className="flex gap-2">
                      <Button onClick={() => (end(), open(flow.ctx ?? { kind: 'general' }))}>try again</Button>
                      <Button variant="ghost" onClick={end}>
                        not now
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
