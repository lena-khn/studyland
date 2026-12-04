import { WorldBackdrop } from '@/world/WorldBackdrop';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CloudOff, MailCheck } from 'lucide-react';
import { supabase, cloudEnabled, SITE_URL } from '@/services/supabase';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { Button, Card, Field, Input, Spinner } from '@/components/ui';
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

  useEffect(() => {
    if (user && (mode === 'login' || mode === 'signup')) nav(onboarded ? '/app' : '/onboarding', { replace: true });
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
          <Link to="/login" className="font-bold text-rose">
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
          <Button type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
          <div className="flex justify-between text-sm font-bold">
            <Link to="/forgot" className="text-rose">
              Forgot password?
            </Link>
            <Link to="/signup" className="text-rose">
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
            <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-1" />
            <span>
              I’m 13 or older and agree to the <Link to="/terms" className="font-bold underline">terms</Link> and <Link to="/privacy" className="font-bold underline">privacy policy</Link>.
            </span>
          </label>
          {err && <p className="text-sm font-bold text-danger" role="alert">{err}</p>}
          <Button type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Create account'}
          </Button>
          <p className="text-center text-sm">
            Already have one?{' '}
            <Link to="/login" className="font-bold text-rose">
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
          <Button type="submit" disabled={busy}>
            Send reset link
          </Button>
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
        <Button type="submit" disabled={busy || !user}>
          Save password
        </Button>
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
      const t = window.setTimeout(() => nav(onboarded ? '/app' : '/onboarding', { replace: true }), 1200);
      return () => window.clearTimeout(t);
    }
  }, [user, onboarded, nav]);
  return (
    <Frame title={user ? 'Email verified!' : 'Verifying…'}>
      <div className="flex justify-center">{user ? <p className="text-muted">Taking you home…</p> : ready ? <p className="text-muted">This link has expired or was already used. <Link to="/login" className="font-bold text-rose">Sign in</Link></p> : <Spinner />}</div>
    </Frame>
  );
}

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <WorldBackdrop>
      <main className="w-full max-w-md">
        <Card className="anim-rise rounded-[var(--sl-r-sheet)] p-7 sm:p-8">
          <Link to="/" className="mb-5 flex justify-center">
            <Logo />
          </Link>
          <h1 className="mb-5 text-center text-2xl">{title}</h1>
          {children}
        </Card>
      </main>
    </WorldBackdrop>
  );
}
