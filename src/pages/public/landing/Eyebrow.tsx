/**
 * Chapter marker: an ink number disc and the chapter's name, the same names
 * the chapter rail uses, so the page reads like a table of contents.
 */
import { CHAPTERS } from './LandingNav';

export function Eyebrow({ n, className }: { n: number; className?: string }) {
  return (
    <p className={`lw-eyebrow ${className ?? ''}`}>
      <span className="lw-eyebrow-n" aria-hidden>
        {String(n).padStart(2, '0')}
      </span>
      <span className="lw-eyebrow-t">
        <span className="sr-only">Chapter {n}: </span>
        {CHAPTERS[n][1]}
      </span>
    </p>
  );
}
