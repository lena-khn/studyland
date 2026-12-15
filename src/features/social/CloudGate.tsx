import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { rememberNext } from '@/lib/returnTo';
import { cloudEnabled } from '@/services/supabase';
import { useAuth } from '@/stores/auth';
import { useOnline } from '@/lib/hooks';
import { Button, EmptyState } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';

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

/** A little wooden signpost with a "back soon" board and flowers — the town square isn't open here yet. */
function SignpostArt({ size = 132 }: { size?: number }) {
  return (
    <svg viewBox="0 0 132 104" width={size} height={(size * 104) / 132} aria-hidden>
      <ellipse cx={66} cy={96} rx={46} ry={5} fill="#2f4a3a" opacity={0.12} />
      <path d="M24 96 q4 -10 10 -2 M30 96 q2 -12 8 -4 M96 96 q3 -10 9 -3 M104 96 q2 -9 7 -2" stroke="#57ad82" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <rect x={61} y={30} width={10} height={66} rx={3} fill="#b98458" {...o} />
      <g className="anim-sway" style={{ animationDuration: '5s' }}>
        <path d="M66 26 L44 42 M66 26 L88 42" stroke="#8a6b4a" strokeWidth={1.6} strokeOpacity={0.7} />
        <rect x={30} y={40} width={72} height={34} rx={9} fill="#f1d6b0" {...o} />
        <path d="M36 50 h60 M36 64 h60" stroke="#c08955" strokeOpacity={0.25} strokeWidth={1.2} />
        <text x={66} y={62} textAnchor="middle" fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" fontWeight={700} fontSize={14} fill="#6b5246">
          Back soon
        </text>
      </g>
      <circle cx={66} cy={26} r={5} fill="#f6806a" {...o} strokeWidth={1.2} />
      <g transform="translate(22 90)">
        <circle r={4.5} fill="#f7a7bf" {...o} strokeWidth={1.1} />
        <circle r={1.6} fill="#ffd86b" />
      </g>
      <g transform="translate(108 88)">
        <circle r={4} fill="#c6b3f2" {...o} strokeWidth={1.1} />
        <circle r={1.4} fill="#ffd86b" />
      </g>
      <g transform="translate(98 26)" className="anim-bob">
        <path d="M0 0 c-6 -8 -12 -4 -9 1 c-4 4 0 8 6 4z M0 0 c6 -8 12 -4 9 1 c4 4 0 8 -6 4z" fill="#ffd76a" {...o} strokeWidth={1} />
      </g>
    </svg>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return <span className="grid h-24 w-24 place-items-center rounded-sheet bg-white shadow-soft">{children}</span>;
}

/** Renders children only when the cloud backend, a session and a connection are available. */
export function CloudGate({ children, feature, compact }: { children: ReactNode; feature: string; compact?: boolean }) {
  const user = useAuth((s) => s.user);
  const online = useOnline();
  const loc = useLocation();
  // come back here after signing in (an invite link would otherwise be lost)
  const next = loc.pathname + loc.search;
  const keep = { state: { next }, onClick: () => rememberNext(next) };
  if (!cloudEnabled)
    return compact ? (
      <p className="text-sm text-muted">{feature} needs StudyLand Cloud, which isn’t set up on this site yet.</p>
    ) : (
      <EmptyState
        art={<SignpostArt />}
        title={`${feature} isn’t open here yet`}
        body={
          <>
            You’re exploring StudyLand as a guest, so shared spaces are resting for now. Your land, focus timer, planner and shop all work offline.
            {import.meta.env.DEV && <span className="mt-2 block text-xs opacity-80">Developer note: connect a Supabase project (see README) to enable accounts and social features.</span>}
          </>
        }
        action={
          <Link to="/app">
            <Button variant="secondary">Back to my land</Button>
          </Link>
        }
      />
    );
  if (!online)
    return compact ? (
      <p className="text-sm text-muted">You’re offline — {feature.toLowerCase()} will return when you reconnect.</p>
    ) : (
      <EmptyState art={<SleepyCloud />} title="You’re offline. Your progress is saved on this device." body={`${feature} needs an internet connection. Your house, timer and tasks still work.`} />
    );
  if (!user)
    return compact ? (
      <p className="text-sm text-muted">
        <Link to="/login" {...keep} className="font-bold text-leaf underline">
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
        body="Create a free account to study with friends in shared rooms. Your guest progress can come with you."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/signup" {...keep}>
              <Button>Create account</Button>
            </Link>
            <Link to="/login" {...keep}>
              <Button variant="secondary">Sign in</Button>
            </Link>
          </div>
        }
      />
    );
  return <>{children}</>;
}
