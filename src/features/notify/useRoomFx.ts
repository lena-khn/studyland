/**
 * Study-room moments, driven by the authoritative shared session (the
 * Supabase row, read through useStudyRoom) plus presence for arrivals.
 * Each moment has a key built from server values (session id, paused_at,
 * cycle…), so every tab and every reconnect agrees on what already fired.
 */
import { useEffect, useRef } from 'react';
import type { useStudyRoom } from '@/features/studyroom/useStudyRoom';
import { describeRoom, fire } from './fx';
import { clock, roomTransitions, type RoomSnap } from './transitions';
import { claimTitle } from './useFx';

type Room = ReturnType<typeof useStudyRoom>;

export function roomSnap(r: Room): RoomSnap | null {
  if (!r.room) return null;
  const s = r.session;
  return {
    roomId: r.room.id,
    sessionId: s?.id ?? null,
    startedAt: s ? new Date(s.started_at).getTime() : null,
    startedBy: s?.started_by ?? null,
    phase: r.phase?.phase ?? null,
    paused: !!r.phase?.paused,
    pausedAt: s?.paused_at ?? null,
    pausedSec: s?.paused_sec ?? 0,
    cycle: r.phase?.cycle ?? 0,
    cycles: r.phase?.cycles ?? s?.cycles ?? 1,
    focusMin: s?.focus_min ?? s?.duration_min ?? 0,
    breakMin: s?.break_min ?? 0,
    present: r.present.map((p) => p.id).sort(),
    summaryPoints: r.summary && !r.summary.left ? r.summary.points : null,
    summaryMinutes: r.summary?.minutes ?? 0,
  };
}

export function useRoomFx(r: Room) {
  const prev = useRef<RoomSnap | null>(null);
  const names = useRef(new Map<string, string>());
  names.current = new Map(r.people.map((p) => [p.user_id, p.display_name]));
  const snap = roomSnap(r);
  const sig = snap ? JSON.stringify(snap) : '';

  useEffect(() => {
    if (!snap) return;
    const events = roomTransitions(prev.current, snap, r.me, { now: r.serverNow, enteredAt: r.enteredAt + r.offset });
    prev.current = snap;
    const nameOf = (id: string | null) => (id && names.current.get(id)) || 'A friend';
    for (const e of events) void fire(describeRoom(e, nameOf));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  // the shared countdown in the tab title while a session runs
  const phase = r.phase;
  const titleText = phase && phase.phase !== 'done' ? `${phase.paused ? '❚❚ ' : ''}${clock(phase.phaseLeftMs)} · ${phase.paused ? 'Paused' : phase.phase === 'focus' ? 'Group focus' : 'Group break'} — StudyLand` : null;
  useEffect(() => {
    claimTitle('room', titleText);
  }, [titleText]);
  useEffect(() => () => claimTitle('room', null), []);
}
