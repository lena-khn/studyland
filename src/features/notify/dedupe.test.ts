import { describe, expect, it } from 'vitest';
import { checkAndMark, createClaimer, createGate, SEEN_KEY, type KV } from './dedupe';
import { MAX_NOTES, pushNote, type Note } from './store';

const mem = (): KV & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

describe('checkAndMark', () => {
  it('lets a key through once, then blocks it until it expires', () => {
    const s = mem();
    expect(checkAndMark(s, 'done:a', 1000, 500)).toBe(true);
    expect(checkAndMark(s, 'done:a', 1200, 500)).toBe(false);
    expect(checkAndMark(s, 'done:a', 1499, 500)).toBe(false);
    expect(checkAndMark(s, 'done:a', 1500, 500)).toBe(true);
  });

  it('keeps keys independent and prunes expired ones', () => {
    const s = mem();
    checkAndMark(s, 'a', 0, 100);
    checkAndMark(s, 'b', 50, 1000);
    checkAndMark(s, 'c', 200, 1000);
    const seen = JSON.parse(s.data[SEEN_KEY]);
    expect(Object.keys(seen).sort()).toEqual(['b', 'c']);
  });

  it('survives garbage in storage', () => {
    const s = mem();
    s.data[SEEN_KEY] = '{not json';
    expect(checkAndMark(s, 'x', 0)).toBe(true);
    expect(checkAndMark(s, 'x', 1)).toBe(false);
  });
});

describe('createClaimer', () => {
  it('two tabs sharing storage: only one wins each key', async () => {
    const shared = mem();
    let t = 0;
    const tabA = createClaimer({ store: () => shared, now: () => t });
    const tabB = createClaimer({ store: () => shared, now: () => t });
    expect(await tabA.claim('done:s1')).toBe(true);
    expect(await tabB.claim('done:s1')).toBe(false);
    expect(await tabB.claim('points:s1')).toBe(true);
    expect(await tabA.claim('points:s1')).toBe(false);
    t += 11 * 60_000;
    expect(await tabB.claim('done:s1')).toBe(true);
  });

  it('serialises concurrent claims through the lock', async () => {
    const shared = mem();
    let chain = Promise.resolve();
    const locks = {
      request: (_n: string, cb: () => unknown) => {
        const run = chain.then(() => cb());
        chain = run.then(() => undefined);
        return run;
      },
    };
    const tabs = Array.from({ length: 5 }, () => createClaimer({ store: () => shared, locks: () => locks, now: () => 0 }));
    const wins = await Promise.all(tabs.map((c) => c.claim('done:race')));
    expect(wins.filter(Boolean)).toHaveLength(1);
  });

  it('the same tab never fires a key twice, even without storage', async () => {
    const c = createClaimer({ store: () => null, now: () => 0 });
    expect(await c.claim('k')).toBe(true);
    expect(await c.claim('k')).toBe(false);
  });

  it('a hidden tab yields to a visible one', async () => {
    const shared = mem();
    const hidden = createClaimer({ store: () => shared, now: () => 0, hidden: () => true, hiddenDelayMs: 20 });
    const visible = createClaimer({ store: () => shared, now: () => 0, hidden: () => false });
    const [h, v] = await Promise.all([hidden.claim('done:x'), visible.claim('done:x')]);
    expect(v).toBe(true);
    expect(h).toBe(false);
  });
});

describe('createGate', () => {
  it('drops firings closer than the gap in the same lane', () => {
    let t = 0;
    const gate = createGate(() => t);
    expect(gate('cue:pause', 350)).toBe(true);
    t = 100;
    expect(gate('cue:pause', 350)).toBe(false);
    expect(gate('cue:resume', 350)).toBe(true);
    t = 400;
    expect(gate('cue:pause', 350)).toBe(true);
  });
});

describe('pushNote', () => {
  const note = (key: string, extra: Partial<Note> = {}): Note => ({ id: key, key, title: key, tone: 'focus', icon: 'play', mood: 'idle', ttl: 1000, at: 0, ...extra });

  it('ignores a key that is already showing', () => {
    const a = pushNote([], note('a'));
    expect(pushNote(a, note('a'))).toBe(a);
  });

  it('replaces a card of the same group in place (pause → resume)', () => {
    let n = pushNote([], note('done:1', { group: 'timer-done' }));
    n = pushNote(n, note('pause:1', { group: 'timer-state' }));
    n = pushNote(n, note('resume:1', { group: 'timer-state' }));
    expect(n.map((x) => x.key)).toEqual(['done:1', 'resume:1']);
  });

  it(`never shows more than ${MAX_NOTES}, dropping the oldest non-sticky`, () => {
    let n: Note[] = [];
    n = pushNote(n, note('invite', { sticky: true }));
    for (const k of ['a', 'b', 'c', 'd']) n = pushNote(n, note(k));
    expect(n).toHaveLength(MAX_NOTES);
    expect(n.map((x) => x.key)).toEqual(['invite', 'c', 'd']);
  });
});
