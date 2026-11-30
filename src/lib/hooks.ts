import { useEffect, useState, useSyncExternalStore } from 'react';

/** Re-renders every `ms` milliseconds (null = paused). */
export function useNow(ms: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (ms === null) {
      setNow(Date.now());
      return;
    }
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

export function useOnline() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('online', cb);
      window.addEventListener('offline', cb);
      return () => {
        window.removeEventListener('online', cb);
        window.removeEventListener('offline', cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

export function usePrefersReducedMotion(override?: boolean) {
  const sys = useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia('(prefers-reduced-motion: reduce)');
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  );
  return override || sys;
}

/** Waits for all persisted zustand stores to rehydrate from IndexedDB. */
export function useHydrated(stores: Array<{ persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } }>) {
  const [ok, setOk] = useState(() => stores.every((s) => s.persist.hasHydrated()));
  useEffect(() => {
    if (ok) return;
    const check = () => stores.every((s) => s.persist.hasHydrated()) && setOk(true);
    const unsubs = stores.map((s) => s.persist.onFinishHydration(check));
    check();
    return () => unsubs.forEach((u) => u());
  }, [ok, stores]);
  return ok;
}

export function timeOfDay(d = new Date()): 'day' | 'sunset' | 'night' {
  const h = d.getHours();
  if (h >= 7 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'sunset';
  return 'night';
}
