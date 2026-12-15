/**
 * Live state of one study room.
 *
 * Sources of truth:
 *  - Postgres (via RPCs): room settings, membership, the shared session (start,
 *    pause, end timestamps), seat reservations and verified minutes.
 *  - Realtime presence on the private `room:<id>` channel: who is here right now,
 *    which chair they hold and what they're studying. Presence is only a fast
 *    mirror — seats are always reserved through claim_seat(), and the seat map is
 *    re-read from the database whenever presence changes.
 *  - Realtime broadcast: "something changed, reload" pings (session, members,
 *    room) and reactions. Nothing in a broadcast is trusted beyond that.
 *
 * Reconnecting (network drop, laptop sleep) re-subscribes, re-tracks presence,
 * reloads everything and re-claims the same chair if it is still free; the timer
 * is recomputed from server timestamps, so it is right the moment we're back.
 */
import { usePlus } from '@/stores/plus';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { rooms, type RoomPerson, type RoomSession, type SessionSummaryRow, type StudyRoom } from '@/services/social';
import { livePhase, type PhaseInfo } from '@/features/community/rules';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { useNow } from '@/lib/hooks';
import { isReaction, type ReactionId } from './reactions';
import { isPhrase, SAY_COOLDOWN_MS, SAY_MS, type PhraseId } from './quickchat';
import type { StudyActivity } from './StudyScene';

const HEARTBEAT_MS = 30_000;
export const ACTIVITIES: Array<{ id: StudyActivity; label: string }> = [
  { id: 'write', label: 'Writing notes' },
  { id: 'type', label: 'Typing on a laptop' },
  { id: 'read', label: 'Reading' },
  { id: 'sip', label: 'Sipping tea' },
  { id: 'think', label: 'Thinking it over' },
];
const isActivity = (x: unknown): x is StudyActivity => ACTIVITIES.some((a) => a.id === x);

export interface LivePresence {
  user_id: string;
  seat: number | null;
  activity: StudyActivity;
  entered_at: number;
}

/** Validates a presence payload from another client. */
export function readPresence(key: string, raw: unknown): LivePresence | null {
  const p = raw as Partial<LivePresence> | null;
  if (!p || p.user_id !== key) return null;
  const seat = typeof p.seat === 'number' && Number.isInteger(p.seat) && p.seat >= 0 && p.seat < 24 ? p.seat : null;
  return {
    user_id: key,
    seat,
    activity: isActivity(p.activity) ? p.activity : 'write',
    entered_at: typeof p.entered_at === 'number' && Number.isFinite(p.entered_at) ? p.entered_at : 0,
  };
}

const ACTIVITY_KEY = 'sl-study-activity';

