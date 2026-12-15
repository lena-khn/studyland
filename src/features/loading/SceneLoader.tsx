/**
 * StudyLand's one loading look, used everywhere after the first load: the
 * panda badge, centred and breathing gently (the same badge as BootLoader and
 * index.html's first frame).
 *
 *   default  → fills the content area while an in-app page downloads
 *   overlay  → covers the whole page (public pages, the landing's wait)
 *   compact  → no minimum height, for a loader inside a card or panel
 *
 * It appears only after a short delay, so cached pages never flash it.
 * `label` is announced to screen readers; nothing is written on screen.
 */
import { PandaBadge } from './PandaBadge';
import './loading.css';

export function SceneLoader({ label = 'Loading', overlay, compact, delay = 0.18 }: { label?: string; overlay?: boolean; compact?: boolean; delay?: number }) {
  return (
    <div className={`sc-wrap ${overlay ? 'is-overlay' : ''} ${compact ? 'is-compact' : ''}`} role="status" aria-live="polite" style={{ ['--sc-delay' as string]: `${delay}s` }}>
      <div className="sc-in">
        <PandaBadge />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
