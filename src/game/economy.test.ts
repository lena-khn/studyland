import { describe, expect, it } from 'vitest';
import { emptyWallet, focusReward, grant, spend } from './economy';
import { isCountedSession } from './economy';
import { ECONOMY, stepFromMinutes, studyProgress, unlockHours } from './config';

const req = (key: string, points = 25, kind: 'focus' | 'task' = 'focus') => ({ key, kind, points, studyMin: 10, label: 't', id: key });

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
    expect(w.studyMin).toBe(200); // study time still counts when points are capped
  });

  it('caps task rewards separately', () => {
    let w = emptyWallet();
    for (let i = 0; i < 30; i++) w = grant(w, req(`task:${i}`, 5, 'task')).wallet;
    expect(w.points).toBe(ECONOMY.dailyCaps.task);
  });

  it('gives a point a minute, never less than before, and nothing extra for marathons', () => {
    expect(focusReward(5).points).toBe(0);
    expect(focusReward(12).points).toBe(12);
    expect(focusReward(15).points).toBe(15);
    expect(focusReward(20).points).toBe(25);
    expect(focusReward(50).points).toBe(50);
    expect(focusReward(25).points).toBe(ECONOMY.focus.fullPoints);
    expect(focusReward(180).points).toBe(ECONOMY.focus.maxPoints);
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

  it('only focus time counts toward unlocks', () => {
    const w = grant(emptyWallet(), req('task:1', 5, 'task')).wallet;
    expect(w.studyMin).toBe(0);
    expect(w.points).toBe(5);
  });

  it('unlock steps follow hours studied, and report the step just reached', () => {
    expect(stepFromMinutes(0)).toBe(1);
    expect(stepFromMinutes(unlockHours(2) * 60)).toBe(2);
    expect(stepFromMinutes(unlockHours(5) * 60 - 1)).toBe(4);
    expect(unlockHours(3)).toBe(5);
    expect(unlockHours(14)).toBe(120);
    expect(studyProgress(90).nextHours).toBe(2);
    const near = { ...emptyWallet(), studyMin: 110 };
    expect(grant(near, { ...req('focus:x'), studyMin: 25 }).unlocked).toBe(2);
    expect(grant(near, { ...req('focus:y'), studyMin: 5 }).unlocked).toBe(null);
  });
});

describe('isCountedSession', () => {
  it('counts focus sessions from the short-reward length up, never breaks', () => {
    const min = 60_000;
    expect(isCountedSession({ kind: 'focus', durationMs: 7_000 })).toBe(false);
    expect(isCountedSession({ kind: 'focus', durationMs: 9.9 * min })).toBe(false);
    expect(isCountedSession({ kind: 'focus', durationMs: 10 * min })).toBe(true);
    expect(isCountedSession({ kind: 'break', durationMs: 30 * min })).toBe(false);
  });
});
