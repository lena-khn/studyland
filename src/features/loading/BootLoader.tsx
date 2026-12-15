/**
 * StudyLand's first-load screen: the panda badge, centred on the cream page,
 * breathing gently while the app boots.
 *
 * index.html paints the identical frame before any JavaScript runs (same
 * markup, same /icon.svg, styles defined there), so the hand-off is invisible.
 * The screen follows the real boot (see ./boot.ts): when everything is ready it
 * fades away; if the connection is slow it says so; if part of the app fails
 * to load it offers a retry.
 */
import { useEffect, useLayoutEffect, useState } from 'react';
import { markRevealed, onBoot } from './boot';
import { useSettings } from '@/stores/settings';
import './loading.css';

const FADE_MS = 350;
const BREATHE_MS = 2400; // keep in sync with .bl-badge in index.html

function reducedNow() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || useSettings.getState().reducedMotion || document.documentElement.classList.contains('reduce-motion');
}

export function BootLoader({ onDone }: { onDone: () => void }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [slow, setSlow] = useState(false);
  // continue the pre-JS frame's breath instead of restarting it
  const [breath] = useState(() => `-${Math.round(performance.now() % BREATHE_MS)}ms`);

  // take over from index.html's first frame (identical pixels)
  useLayoutEffect(() => {
    document.getElementById('boot')?.remove();
  }, []);

  useEffect(() => {
    let timer = 0;
    const off = onBoot((s) => {
      setSlow(s.slow);
      setStatus(s.status);
      if (s.status === 'ready' && !timer) {
        markRevealed();
        timer = window.setTimeout(onDone, reducedNow() ? 0 : FADE_MS);
      }
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, [onDone]);

  return (
    <div className="bl-root" data-leaving={status === 'ready' || undefined} role="status" aria-live="polite">
      <img src="/icon.svg" alt="" className="bl-badge" style={{ animationDelay: breath }} />
      {status === 'error' ? (
        <div className="bl-note bl-error" role="alert">
          <strong>The path got a little muddy</strong>
          <span>Part of StudyLand couldn’t load. Check your connection and try again.</span>
          <button type="button" className="bl-btn" onClick={() => location.reload()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <span className="sr-only">Loading StudyLand</span>
          {slow && <span className="bl-note">Still loading. Your connection seems a little slow.</span>}
        </>
      )}
    </div>
  );
}
