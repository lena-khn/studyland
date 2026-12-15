import { claimDevice } from './deviceOwner';
import { setAnalyticsChild } from '@/services/analytics';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { usePlan } from '@/stores/plan';
import { useTimer } from '@/stores/timer';
import { cloud, onHouseRefused } from '@/services/cloud';
import { usePlus } from '@/stores/plus';
import { pullPlanner, pushPlanner, startPlanSync } from '@/services/planSync';
import { useSettings } from '@/stores/settings';
import { Button, Modal } from '@/components/ui';
import type { AvatarConfig, CompanionKind } from '@/assets/characters';

/**
 * After sign-in, the server is the source of truth for points, study time, ownership
 * and the house. A brand-new account may import guest progress exactly once;
 * the server caps imported values and validates every item id.
 */
export function CloudSync() {
  const user = useAuth((s) => s.user);
  const setRole = useAuth((s) => s.setRole);
  const [offer, setOffer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const done = useRef<string | null>(null);

  const applyServer = (st: NonNullable<Awaited<ReturnType<typeof cloud.pull>>>) => {
    const g = useGame.getState();
    const ach: Record<string, number> = {};
    Object.entries(st.achievements ?? {}).forEach(([k, v]) => (ach[k] = new Date(v).getTime()));
    useGame.setState({
      wallet: { ...g.wallet, points: st.points, studyMin: st.xp }, // server keeps counted study minutes in `xp`
      owned: { 'paint-cream': 1, ...st.owned },
      house: st.house ?? g.house,
      achievements: { ...g.achievements, ...ach },
      // adopted companions live in the server's inventory (`companion-fox`)
      companionsOwned: Array.from(new Set([...Object.keys(st.owned ?? {}).filter((k) => k.startsWith('companion-')).map((k) => k.slice(10) as CompanionKind), ...((st.profile.companion as { kind?: CompanionKind } | null)?.kind ? [(st.profile.companion as { kind: CompanionKind }).kind] : [])])),
      profile: {
        ...g.profile,
        displayName: st.profile.display_name || g.profile.displayName,
        username: st.profile.username || g.profile.username,
        bio: st.profile.bio ?? g.profile.bio,
        ageGroup: (st.profile.age_group as 'child' | 'teen' | 'adult' | null) ?? g.profile.ageGroup,
        plotId: st.profile.plot_id ?? g.profile.plotId,
        // every account gets a display name at sign-up, so that alone doesn't mean setup was finished
        onboarded: g.profile.onboarded || !!st.profile.age_group || !!st.profile.companion,
      },
      avatar: (st.profile.avatar as AvatarConfig) ?? g.avatar,
      companion: (st.profile.companion as typeof g.companion | null) ?? g.companion,
    });
    setRole((st.profile.role as 'member' | 'moderator' | 'admin') ?? 'member');
  };

  const age = useGame((s) => s.profile.ageGroup);
  useEffect(() => setAnalyticsChild(age === 'child'), [age]);
  useEffect(() => startPlanSync(), []);
  useEffect(
    () =>
      onHouseRefused(() => {
        useGame.getState().toast('That last change has more rooms than your plan saves. It’s only on this device.');
        void usePlus.getState().refreshAccess();
      }),
    [],
  );

  useEffect(() => {
    if (!user || done.current === user.id) return;
    done.current = user.id;
    // someone else's planner and house never carry over into this account
    claimDevice(user.id);
    (async () => {
      const st = await cloud.pull();
      useAuth.setState({ serverAge: st ? ((st.profile.age_group as 'child' | 'teen' | 'adult' | null) ?? null) : 'unknown' });
      if (!st) return;
      const g = useGame.getState();
      const localProgress = g.wallet.studyMin > 0 || Object.keys(g.house.floors).length > 0;
      const serverFresh = !st.profile.guest_imported && st.xp === 0 && (!st.house || Object.keys(st.house.floors ?? {}).length === 0);
      if (serverFresh && localProgress) setOffer(true);
      else applyServer(st);
      const p = usePlan.getState();
      if (!p.tasks.length && !p.subjects.length && !p.events.length && !p.notes.length) await pullPlanner();
      else void pushPlanner().catch(() => undefined);
      const s = useSettings.getState();
      cloud.saveProfile({ daily_goal_min: s.dailyGoalMin, privacy: s.privacy });
    })();
  }, [user]);

  const importGuest = async () => {
    setBusy(true);
    setErr(null);
    const g = useGame.getState();
    const payload = {
      points: g.wallet.points,
      xp: g.wallet.studyMin, // counted study minutes (the server column is still called xp)
      owned: { ...g.owned, ...Object.fromEntries(g.companionsOwned.map((k) => [`companion-${k}`, 1])) },
      house: g.house,
      achievements: Object.keys(g.achievements),
      profile: { display_name: g.profile.displayName, avatar: g.avatar, companion: g.companion, age_group: g.profile.ageGroup, plot_id: g.profile.plotId },
      tasks: usePlan.getState().tasks.slice(0, 500),
      sessions: useTimer.getState().history.slice(0, 2000).map((h) => ({ id: h.id, kind: h.kind, mode: h.mode, started_at: h.startedAt, ended_at: h.endedAt, duration_ms: h.durationMs, subject: h.subjectId })),
    };
    const r = await cloud.importGuest(payload);
    if (!r.ok) setErr(r.error ?? 'Import failed');
    const st = await cloud.pull();
    if (st) applyServer(st);
    setBusy(false);
    if (r.ok) setOffer(false);
  };
  const skip = async () => {
    const st = await cloud.pull();
    if (st) applyServer(st);
    setOffer(false);
  };

  return (
    <Modal open={offer} onClose={skip} title="Bring your guest progress?">
      <p className="text-muted">We found a house, Study Points and history saved on this device. Would you like to move them into your new account? This can only be done once, and rewards are never duplicated.</p>
      {err && <p className="mt-2 text-sm font-bold text-danger">{err}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={skip} disabled={busy}>
          Start fresh
        </Button>
        <Button onClick={importGuest} disabled={busy}>
          {busy ? 'Moving in…' : 'Bring my progress'}
        </Button>
      </div>
    </Modal>
  );
}
