/**
 * Shared study environments: illustrated miniature rooms where members sit
 * together (focus page, study rooms, landing preview).
 *
 * Public API (unchanged): STUDY_ENVIRONMENTS, Seated, EnvironmentScene.
 * Saved rooms reference these ids, so ids are never renamed or removed —
 * 'space' is shown as the Starlight observatory.
 */
import { useMemo } from 'react';
import type { AvatarConfig, CompanionKind, Mood, Pose } from '@/assets/characters';
import { RoomScene } from '@/features/rooms/RoomScene';
import { ROOM_BUILDERS } from '@/features/rooms/scenes';
import type { RoomSpec } from '@/features/rooms/kit';

export const STUDY_ENVIRONMENTS = [
  { id: 'home', name: 'My house', blurb: 'Study at your own desk' },
  { id: 'library', name: 'Cozy library', blurb: 'Quiet shelves, golden lamps' },
  { id: 'cafe', name: 'Garden café', blurb: 'Warm drinks and soft chatter' },
  { id: 'rainy-cafe', name: 'Rainy window café', blurb: 'Rain on the glass, warm lamps inside' },
  { id: 'classroom', name: 'Classroom', blurb: 'Neat desks and a ticking clock' },
  { id: 'campus', name: 'University campus', blurb: 'Old bricks and a sunny lawn' },
  { id: 'rooftop', name: 'Rooftop garden', blurb: 'Fairy lights above the town' },
  { id: 'forest', name: 'Forest cabin', blurb: 'A crackling fire among the pines' },
  { id: 'train', name: 'Train carriage', blurb: 'Rolling past the countryside' },
  { id: 'beach', name: 'Beach café', blurb: 'Waves and sea breeze' },
  { id: 'park', name: 'Park', blurb: 'Benches, ducklings and dappled shade' },
  { id: 'greenhouse', name: 'Greenhouse', blurb: 'Leafy, warm and quietly green' },
  { id: 'space', name: 'Starlight observatory', blurb: 'Telescopes and twinkling stars' },
];

export interface Seated {
  cfg: AvatarConfig;
  pose: Pose;
  label: string;
  status?: string;
  pet?: { kind: CompanionKind; accessory?: string; coat?: string } | null;
}

const cache = new Map<string, RoomSpec>();
/** Room description for an environment id (unknown ids — and 'home' — fall back to the café). */
export function environmentSpec(id: string): RoomSpec {
  const key = ROOM_BUILDERS[id] ? id : 'cafe';
  let spec = cache.get(key);
  if (!spec) {
    spec = ROOM_BUILDERS[key]();
    cache.set(key, spec);
  }
  return spec;
}

/** How many members can be seated in an environment. */
export const seatCount = (id: string) => environmentSpec(id).seats.length;

/**
 * Draws an environment with `avatars` seated in order: avatars[0] takes the
 * first seat, avatars[1] the second… Pass members in a stable order (e.g. room
 * membership order) so everyone sees the same seating.
 */
export function EnvironmentScene({ id, avatars, companion }: { id: string; avatars: Seated[]; companion?: { kind: CompanionKind; mood: Mood; accessory?: string; coat?: string } }) {
  const spec = useMemo(() => environmentSpec(id), [id]);
  const name = STUDY_ENVIRONMENTS.find((e) => e.id === id)?.name ?? 'Study';
  return <RoomScene spec={spec} members={avatars} companion={companion} className="h-full w-full" ariaLabel={`${name} study environment with ${Math.min(avatars.length, spec.seats.length)} studying`} />;
}
