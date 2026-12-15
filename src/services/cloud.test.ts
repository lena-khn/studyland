import { describe, expect, it } from 'vitest';
import { inOrder } from './cloud';

describe('balance changes', () => {
  it('run one at a time in the order they happened, even when an earlier one is slow or fails', async () => {
    const log: string[] = [];
    const job = (name: string, ms: number, fail = false) => () =>
      new Promise<string>((ok, no) => {
        log.push(`${name} sent`);
        setTimeout(() => (log.push(`${name} back`), fail ? no(new Error(name)) : ok(name)), ms);
      });
    const all = await Promise.allSettled([inOrder(job('sofa', 30)), inOrder(job('lamp', 1, true)), inOrder(job('save', 1))]);
    expect(log).toEqual(['sofa sent', 'sofa back', 'lamp sent', 'lamp back', 'save sent', 'save back']);
    expect(all.map((r) => r.status)).toEqual(['fulfilled', 'rejected', 'fulfilled']);
  });
});
