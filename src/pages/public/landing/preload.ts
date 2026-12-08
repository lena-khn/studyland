/**
 * Real asset preloading for the landing page (no fake delays).
 *
 * The world is built from the app's pre-rendered sprites plus two web fonts.
 * We fetch them once, report genuine progress to the loader, and resolve
 * `assetsReady` when everything is decoded (or after a safety timeout, so a
 * slow image never traps a visitor behind the loader).
 */
import manifest from '@/assets/sprites/manifest.json';
import { type SpriteName } from '@/assets/sprites';
import { inkUrl } from './art';

type Listener = (p: number) => void;
const listeners = new Set<Listener>();
let progress = 0;
let started = false;
let resolveReady!: () => void;
export const assetsReady = new Promise<void>((r) => (resolveReady = r));

function set(p: number) {
  progress = Math.max(progress, p);
  listeners.forEach((l) => l(progress));
}

export function onProgress(l: Listener) {
  listeners.add(l);
  l(progress);
  return () => void listeners.delete(l);
}

function loadImage(url: string) {
  return new Promise<void>((done) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => (img.decode ? img.decode().catch(() => undefined).then(() => done()) : done());
    img.onerror = () => done();
    img.src = url;
  });
}

/**
 * Start loading (idempotent). Resolves `assetsReady`. `track` hands each job to
 * the app's boot tracker on a first visit, so the loading island grows with it.
 */
export function preloadLanding(track?: (job: Promise<unknown>) => void) {
  if (started) return assetsReady;
  started = true;
  const urls = (Object.keys(manifest) as SpriteName[]).map(inkUrl);
  const jobs: Array<Promise<unknown>> = [
    ...urls.map(loadImage),
    document.fonts ? Promise.all([document.fonts.load('700 1em "Bricolage Grotesque Variable"'), document.fonts.load('600 1em "Figtree Variable"')]).catch(() => undefined) : Promise.resolve(),
  ];
  let done = 0;
  jobs.forEach((j) => j.then(() => set(++done / jobs.length)));
  if (track) jobs.forEach(track);
  const finish = () => {
    set(1);
    resolveReady();
  };
  Promise.all(jobs).then(finish);
  window.setTimeout(finish, 9000);
  return assetsReady;
}
