/**
 * Is the sandbox ready to test? Reads .env.sandbox and checks it from the outside. Read-only: it never
 * creates a checkout, and it refuses to run against the production project or a live Paddle token.
 *
 *   node tools/paddle-sandbox/check.mjs
 */
import { readFileSync } from 'node:fs';

const PRODUCTION_REF = 'fqvunsbuoxookthifnqp';
let env;
try {
  env = Object.fromEntries(readFileSync('.env.sandbox', 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
} catch {
  console.error('No .env.sandbox yet. See tools/paddle-sandbox/README.md, step 5.');
  process.exit(1);
}
const { VITE_SUPABASE_URL: url = '', VITE_SUPABASE_ANON_KEY: key = '', VITE_PADDLE_CLIENT_TOKEN: token = '', VITE_PADDLE_ENV: mode = '' } = env;

let bad = 0;
const say = (ok, what, fix = '') => {
  if (!ok) bad += 1;
  console.log(`${ok ? 'ok  ' : 'FIX '} ${what}${ok || !fix ? '' : `\n       → ${fix}`}`);
};

if (url.includes(PRODUCTION_REF) || token.startsWith('live_') || mode === 'production') {
  console.error('STOP: .env.sandbox points at production (project, token or VITE_PADDLE_ENV). Nothing was checked.');
  process.exit(1);
}
say(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url), 'test project URL', 'VITE_SUPABASE_URL should look like https://abcdefgh.supabase.co');
say(token.startsWith('test_'), 'Paddle sandbox client token', 'VITE_PADDLE_CLIENT_TOKEN should start with test_');
say(mode === 'sandbox', 'VITE_PADDLE_ENV=sandbox');

const get = async (path) => {
  const r = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key } });
  return r.ok ? r.json() : [];
};
try {
  const plans = (await get('billing_plans?select=id,provider_price_id')).filter((p) => p.id !== 'free');
  say(plans.length === 2 && plans.every((p) => /^pri_[a-z0-9]{20,}$/.test(p.provider_price_id ?? '')), 'both plans have a sandbox price', 'run tools/paddle-sandbox/setup.sql with your pri_… ids');
  say((await get('feature_limits?select=feature_id')).length >= 16, 'limits and free tries (migration 0026)', 'supabase db push');
  for (const f of ['billing-checkout', 'billing-manage']) {
    const r = await fetch(`${url}/functions/v1/${f}`, { method: 'OPTIONS' });
    say(r.status === 200, `${f} deployed`, `supabase functions deploy ${f}`);
  }
  // an unsigned message must be refused: 400 from our code, not 401 (JWT check left on) or 404
  const hook = await fetch(`${url}/functions/v1/billing-webhook`, { method: 'POST', body: '{}' });
  say(hook.status === 400, 'webhook deployed and refuses unsigned messages', 'supabase functions deploy billing-webhook --no-verify-jwt');
} catch (e) {
  say(false, `could not reach ${url}`, e.message);
}
console.log(bad ? `\n${bad} thing${bad === 1 ? '' : 's'} to fix.` : '\nReady. Start the "studyland-sandbox" server and follow the test table in README.md.');
process.exit(bad ? 1 : 0);