export function useStudyRoom(id: string) {
  const me = useAuth((s) => s.user!.id);
  const ageGroup = useGame((s) => (s.profile.ageGroup === 'adult' ? 'adult' : 'teen'));
  const [room, setRoom] = useState<StudyRoom | null | undefined>(undefined);
  const [session, setSession] = useState<RoomSession | null>(null);
  const [people, setPeople] = useState<RoomPerson[]>([]);
  const [live, setLive] = useState<Record<string, LivePresence>>({});
  const [seatMap, setSeatMap] = useState<Record<string, number>>({});
  const [mySeat, setMySeat] = useState<number | null>(null);
  const [activity, setActivityState] = useState<StudyActivity>(() => {
    const v = localStorage.getItem(ACTIVITY_KEY);
    return isActivity(v) ? v : 'write';
  });
  const [conn, setConn] = useState<'connecting' | 'live' | 'lost'>('connecting');
  const [offset, setOffset] = useState(0);
  const [reactions, setReactions] = useState<Array<{ key: number; from: string; kind: ReactionId }>>([]);
  const [reactionCount, setReactionCount] = useState(0);
  // quick chat: bubbles currently over heads, and the recent log for the chat panel
  const [says, setSays] = useState<Array<{ key: number; from: string; phrase: PhraseId }>>([]);
  const [sayLog, setSayLog] = useState<Array<{ key: number; from: string; phrase: PhraseId; at: number }>>([]);
  const lastSay = useRef(0);
  const [mySeconds, setMySeconds] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ rows: SessionSummaryRow[]; minutes: number; points: number; left?: boolean } | null>(null);
  const [enteredAt] = useState(() => Date.now());
  const chRef = useRef<RealtimeChannel | null>(null);
  const celebrated = useRef<string | null>(null);
  const now = useNow(1000);
  const serverNow = now + offset;

  // clock skew never reads as "finished" (see livePhase)
  const phase: PhaseInfo | null = session ? livePhase(session, serverNow) : null;
  const running = !!phase && phase.phase !== 'done';
  const isHost = !!room && (room.is_public || room.owner === me);
  const canControl = !!room && (isHost || session?.started_by === me);

  /* ───────── loading ───────── */
  const loadSeats = useCallback(async () => {
    try {
      const rows = await rooms.seatMap(id);
      setSeatMap(Object.fromEntries(rows.map((r) => [r.user_id, r.seat])));
    } catch {
      /* keep the last map */
    }
  }, [id]);

  const load = useCallback(async () => {
    try {
      const r = await rooms.get(id);
      setRoom(r.room);
      setSession(r.session);
      if (r.room) {
        setPeople(await rooms.people(id));
        void loadSeats();
      }
    } catch (e) {
      setErr((e as Error).message);
      setRoom((x) => (x === undefined ? null : x));
    }
  }, [id, loadSeats]);

  useEffect(() => {
    void load();
    rooms
      .serverNow()
      .then(setOffset)
      .catch(() => undefined);
  }, [load]);

  /* ───────── presence & broadcast ───────── */
  const presenceRef = useRef<LivePresence>({ user_id: me, seat: null, activity, entered_at: enteredAt });
  presenceRef.current = { user_id: me, seat: mySeat, activity, entered_at: enteredAt };
  const seatsTimer = useRef<number | undefined>(undefined);

  const claim = useCallback(
    async (seat: number | null) => {
      try {
        const s = await rooms.claimSeat(id, seat);
        setMySeat(s);
        setSeatMap((m) => ({ ...Object.fromEntries(Object.entries(m).filter(([k, v]) => k !== me && v !== s)), [me]: s }));
        return s;
      } catch (e) {
        const msg = (e as Error).message;
        setErr(/taken/i.test(msg) ? 'Someone just sat there. Pick another free chair.' : /no free/i.test(msg) ? 'Every chair is taken right now. You can stand by the counter.' : msg);
        void loadSeats();
        return null;
      }
    },
    [id, me, loadSeats],
  );

  useEffect(() => {
    if (!room) return;
    const ch = rooms.channel(room, ageGroup);
    chRef.current = ch;
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState();
      const next: Record<string, LivePresence> = {};
      Object.entries(st).forEach(([k, v]) => {
        const p = readPresence(k, v[v.length - 1]);
        if (p) next[k] = p;
      });
      setLive(next);
      // seats are the database's call: re-read the map shortly after any change
      window.clearTimeout(seatsTimer.current);
      seatsTimer.current = window.setTimeout(() => void loadSeats(), 350);
    })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        if (typeof payload?.from !== 'string' || !isReaction(payload.reaction)) return;
        const r = { key: Date.now() + Math.random(), from: payload.from as string, kind: payload.reaction as ReactionId };
        setReactions((x) => [...x.filter((y) => y.from !== r.from).slice(-10), r]);
        setReactionCount((n) => n + 1);
        window.setTimeout(() => setReactions((x) => x.filter((y) => y.key !== r.key)), 3300);
      })
      .on('broadcast', { event: 'say' }, ({ payload }) => {
        if (typeof payload?.from !== 'string' || !isPhrase(payload.phrase)) return;
        const m = { key: Date.now() + Math.random(), from: payload.from as string, phrase: payload.phrase as PhraseId };
        setSays((x) => [...x.filter((y) => y.from !== m.from).slice(-10), m]);
        setSayLog((x) => [...x.slice(-29), { ...m, at: Date.now() }]);
        window.setTimeout(() => setSays((x) => x.filter((y) => y.key !== m.key)), SAY_MS);
      })
      .on('broadcast', { event: 'session' }, () => void load())
      .on('broadcast', { event: 'members' }, () => void load())
      .on('broadcast', { event: 'room' }, () => void load())
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') {
          setConn('live');
          void (async () => {
            // the same chair as before if it's still mine, otherwise the first free one
            const seat = await claim(presenceRef.current.seat);
            const fallback = seat ?? (await claim(null));
            await ch.track({ ...presenceRef.current, seat: fallback });
            void load();
          })();
        } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') setConn('lost');
      });
    const back = () => {
      setConn('connecting');
      void load();
    };
    window.addEventListener('online', back);
    const offline = () => setConn('lost');
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', back);
      window.removeEventListener('offline', offline);
      window.clearTimeout(seatsTimer.current);
      void ch.untrack();
      void ch.unsubscribe();
      chRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.id, ageGroup]);

  // keep presence in step with my chair and activity
  useEffect(() => {
    if (conn === 'live') void chRef.current?.track(presenceRef.current);
  }, [mySeat, activity, conn]);

  const ping = useCallback((event: 'session' | 'members' | 'room') => void chRef.current?.send({ type: 'broadcast', event, payload: {} }), []);

  /* ───────── verified minutes ───────── */
  const statusRef = useRef<'focusing' | 'break' | 'available'>('available');
  statusRef.current = phase?.phase === 'focus' && !phase.paused ? 'focusing' : phase?.phase === 'break' ? 'break' : 'available';
  const roomId = room?.id;
  useEffect(() => {
    if (!roomId) return;
    let dead = false;
    const beat = () =>
      rooms
        .heartbeat(roomId, statusRef.current)
        .then((r) => !dead && setMySeconds(r.focus_seconds ?? 0))
        .catch(() => undefined);
    void beat();
    const t = window.setInterval(beat, HEARTBEAT_MS);
    const vis = () => document.visibilityState === 'visible' && void beat();
    document.addEventListener('visibilitychange', vis);
    return () => {
      dead = true;
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [roomId, session?.id, session?.paused_at]);

  /* ───────── end of session: claim the verified reward, celebrate together ───────── */
  const phaseName = phase?.phase;
  useEffect(() => {
    if (!session || phaseName !== 'done' || celebrated.current === session.id) return;
    const end = new Date(session.started_at).getTime() + (session.duration_min * 60 + (session.paused_sec ?? 0)) * 1000;
    // only a session that has really finished: its time ran out, or the host ended it
    const endedAt = session.ended_at ? new Date(session.ended_at).getTime() : null;
    if (endedAt === null && serverNow < end) return;
    if (serverNow - (endedAt ?? end) > 10 * 60_000) return; // an old session, not one that just ended
    celebrated.current = session.id;
    void (async () => {
      await rooms.heartbeat(id, 'available').catch(() => undefined);
      const r = await rooms.claim(session.id).catch(() => null);
      const rows = await rooms.summary(session.id).catch(() => [] as SessionSummaryRow[]);
      if (r?.wallet) {
        const g = useGame.getState();
        useGame.setState({ wallet: { ...g.wallet, points: r.wallet.points, studyMin: r.wallet.xp } });
      }
      setSummary({ rows, minutes: r?.minutes ?? 0, points: r?.points ?? 0 });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseName, session?.id, id]);

  /* ───────── actions ───────── */
  const guard = async (f: () => Promise<unknown>) => {
    try {
      setErr(null);
      await f();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const actions = {
    // presence follows automatically once the server has given me the chair
    sit: (seat: number) => void claim(seat),
    setActivity: (a: StudyActivity) => {
      localStorage.setItem(ACTIVITY_KEY, a);
      setActivityState(a);
    },
    react: (kind: ReactionId) => void chRef.current?.send({ type: 'broadcast', event: 'reaction', payload: { from: me, reaction: kind } }),
    /** Send a quick-chat phrase. Returns false while cooling down. */
    say: (phrase: PhraseId) => {
      const now = Date.now();
      if (now - lastSay.current < SAY_COOLDOWN_MS) return false;
      lastSay.current = now;
      void chRef.current?.send({ type: 'broadcast', event: 'say', payload: { from: me, phrase } });
      return true;
    },
    start: (focus: number, brk: number, cycles: number) =>
      guard(async () => {
        setSession(await rooms.startTimer(id, focus, brk, cycles));
        void usePlus.getState().refreshAccess();
        celebrated.current = null;
        setSummary(null);
        ping('session');
      }),
    pause: () => guard(async () => (setSession(await rooms.pause(id)), ping('session'))),
    resume: () => guard(async () => (setSession(await rooms.resume(id)), ping('session'))),
    end: () => guard(async () => (await rooms.endSession(id), ping('session'), void usePlus.getState().refreshAccess(), await load())),
    leave: async () => {
      const r = await rooms.leave(id).catch(() => null);
      ping('members');
      if (r && r.minutes > 0) {
        const rows = session ? await rooms.summary(session.id).catch(() => [] as SessionSummaryRow[]) : [];
        celebrated.current = 'left';
        setSummary({ rows, minutes: r.minutes, points: r.points, left: true });
        return false;
      }
      return true;
    },
    remove: (userId: string) => guard(async () => (await rooms.removeMember(id, userId), ping('members'), await load())),
    reload: load,
    ping,
    dismissSummary: () => setSummary(null),
    clearError: () => setErr(null),
  };

  /* ───────── who is in the room, where ───────── */
  // presence says who's here; the server's people list (age- and block-filtered) says who may be shown
  const allowed = useMemo(() => new Map(people.map((p) => [p.user_id, p])), [people]);
  const missing = Object.keys(live).some((k) => !allowed.has(k));
  useEffect(() => {
    if (missing && room) rooms.people(room.id).then(setPeople).catch(() => undefined);
  }, [missing, room]);

  const present = useMemo(() => {
    const ids = new Set([...Object.keys(live), me]);
    const takenBy = new Map<number, string>();
    // database seats first; a presence seat only fills in when the map hasn't caught up yet
    Object.entries(seatMap).forEach(([u, s]) => ids.has(u) && takenBy.set(s, u));
    const seatOf = (u: string): number | null => {
      if (u === me) return mySeat;
      const db = seatMap[u];
      if (db !== undefined) return db;
      const p = live[u]?.seat;
      return p != null && !takenBy.has(p) ? p : null;
    };
    return [...ids]
      .filter((u) => allowed.has(u) || u === me)
      .map((u) => ({ person: allowed.get(u), live: live[u], seat: seatOf(u), id: u }));
  }, [live, seatMap, mySeat, me, allowed]);

  return {
    me,
    room,
    session,
    people,
    present,
    phase,
    running,
    isHost,
    canControl,
    conn,
    serverNow,
    offset,
    activity,
    mySeat,
    mySeconds,
    reactions,
    reactionCount,
    says,
    sayLog,
    summary,
    err,
    enteredAt,
    actions,
  };
}
