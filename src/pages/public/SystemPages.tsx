import { Link } from 'react-router-dom';
import { Companion } from '@/assets/characters';
import { Button } from '@/components/ui';
import { Logo } from '@/components/brand';
import { WorldBackdrop } from '@/world/WorldBackdrop';

function Shell({ title, body, mood, action }: { title: string; body: string; mood: 'sleep' | 'idle' | 'happy'; action?: React.ReactNode }) {
  return (
    <WorldBackdrop zone="riverside">
      <main className="sl-surface anim-rise flex w-full max-w-md flex-col items-center gap-3 rounded-[var(--sl-r-sheet)] p-8 text-center">
        <Logo />
        <svg viewBox="-24 -36 48 40" width={128} height={106} aria-hidden>
          <ellipse cx={0} cy={1} rx={14} ry={3} fill="#2f4a3a" opacity={0.12} />
          <g className="anim-breathe">
            <Companion kind="penguin" mood={mood} />
          </g>
        </svg>
        <h1 className="text-balance text-[1.7rem] leading-tight">{title}</h1>
        <p className="text-balance text-muted">{body}</p>
        {action && <div className="mt-2">{action}</div>}
      </main>
    </WorldBackdrop>
  );
}

export function NotFound() {
  return (
    <Shell
      title="This path leads to an empty plot"
      body="We couldn’t find that page (404). Maybe it hasn’t been built yet!"
      mood="idle"
      action={
        <div className="flex gap-2">
          <Link to="/">
            <Button variant="secondary">Home page</Button>
          </Link>
          <Link to="/app">
            <Button>My house</Button>
          </Link>
        </div>
      }
    />
  );
}

export function Maintenance() {
  return <Shell title="We’re tidying up" body="StudyLand is having a little maintenance nap. Your guest data is safe on your device — please check back soon." mood="sleep" action={<Button onClick={() => location.reload()}>Try again</Button>} />;
}
