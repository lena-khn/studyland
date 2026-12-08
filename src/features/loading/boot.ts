/**
 * The boot tracker: real loading progress for the first screen.
 *
 * Every piece of work the first page genuinely waits on registers here with a
 * weight: the persisted stores rehydrating from IndexedDB, the two web fonts,
 * the route's code chunk, and whatever that route says it needs before it can
 * look right (`prepare`, e.g. the landing page's sprites). Progress is the
 * weighted share of finished work, so the island's tree only grows when
 * something actually finished. Nothing here waits on a timer except the safety
 * nets that stop a single slow image from trapping someone on the loader.
 */

type Listener = (s: BootState) => void;
export type BootState = { progress: number; status: 'loading' | 'ready' | 'error'; slow: boolean };

/** A route module may export `prepare(track)` to add its own essential assets to the boot. */
export type Prepare = (track: (job: Promise<unknown>) => void) => Promise<unknown> | void;

const listeners = new Set<Listener>();
const state: BootState = { progress: 0, status: 'loading', slow: false };
let weights = 0;
let earned = 0;
let pending = 0;
let sealed = false;

function emit() {
  listeners.forEach((l) => l(state));
}

function recompute() {
  const p = weights ? earned / weights : 0;
  state.progress = Math.max(state.progress, Math.min(1, p));
  if (sealed && pending === 0 && state.status === 'loading') {
    state.progress = 1;
    state.status = 'ready';
  }
  emit();
}

/** Track one job worth `weight`. Rejections fail the boot unless `optional`. */
export function bootTask<T>(job: Promise<T>, weight = 1, optional = false): Promise<T> {
  weights += weight;
  pending++;
  job.then(
    () => {
      earned += weight;
      pending--;
      recompute();
    },
    (err) => {
      pending--;
      if (optional) {
        earned += weight;
        recompute();
      } else fail(err);
    },
  );
  return job;
}

/**
 * A bucket worth `weight` that fills as its sub-jobs finish. Sub-jobs may be
 * added until `close()`; the bucket counts as done once closed and drained.
 */
export function bootGroup(weight: number) {
  let total = 0;
  let done = 0;
  let closed = false;
  let finished = false;
  let credited = 0;
  weights += weight;
  pending++;
  const settle = () => {
    if (finished) return;
    const complete = closed && done === total;
    const want = weight * (complete ? 1 : total ? (done / total) * 0.98 : 0);
    earned += want - credited;
    credited = want;
    if (complete) {
      finished = true;
      pending--;
    }
    recompute();
  };
  return {
    add(job: Promise<unknown>) {
      if (finished) return;
      total++;
      job.catch(() => undefined).then(() => {
        done++;
        settle();
      });
    },
    close() {
      closed = true;
      settle();
    },
  };
}

function fail(err: unknown) {
  if (state.status !== 'loading') return;
  console.error('[boot]', err);
  state.status = 'error';
  emit();
}

/** No more top-level tasks will be registered: the boot is ready once they drain. */
export function sealBoot() {
  sealed = true;
  recompute();
  window.setTimeout(() => {
    if (state.status === 'loading') {
      state.slow = true;
      emit();
    }
  }, 9000);
}

export function onBoot(l: Listener) {
  listeners.add(l);
  l(state);
  return () => void listeners.delete(l);
}

export const bootState = () => state;

/* ── the hand-off: pages that choreograph their own entrance wait for this ── */
let revealed = false;
const revealWaiters = new Set<() => void>();
/** Called by the loader at the moment the page underneath should start its entrance. */
export function markRevealed() {
  if (revealed) return;
  revealed = true;
  revealWaiters.forEach((w) => w());
  revealWaiters.clear();
}
export const isRevealed = () => revealed;
export function onRevealed(fn: () => void) {
  if (revealed) {
    fn();
    return () => undefined;
  }
  revealWaiters.add(fn);
  return () => void revealWaiters.delete(fn);
}

/** Resolve when a persisted zustand store has rehydrated. */
export function hydrated(store: { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } }) {
  return new Promise<void>((done) => {
    if (store.persist.hasHydrated()) return done();
    const off = store.persist.onFinishHydration(() => {
      off();
      done();
    });
  });
}

/** Safety net for optional asset batches: resolve after `ms` even if something hangs. */
export const within = <T,>(job: Promise<T>, ms: number) => Promise.race([job, new Promise<void>((r) => window.setTimeout(r, ms))]);

/* ── the first route has actually painted ── */
let resolveSettled!: () => void;
const settledP = new Promise<void>((r) => (resolveSettled = r));
/** Called (via <BootSettled/>) once the destination page has committed real content. */
export const markSettled = () => resolveSettled();
/** A render error during the boot (e.g. a chunk that failed to download) shows the loader's retry state. */
export const bootFail = (err: unknown) => fail(err);

let begun = false;
/**
 * Register everything the first screen waits on. Idempotent (StrictMode).
 * `prepare` is the destination's optional asset hook (see Prepare).
 */
export function startBoot(opts: {
  stores: Array<Parameters<typeof hydrated>[0]>;
  prepare?: () => Promise<{ prepare?: Prepare }>;
}) {
  if (begun) return;
  begun = true;
  opts.stores.forEach((s) => bootTask(hydrated(s), 0.4));
  if (document.fonts)
    bootTask(
      within(Promise.all([document.fonts.load('700 1em "Bricolage Grotesque Variable"'), document.fonts.load('500 1em "Figtree Variable"')]), 4000),
      1,
      true,
    );
  // the page itself: generous, but never forever (an error boundary or a stuck
  // request should not trap anyone behind the loader)
  bootTask(within(settledP, 20000), 3);
  if (opts.prepare) {
    const group = bootGroup(5);
    bootTask(
      opts.prepare().then(async (m) => {
        try {
          await m.prepare?.((job) => group.add(job));
        } finally {
          group.close();
        }
      }),
      1,
    );
  }
  devHold();
  sealBoot();
}

/**
 * Development only: `?loader=hold` adds six manual steps to the boot so the
 * loading short can be inspected; advance with `__slBoot.next()` in the console,
 * or `__slBoot.fail()` to see the retry state.
 */
export function devHold() {
  if (!import.meta.env.DEV || !new URLSearchParams(location.search).has('loader')) return;
  const group = bootGroup(6);
  const steps = Array.from({ length: 6 }, () => {
    let r!: () => void;
    group.add(new Promise<void>((res) => (r = res)));
    return r;
  });
  group.close();
  let i = 0;
  Object.assign(window, {
    __slBoot: {
      next: () => steps[i++]?.(),
      all: () => steps.forEach((s) => s()),
      fail: () => fail(new Error('dev: simulated failure')),
    },
  });
}
