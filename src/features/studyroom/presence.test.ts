import { describe, expect, it } from 'vitest';
import { readPresence } from './useStudyRoom';
import { seatedPose, type ScenePerson } from './StudyScene';
import { DEFAULT_AVATAR } from '@/assets/characters';

describe('room presence payloads', () => {
  it('accepts a well-formed payload only for its own key', () => {
    expect(readPresence('a', { user_id: 'a', seat: 3, activity: 'type', entered_at: 5 })).toEqual({ user_id: 'a', seat: 3, activity: 'type', entered_at: 5 });
    expect(readPresence('a', { user_id: 'b', seat: 3 })).toBeNull();
    expect(readPresence('a', null)).toBeNull();
  });
  it('drops impossible seats and unknown activities', () => {
    expect(readPresence('a', { user_id: 'a', seat: 99, activity: 'hack' })).toMatchObject({ seat: null, activity: 'write' });
    expect(readPresence('a', { user_id: 'a', seat: 1.5 })).toMatchObject({ seat: null });
    expect(readPresence('a', { user_id: 'a', seat: '2' })).toMatchObject({ seat: null });
  });
});

describe('seated poses', () => {
  const p: ScenePerson = { id: 'x', cfg: DEFAULT_AVATAR, label: 'X', isMe: false, seat: 0, activity: 'type', pet: null };
  it('are the same on every client for the same clock', () => {
    for (let t = 0; t < 200_000; t += 7_000) expect(seatedPose(p, 'focus', t)).toEqual(seatedPose({ ...p }, 'focus', t));
  });
  it('follow the chosen activity during focus and relax during breaks', () => {
    const poses = new Set(Array.from({ length: 60 }, (_, i) => seatedPose(p, 'focus', i * 1000).pose));
    expect(poses.has('type')).toBe(true);
    expect([...poses].every((x) => x === 'type' || x === 'think')).toBe(true);
    const brk = new Set(Array.from({ length: 120 }, (_, i) => seatedPose(p, 'break', i * 1000).pose));
    expect(brk.has('type')).toBe(false);
    expect(brk.has('wake')).toBe(true);
  });
});
