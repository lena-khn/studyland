import { Link } from 'react-router-dom';
import { Companion } from '@/assets/characters';
import { Button } from '@/components/ui';
import { Logo } from '@/components/brand';

function Shell({ title, body, mood, action }: { title: string; body: string; mood: 'sleep' | 'idle' | 'happy'; action?: React.ReactNode }) {
  return (
    <main className="sl-paper grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex max-w-md flex-col items-center gap-4">
        <Logo />
        <svg viewBox="-24 -36 48 40" width={140} height={116} aria-hidden>
          <Companion kind="penguin" mood={mood} />
        </svg>
        <h1 className="text-3xl">{title}</h1>
        <p className="text-muted">{body}</p>
        {action}
      </div>
    </main>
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
