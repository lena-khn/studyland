/**
 * Town & study-room villagers: illustrated human neighbours and animal
 * villagers built on the shared Avatar / Companion art. Poses are mapped onto
 * whatever the character assets support, so new poses upgrade these for free.
 */
import { memo } from 'react';
import { ACCESSORIES, Avatar, Companion, DEFAULT_AVATAR, HAIR_COLORS, HAIR_STYLES, OUTFITS, OUTFIT_COLORS, SKIN_TONES, type AvatarConfig, type Mood, type Pose } from '@/assets/characters';
import type { VillagerLook } from './layout';

export type VillagerPose = 'stand' | 'walk' | 'sit' | 'study' | 'wave' | 'read' | 'sip' | 'nap' | 'happy' | 'cheer';

const pick = <T,>(list: readonly T[], i: number) => list[((i % list.length) + list.length) % list.length];

export function lookToAvatar(l: Extract<VillagerLook, { type: 'avatar' }>): AvatarConfig {
  return {
    ...DEFAULT_AVATAR,
    skin: pick(SKIN_TONES, l.skin),
    hair: pick(HAIR_STYLES, l.hair),
    hairColor: pick(HAIR_COLORS, l.hairColor),
    outfit: pick(OUTFITS, l.outfit),
    outfitColor: pick(OUTFIT_COLORS, l.outfitColor),
    accessory: pick(ACCESSORIES, l.accessory),
  };
}

const AVATAR_POSE: Record<VillagerPose, Pose> = { stand: 'stand', walk: 'walk', sit: 'sit', study: 'study', wave: 'wave', read: 'read', sip: 'eat', nap: 'sleep', happy: 'stand', cheer: 'cheer' };
const ANIMAL_MOOD: Record<VillagerPose, Mood> = { stand: 'idle', walk: 'walk', sit: 'idle', study: 'focus', wave: 'happy', read: 'focus', sip: 'idle', nap: 'sleep', happy: 'happy', cheer: 'cheer' };

/** A villager with feet at (0,0). */
export const Villager = memo(function Villager({ look, pose = 'stand', scale = 1 }: { look: VillagerLook; pose?: VillagerPose; scale?: number }) {
  if (look.type === 'avatar') return <Avatar cfg={lookToAvatar(look)} pose={AVATAR_POSE[pose]} scale={scale} snack={pose === 'sip' ? 'mug' : 'cookie'} />;
  return (
    <g transform={`scale(${scale})`}>
      <Companion kind={look.kind} mood={ANIMAL_MOOD[pose]} color={look.color} />
    </g>
  );
});
