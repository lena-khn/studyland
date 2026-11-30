import { describe, expect, it } from 'vitest';
import { emptyWallet, focusReward, grant, spend } from './economy';
import { ECONOMY, levelFromXp, xpForLevel } from './config';

const req = (key: string, points = 25, kind: 'focus' | 'task' = 'focus') => ({ key, kind, points, xp: 10, label: 't', id: key });

describe('economy', () => {
  it('grants a reward only once per idempotency key', () => {
    const a = grant(emptyWallet(), req('focus:1'));
    expect(a.granted).toBe(true);
    expect(a.wallet.points).toBe(25);
    const b = grant(a.wallet, req('focus:1'));
    expect(b.duplicate).toBe(true);
    expect(b.wallet.points).toBe(25);
  });

  it('applies the daily cap for focus rewards', () => {
    let w = emptyWallet();
    for (let i = 0; i < 20; i++) w = grant(w, req(`focus:${i}`)).wallet;
    expect(w.points).toBe(ECONOMY.dailyCaps.focus);
    expect(w.xp).toBe(200); // XP still accrues when points are capped
  });

  it('caps task rewards separately', () => {
    let w = emptyWallet();
    for (let i = 0; i < 30; i++) w = grant(w, req(`task:${i}`, 5, 'task')).wallet;
    expect(w.points).toBe(ECONOMY.dailyCaps.task);
  });

  it('does not reward longer sessions more than healthy ones', () => {
    expect(focusReward(5).points).toBe(0);
    expect(focusReward(12).points).toBe(ECONOMY.focus.shortPoints);
    expect(focusReward(25).points).toBe(ECONOMY.focus.fullPoints);
    expect(focusReward(180).points).toBe(ECONOMY.focus.fullPoints);
    expect(focusReward(180).xp).toBe(focusReward(60).xp);
  });

  it('rejects purchases without enough points and never goes negative', () => {
    const w = grant(emptyWallet(), req('starter', 30)).wallet;
    expect(spend(w, 50, 'sofa', 'x', 'buy:1').ok).toBe(false);
    const ok = spend(w, 30, 'chair', 'y', 'buy:2');
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.wallet.points).toBe(0);
      expect(spend(ok.wallet, 0, 'again', 'z', 'buy:2').ok).toBe(false); // duplicate request key
    }
  });

  it('levels follow the XP curve', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(xpForLevel(2))).toBe(2);
    expect(levelFromXp(xpForLevel(5) - 1)).toBe(4);
  });
});
