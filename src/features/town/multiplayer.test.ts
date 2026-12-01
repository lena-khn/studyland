import { describe, expect, it } from 'vitest';
import { cleanAvatar, cleanPath, cleanPet, cleanSnapshot } from './multiplayer';
import { DEFAULT_AVATAR } from '@/assets/characters';
import { TOWN_D, TOWN_W } from '@/game/town';

const ID = '7a1d3c3e-2b7f-4b47-9a58-3f2c1f6f9a10';

describe('multiplayer payload validation', () => {
  it('accepts a well-formed snapshot and clamps positions into the town', () => {
    const s = cleanSnapshot({ id: ID, name: 'Mina', username: 'mina_r', avatar: { hair: 'buns' }, pet: { kind: 'fox', accessory: 'bow', name: 'Rusty' }, status: 'focusing', x: 999, y: -5, action: 'sit', slot: 4 })!;
    expect(s).toMatchObject({ id: ID, name: 'Mina', username: 'mina_r', status: 'focusing', action: 'sit', slot: 4, x: TOWN_W, y: 0 });
    expect(s.avatar.hair).toBe('buns');
    expect(s.pet?.kind).toBe('fox');
  });

  it('rejects snapshots without a real user id', () => {
    expect(cleanSnapshot({ id: 'admin', name: 'x' })).toBeNull();
    expect(cleanSnapshot(null)).toBeNull();
    expect(cleanSnapshot('hello')).toBeNull();
  });

  it('never passes arbitrary values through to the SVG', () => {
    const a = cleanAvatar({ skin: 'url(javascript:alert(1))', hair: '<script>', hairColor: 123, outfit: 'dress' });
    expect(a.skin).toBe(DEFAULT_AVATAR.skin);
    expect(a.hair).toBe(DEFAULT_AVATAR.hair);
    expect(a.hairColor).toBe(DEFAULT_AVATAR.hairColor);
    expect(a.outfit).toBe('dress');
    expect(cleanPet({ kind: 'dragon' })).toBeNull();
    const s = cleanSnapshot({ id: ID, name: 'x'.repeat(500), status: 'admin', action: 'fly', slot: 99 })!;
    expect(s.name.length).toBe(30);
    expect(s.status).toBe('exploring');
    expect(s.action).toBe('stand');
    expect(s.slot).toBeNull();
  });

  it('validates walk paths', () => {
    expect(cleanPath([[1, 2], [3, 4]])).toEqual([[1, 2], [3, 4]]);
    expect(cleanPath([[1, 2]])).toBeNull();
    expect(cleanPath([[1, 'a'], [3, 4]])).toBeNull();
    expect(cleanPath([[NaN, 1], [3, 4]])).toBeNull();
    expect(cleanPath(Array.from({ length: 65 }, () => [1, 1]))).toBeNull();
    expect(cleanPath([[-10, 1e9], [3, 4]])).toEqual([[0, TOWN_D], [3, 4]]);
  });
});
