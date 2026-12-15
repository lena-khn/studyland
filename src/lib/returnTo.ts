/**
 * Where to go after sign-in, sign-up, email confirmation and onboarding.
 *
 * The buy path is: pick a plan → (create an account → onboard) → checkout opens by itself.
 * The destination rides along in router state and is also kept in localStorage, because the
 * confirmation email usually opens in a new tab. It is forgotten after two hours, so an old
 * plan choice never reopens a checkout later. Only same-site paths are accepted, so a crafted
 * link can never send someone to another site.
 */
const KEY = 'sl-return-to';
const TTL_MS = 2 * 3600_000;

function read(): string | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  const v = JSON.parse(raw) as { to?: unknown; at?: number };
  const age = Date.now() - (v.at ?? 0);
  return age >= 0 && age < TTL_MS ? safeNext(v.to) : null;
}

export function safeNext(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  if (!v.startsWith('/') || v.startsWith('//') || v.includes('\\') || v.length > 200) return null;
  if (/^\/(login|signup|forgot|reset|auth\/)/.test(v)) return null;
  return v;
}

export function rememberNext(v: string | null | undefined) {
  const s = safeNext(v);
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify({ to: s, at: Date.now() }));
  } catch {
    /* private mode: router state still carries it */
  }
}

/** Read the remembered destination (and forget it). */
export function takeNext(): string | null {
  try {
    const v = read();
    localStorage.removeItem(KEY);
    return v;
  } catch {
    return null;
  }
}

export function peekNext(): string | null {
  try {
    return read();
  } catch {
    return null;
  }
}

/** The pricing page path that opens checkout for a plan as soon as the buyer is signed in. */
export const checkoutPath = (plan: 'plus-monthly' | 'plus-yearly') => `/app/plus?checkout=${plan}`;
