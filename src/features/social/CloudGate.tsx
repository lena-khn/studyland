import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cloudEnabled } from '@/services/supabase';
import { useAuth } from '@/stores/auth';
import { useOnline } from '@/lib/hooks';
import { Button, EmptyState } from '@/components/ui';
import { NavIcon, SproutPot } from '@/components/illustrations';

const o = { stroke: '#39473e', strokeOpacity: 0.85, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** A sleepy little cloud — shown while offline. Original art, style-guide UI rules. */
function SleepyCloud({ size = 96 }: { size?: number }) {
  return (
    <svg viewBox="0 0 96 72" width={size} height={(size * 72) / 96} aria-hidden>
      <ellipse cx={48} cy={64} rx={28} ry={4} fill="#2f4a3a" opacity={0.12} />
      <path d="M22 54 a14 14 0 0 1 2 -27.5 a18 18 0 0 1 33 -8 a15 15 0 0 1 23 13 a12 12 0 0 1 -3 22.5 z" fill="#e7f5fb" {...o} />
      <path d="M30 26 a13 13 0 0 1 10 -7" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.9} />
      <path d="M37 40 q3 3 6 0 M53 40 q3 3 6 0" fill="none" {...o} />
      <circle cx={34} cy={46} r={3} fill="#f9bdd1" opacity={0.7} />
      <circle cx={62} cy={46} r={3} fill="#f9bdd1" opacity={0.7} />
      <path d="M46 47 q2 1.5 4 0" fill="none" {...o} strokeWidth={1.3} />
      <g className="anim-zzz">
        <path d="M74 8 h7 l-7 7 h7" fill="none" stroke="#6cb9d8" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return <span className="grid h-24 w-24 place-items-center rounded-[1.75rem] bg-white shadow-soft">{children}</span>;
}

/** Renders children only when the cloud backend, a session and a connection are available. */
export function CloudGate({ children, feature, compact }: { children: ReactNode; feature: string; compact?: boolean }) {
  const user = useAuth((s) => s.user);
  const online = useOnline();
  if (!cloudEnabled)
    return compact ? (
      <p className="text-sm text-muted">{feature} needs StudyLand Cloud, which isn’t set up on this site yet.</p>
    ) : (
      <EmptyState
        art={<SproutPot size={96} />}
        title={`${feature} needs StudyLand Cloud`}
        body="This copy of StudyLand is running fully offline (guest mode). The site owner can connect a free Supabase project to enable accounts, friends, study rooms and the community — see the README."
      />
    );
  if (!online)
    return compact ? (
      <p className="text-sm text-muted">You’re offline — {feature.toLowerCase()} will return when you reconnect.</p>
    ) : (
      <EmptyState art={<SleepyCloud />} title="You’re offline — time for a cozy little break" body={`${feature} needs an internet connection. Your house, timer and tasks still work.`} />
    );
  if (!user)
    return compact ? (
      <p className="text-sm text-muted">
        <Link to="/login" className="font-bold text-leaf underline">
          Sign in
        </Link>{' '}
        to see {feature.toLowerCase()}.
      </p>
    ) : (
      <EmptyState
        art={
          <Badge>
            <NavIcon name="friends" size={64} />
          </Badge>
        }
        title={`Sign in for ${feature.toLowerCase()}`}
        body="Create a free account to study with friends and join the town. Your guest progress can come with you."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/signup">
              <Button>Create account</Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary">Sign in</Button>
            </Link>
          </div>
        }
      />
    );
  return <>{children}</>;
}
