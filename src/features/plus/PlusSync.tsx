/**
 * Keeps the Plus mirror in step with the server: on sign-in / sign-out, when
 * the tab comes back, every 15 minutes (so an expiry shows without a reload),
 * and instantly when this account's subscription row changes (Supabase
 * Realtime, RLS-scoped to the owner), so a purchase on another device unlocks
 * here too. Mounts the single paywall and the checkout flow.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/stores/auth';
import { endUse, usePlus } from '@/stores/plus';
import { isCountedSession } from '@/game/economy';
import { useTimer } from '@/stores/timer';
import { supabase } from '@/services/supabase';
import { useSettings } from '@/stores/settings';
import { useSound } from '@/stores/sound';
import { isPlus } from '@/game/plans';
import type { SoundId } from '@/lib/audio';
// the invitation (with its room art) downloads only when it is first opened
const Paywall = lazy(() => import('./Paywall').then((m) => ({ default: m.Paywall })));
const CheckoutFlow = lazy(() => import('./CheckoutFlow').then((m) => ({ default: m.CheckoutFlow })));

export function PlusSync() {
  const user = useAuth((s) => s.user?.id);
  const refresh = usePlus((s) => s.refresh);
  const running = useTimer((s) => !!s.active?.running);
  useEffect(() => {
    refresh();
    const vis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', vis);
    const t = window.setInterval(refresh, 15 * 60_000);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      window.clearInterval(t);
    };
  }, [user, refresh]);

  // live: the server wrote this account's subscription (webhook, confirm, restore, reconcile)
  useEffect(() => {
    if (!supabase || !user) return;
    const sb = supabase;
    const ch = sb
      .channel(`plus:${user}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscriptions', filter: `user_id=eq.${user}` }, async () => {
        const ent = await refresh();
        const s = usePlus.getState();
        if (ent.paid && s.flow.phase === 'verifying') usePlus.setState({ flow: { ...s.flow, phase: 'success' } });
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [user, refresh]);

  // Fair downgrade (game/plans DOWNGRADE_POLICY): when the server says there is no Plus, per-session
  // Plus choices go back to free ones (never mid-session). Persistent things (furniture, outfits,
  // coats, rooms) are left exactly as they are.
  const plus = usePlus((s) => s.ent.plus);
  const known = usePlus((s) => s.loaded && s.ent.source === 'server');
  useEffect(() => {
    if (!known || plus || running) return;
    const st = useSettings.getState();
    if (isPlus('activity', st.focusActivity)) st.set({ focusActivity: 'studying' });
    const snd = useSound.getState();
    for (const [id, v] of Object.entries(snd.volumes)) if (v && isPlus('sound', id)) snd.setVolume(id as SoundId, 0);
  }, [known, plus, running]);

  // a session started with a free try of a Plus activity: when it ends, tell the server. One that was
  // reset or stopped in its first minutes is given back there; a finished one is used.
  useEffect(
    () =>
      useTimer.subscribe((now, before) => {
        const was = before.active;
        // a first counted session opens the free week: ask again once the server has saved it
        const last = now.history[0];
        if (last && last !== before.history[0] && isCountedSession(last) && usePlus.getState().ent.trial?.blocked === 'study-first') window.setTimeout(() => void usePlus.getState().refresh(), 2500);
        if (!was?.activity || now.active?.id === was.id) return;
        const rec = now.history.find((h) => h.id === was.id);
        void endUse('focus-activities', was.id, !rec || !isCountedSession(rec));
      }),
    [],
  );

  // a choice deferred during focus is offered again only when the person returns to it;
  // we just forget it once focus ends so it never pops up on its own
  useEffect(() => {
    if (!running) usePlus.setState({ deferred: null });
  }, [running]);
  const open = usePlus((s) => !!s.paywall);
  const flowing = usePlus((s) => s.flow.phase !== 'idle');
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (open || flowing) setSeen(true);
  }, [open, flowing]);
  return seen ? (
    <Suspense fallback={null}>
      <Paywall />
      <CheckoutFlow />
    </Suspense>
  ) : null;
}
