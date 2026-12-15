import { WorldBackdrop } from '@/world/WorldBackdrop';
import { WorldBody, WorldButton, WorldTitle } from '@/world/WorldUI';
import { PandaArt } from '@/world/mascots';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { peekNext, rememberNext, safeNext, takeNext } from '@/lib/returnTo';
import { CloudOff, MailCheck } from 'lucide-react';
import { supabase, cloudEnabled, SITE_URL } from '@/services/supabase';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { Button, Field, Input, Spinner } from '@/components/ui';
import { Logo } from '@/components/brand';
import { isValidUsername } from '@/lib/sanitize';

type Mode = 'login' | 'signup' | 'forgot' | 'reset' | 'callback';

function friendlyAuthError(m: string) {
  if (/invalid login/i.test(m)) return 'That email and password don’t match. Please try again.';
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first — check your inbox.';
  if (/already registered/i.test(m)) return 'An account with this email already exists. Try signing in.';
  if (/rate limit/i.test(m)) return 'Too many attempts. Please wait a minute and try again.';
  if (/password/i.test(m)) return 'Please choose a stronger password (at least 8 characters).';
  return 'Something went wrong. Please try again.';
}

export default function AuthPages({ mode }: { mode: Mode }) {
  const nav = useNavigate();
  const user = useAuth((s) => s.user);
  const onboarded = useGame((s) => s.profile.onboarded);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // where this visit was headed (e.g. checkout); kept across the email-confirmation round trip
  const next = safeNext((useLocation().state as { next?: string } | null)?.next) ?? peekNext();
  useEffect(() => {
    if (next) rememberNext(next);
  }, [next]);

  useEffect(() => {
    if (user && (mode === 'login' || mode === 'signup')) nav(onboarded ? (takeNext() ?? '/app') : '/onboarding', { replace: true });
  }, [user, mode, nav, onboarded]);

  if (!cloudEnabled || !supabase)
    return (
      <Frame title="Accounts aren’t enabled here">
        <div className="flex flex-col items-center gap-3 text-center">
          <CloudOff size={40} className="text-muted" />
          <p className="text-muted">This StudyLand site runs in local guest mode. Everything is saved on your device — no account needed.</p>
          <Link to={onboarded ? '/app' : '/onboarding'}>
            <Button>Continue as guest</Button>
          </Link>
        </div>
      </Frame>
    );

  const run = async (fn: () => Promise<{ error: { message: string } | null }>, ok?: string) => {
    setBusy(true);
    setErr(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setErr(friendlyAuthError(error.message));
    else if (ok) setDone(ok);
  };

  if (mode === 'callback') return <Callback />;

  if (done)
    return (
      <Frame title="Check your inbox">
        <div className="flex flex-col items-center gap-3 text-center">
          <MailCheck size={40} className="text-leaf" />
          <p className="text-muted">{done}</p>
          <Link to="/login" className="font-bold text-[#2f7d24] underline decoration-2 underline-offset-2">
            Back to sign in
          </Link>
        </div>
      </Frame>
    );

  if (mode === 'login')
    return (
      <Frame title="Welcome back">
        <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), run(() => supabase!.auth.signInWithPassword({ email, password })))}>
          <Field label="Email">{(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />}</Field>
          <Field label="Password">{(id) => <Input id={id} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />}</Field>
          {err && <p className="text-sm font-bold text-danger" role="alert">{err}</p>}
          <WorldButton type="submit" size="md" disabled={busy} className="mt-1 h-12 w-full text-[1.05rem] disabled:opacity-60">
            {busy ? 'Signing in…' : 'Sign in'}
          </WorldButton>
          <div className="flex justify-between text-sm font-bold">
            <Link to="/forgot" className="text-[#2f7d24] underline decoration-2 underline-offset-2">
              Forgot password?
            </Link>
            <Link to="/signup" state={{ next }} className="text-[#2f7d24] underline decoration-2 underline-offset-2">
              Create account
            </Link>
          </div>
          <Link to={onboarded ? '/app' : '/onboarding'} className="text-center text-sm text-muted underline">
            Continue as guest instead
          </Link>
        </form>
      </Frame>
    );

  if (mode === 'signup')
    return (
      <Frame title="Create your StudyLand account">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const u = username.trim().toLowerCase();
            if (!isValidUsername(u)) return setErr('Usernames use 3–20 lowercase letters, numbers or underscores.');
            if (password.length < 8) return setErr('Use at least 8 characters for your password.');
            if (!adult) return setErr('Please confirm you are 13 or older. Younger students can use guest mode.');
            // Email confirmation is off for this project: sign-up returns a session and the
            // effect above takes the new player straight in. The inbox message only shows if a
            // project still requires confirmation (no session comes back).
            void (async () => {
              setBusy(true);
              setErr(null);
              const { data, error } = await supabase!.auth.signUp({
                email,
                password,
                options: { emailRedirectTo: `${SITE_URL}/auth/callback`, data: { username: u, display_name: useGame.getState().profile.displayName || u } },
              });
              setBusy(false);
              if (error) setErr(friendlyAuthError(error.message));
              else if (!data.session) setDone('We sent you a confirmation link. Open it to finish creating your account.');
            })();
          }}
        >
          <Field label="Email" hint="Used only for sign-in and account recovery. Never shown to anyone.">
            {(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />}
          </Field>
          <Field label="Username" hint="Optional for others to find you (off by default). No real names, please.">
            {(id) => <Input id={id} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" maxLength={20} required />}
          </Field>
          <Field label="Password" hint="At least 8 characters.">
            {(id) => <Input id={id} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />}
          </Field>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[#3f9a34]" />
            <span>
              I’m 13 or older and agree to the <Link to="/terms" className="font-bold underline">terms</Link> and <Link to="/privacy" className="font-bold underline">privacy policy</Link>.
            </span>
          </label>
          {err && <p className="text-sm font-bold text-danger" role="alert">{err}</p>}
          <WorldButton type="submit" size="md" disabled={busy} className="mt-1 h-12 w-full text-[1.05rem] disabled:opacity-60">
            {busy ? 'Creating…' : 'Create account'}
          </WorldButton>
          <p className="text-center text-sm">
            Already have one?{' '}
            <Link to="/login" state={{ next }} className="font-bold text-[#2f7d24] underline decoration-2 underline-offset-2">
              Sign in
            </Link>
          </p>
        </form>
      </Frame>
    );

  if (mode === 'forgot')
    return (
      <Frame title="Reset your password">
        <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), run(() => supabase!.auth.resetPasswordForEmail(email, { redirectTo: `${SITE_URL}/reset` }), 'If an account exists for that email, a reset link is on its way.'))}>
          <Field label="Email">{(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />}</Field>
          {err && <p className="text-sm font-bold text-danger" role="alert">{err}</p>}
          <WorldButton type="submit" size="md" disabled={busy} className="mt-1 h-12 w-full text-[1.05rem] disabled:opacity-60">
            Send reset link
          </WorldButton>
        </form>
      </Frame>
    );

  // reset
  return (
    <Frame title="Choose a new password">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (password.length < 8) return setErr('Use at least 8 characters.');
          run(async () => {
            const r = await supabase!.auth.updateUser({ password });
            if (!r.error) nav('/app');
            return r;
          });
        }}
      >
        {!user && <p className="text-sm text-muted">Open this page from the link in your reset email.</p>}
        <Field label="New password">{(id) => <Input id={id} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />}</Field>
        {err && <p className="text-sm font-bold text-danger" role="alert">{err}</p>}
        <WorldButton type="submit" size="md" disabled={busy || !user} className="mt-1 h-12 w-full text-[1.05rem] disabled:opacity-60">
          Save password
        </WorldButton>
      </form>
    </Frame>
  );
}

