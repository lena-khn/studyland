import { useMemo } from 'react';
import { useGame } from '@/stores/game';
import { useTimer } from '@/stores/timer';
import { isBreak } from '@/game/timer';
import type { Mood, Pose } from '@/assets/characters';
import { useNow } from '@/lib/hooks';
import { useDayPhase, useIdle } from '@/world/daynight';

/** Derives avatar pose and companion mood from what the user is doing. Never sad. */
/** `clock`: 'town' on My Land (the world's hour), 'local' in the Focus room. */
export function useCharacters(clock: 'town' | 'local' = 'town') {
  const avatar = useGame((s) => s.avatar);
  const companion = useGame((s) => s.companion);
  const active = useTimer((s) => s.active);
  const summary = useTimer((s) => s.summary);
  const now = useNow(30_000);
  const phase = useDayPhase(clock);
  const idle = useIdle(3 * 60_000);
  // Night + nobody around for a few minutes → avatar and pet doze off (awake again on any touch).
  const night = phase === 'night' && idle;
  const celebrating = !!summary && now - summary.endedAt < 60_000;

  let pose: Pose = 'stand';
  let mood: Mood = 'idle';
  if (active?.running && !isBreak(active.mode)) {
    pose = 'study';
    mood = 'focus';
  } else if (active && isBreak(active.mode)) {
    pose = 'sit';
    mood = 'break';
  } else if (celebrating) {
    pose = 'wave';
    mood = 'happy';
  } else if (night) {
    pose = 'sleep';
    mood = 'sleep';
  }
  // stable between renders, so the scene only re-places a companion when something really changed
  return useMemo(
    () => ({
      avatar: { cfg: avatar, pose },
      companion: { kind: companion.kind, mood, accessory: companion.accessory, coat: companion.coat },
      pals: (companion.pals ?? []).map((p) => ({ kind: p.kind, mood, accessory: p.accessory, coat: p.coat })),
    }),
    [avatar, pose, companion, mood],
  );
}