function Callback() {
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const onboarded = useGame((s) => s.profile.onboarded);
  const nav = useNavigate();
  useEffect(() => {
    if (user) {
      const t = window.setTimeout(() => nav(onboarded ? (takeNext() ?? '/app') : '/onboarding', { replace: true }), 1200);
      return () => window.clearTimeout(t);
    }
  }, [user, onboarded, nav]);
  return (
    <Frame title={user ? 'Email verified!' : 'Verifying…'}>
      <div className="flex justify-center">{user ? <p className="text-muted">Taking you home…</p> : ready ? <p className="text-muted">This link has expired or was already used. <Link to="/login" className="font-bold text-[#2f7d24] underline decoration-2 underline-offset-2">Sign in</Link></p> : <Spinner />}</div>
    </Frame>
  );
}

const SUBTITLE: Record<string, string> = {
  'Welcome back': 'Your little world missed you.',
  'Create your StudyLand account': 'Save your world and study with friends.',
};

/** The auth screens wear onboarding's clothes: a world title, an inked paper card, a peeking panda. */
function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <WorldBackdrop>
      <main className="flex w-full max-w-md flex-col items-center gap-3 py-2">
        <Link to="/" className="sl-light rounded-full border-[2.5px] border-[#1d2a24] bg-[#fff8ec] px-4 py-1.5 shadow-[3px_4px_0_#1d2a24]">
          <Logo />
        </Link>
        <div className="text-center">
          <WorldTitle className="!text-[2rem] sm:!text-[2.4rem]">{title}</WorldTitle>
          {SUBTITLE[title] && <WorldBody className="mt-2">{SUBTITLE[title]}</WorldBody>}
        </div>
        <div className="relative mt-10 w-full">
          {/* the panda peeks over the card's top edge (its paws rest on the rim) */}
          <div aria-hidden className="pointer-events-none absolute -top-[4.6rem] right-5 h-[5rem] w-[7rem] overflow-hidden">
            <PandaArt mood="wave" bush={false} className="sl-inked h-[8.2rem] w-[7rem]" />
          </div>
          <div className="sl-authcard anim-rise relative w-full rounded-[2rem] border-[3px] border-[#1d2a24] bg-[#fff8ec] p-6 shadow-[5px_7px_0_#1d2a24] sm:px-7 sm:py-6">{children}</div>
        </div>
      </main>
    </WorldBackdrop>
  );
}
