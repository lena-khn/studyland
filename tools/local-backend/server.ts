/** Local stand-in for Supabase: the real migrations in PGlite behind the HTTP routes the app uses. Dev only: no real accounts, no payments, nothing leaves this computer. See README.md. */
import http from 'node:http';

import { startPaddle } from './paddle';

const PORT = Number(process.env.PORT ?? 54400);
import { createDb } from '../../supabase/tests/harness';

async function main() {
  const db = await createDb();
  await db.admin(`update public.billing_plans set provider_price_id = 'pri_test_month' where id = 'plus-monthly'`);
  const users: Record<string, string> = {};
  const people: Array<[string, 'adult' | 'child']> = [['free', 'adult'], ['plus', 'adult'], ['mate', 'adult'], ['admin', 'adult'], ['kid', 'child']];
  for (const [name, age] of people) {
    const id = await db.user({ age, username: `${name}_tester`, name });
    users[`${name}-tester@local.test`] = id;
    await db.admin(`update public.coin_wallets set points = 2000, xp = 1500 where user_id = $1`, [id]);
    await db.rpc(id, 'update_my_profile', [JSON.stringify({ display_name: name, companion: { kind: 'panda', name: 'Bao', accessory: 'none' } })]);
  }
  await db.befriend(users['plus-tester@local.test'], users['mate-tester@local.test']);
  await db.befriend(users['plus-tester@local.test'], users['free-tester@local.test']);
  await db.admin(`update public.profiles set role = 'admin' where id = $1`, [users['admin-tester@local.test']]);
  await db.admin(`update public.billing_settings set value = 'true' where key = 'analytics_enabled'`);
  // an account that signed up but never finished setting up: no age, no companion
  const noage = await db.user({ age: 'adult', username: 'noage_tester', name: 'noage' });
  users['noage-tester@local.test'] = noage; // 'noage'
  await db.admin(`update public.profiles set age_group = null where id = $1`, [noage]);
  // and one from before the fix: set up, with a companion, but no age on the server
  const old = await db.user({ age: 'adult', username: 'old_tester', name: 'old' });
  users['old-tester@local.test'] = old;
  await db.rpc(old, 'update_my_profile', [JSON.stringify({ companion: { kind: 'bunny', name: 'Puff', accessory: 'none' } })]);
  await db.admin(`update public.profiles set age_group = null where id = $1`, [old]);
  let v = 0;
  const setPlus = (u: string, on: boolean) =>
    db.admin(`select public.billing_save_subscription($1, $2, 'ctm_x', 'pri_test_month', $3, 'month', now() - interval '1 day', $4, null, null, null, null, false, $5)`, [
      u, `sub_${u}`, on ? 'active' : 'canceled', new Date(Date.now() + (on ? 30 : -1) * 864e5).toISOString(), new Date(Date.now() + ++v * 1000).toISOString(),
    ]);
  await setPlus(users['plus-tester@local.test'], true);

  // real checkouts against Paddle's sandbox, when .env.sandbox has a sandbox key
  const paddle = await startPaddle(db, 'http://localhost:5191').catch((e: Error) => (console.error(`\n${e.message}\nCarrying on without payments.\n`), null));

  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const session = (id: string, email: string) => {
    const exp = Math.floor(Date.now() / 1000) + 86400;
    const user = { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
    return { access_token: `${b64({ alg: 'none' })}.${b64({ sub: id, email, exp, role: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 86400, expires_at: exp, refresh_token: id, user };
  };
  const who = (req: http.IncomingMessage): string | null => {
    try {
      return JSON.parse(Buffer.from(String(req.headers.authorization).split('.')[1], 'base64url').toString()).sub ?? null;
    } catch {
      return null;
    }
  };

  const server = http.createServer(async (req, res) => {
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') return send(200, {});
    const url = new URL(req.url ?? '/', 'http://x');
    let raw = '';
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : {};
    const uid = who(req);
    const p = url.pathname;
    try {
      if (p === '/auth/v1/token') {
        const email = body.email ?? Object.keys(users).find((e) => users[e] === body.refresh_token);
        return users[email] ? send(200, session(users[email], email)) : send(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
      }
      if (p === '/auth/v1/user') {
        const e = Object.keys(users).find((x) => users[x] === uid);
        return e ? send(200, session(users[e], e).user) : send(401, {});
      }
      if (p.startsWith('/auth/v1/')) return send(200, {});
      if (p === '/test/plus') {
        await setPlus(users[`${url.searchParams.get('u')}-tester@local.test`], url.searchParams.get('on') === '1');
        return send(200, { ok: true });
      }
      if (p.startsWith('/functions/v1/')) {
        const fn = paddle?.fns[p.slice('/functions/v1/'.length)];
        if (!fn) return send(503, { message: 'Payments aren’t set up on this local copy. See tools/paddle-sandbox/README.md.' });
        const r = await fn(new Request('http://local', { method: 'POST', headers: { Authorization: String(req.headers.authorization ?? '') }, body: raw }));
        return send(r.status, await r.json());
      }
      if (p === '/test/paddle') {
        if (!paddle) return send(503, { message: 'no Paddle sandbox key' });
        return send(200, url.searchParams.get('do') === 'hooks' ? paddle.hooks : await paddle.dashboard(url.searchParams.get('do') ?? '', users[`${url.searchParams.get('u')}-tester@local.test`]));
      }
      if (p === '/test/sql') return send(200, await db.admin(body.sql, body.params ?? []));
      if (p.startsWith('/rest/v1/rpc/')) {
        const fn = p.slice('/rest/v1/rpc/'.length);
        const [m] = await db.admin<{ s: boolean; tt: string; n: string[] | null; a: string[] }>(
          `select p.proretset s, t.typtype tt, p.proargnames n, array(select format_type(x, null) from unnest(p.proargtypes) x) a
           from pg_proc p join pg_type t on t.oid = p.prorettype where p.proname = $1 and p.pronamespace = 'public'::regnamespace`, [fn]);
        if (!m) return send(404, { message: `no function ${fn}` });
        const keys = Object.keys(body);
        const vals = keys.map((k) => (m.a[(m.n ?? []).indexOf(k)] === 'jsonb' && body[k] !== null ? JSON.stringify(body[k]) : body[k]));
        const args = keys.map((k, i) => `${k} => $${i + 1}`).join(', ');
        const many = m.s || m.tt === 'c';
        const rows = await db.as<Record<string, unknown>>(uid, many ? `select * from public.${fn}(${args})` : `select public.${fn}(${args}) as r`, vals);
        return send(200, m.s ? rows : m.tt === 'c' ? rows[0] : rows[0]?.r ?? null);
      }
      if (p.startsWith('/rest/v1/')) {
        if (req.method !== 'GET' && req.method !== 'PATCH') return send(201, []);
        const t = p.slice('/rest/v1/'.length);
        const w: string[] = [];
        const a: unknown[] = [];
        url.searchParams.forEach((x, k) => {
          const m = /^eq\.(.*)$/.exec(x);
          if (m && k !== 'select') {
            a.push(m[1]);
            w.push(`"${k}"::text = $${a.length}`);
          }
          const oneOf = /^in\.\((.*)\)$/.exec(x);
          if (oneOf && k !== 'select') {
            a.push(oneOf[1].split(',').map((id) => id.replaceAll('"', '')));
            w.push(`"${k}"::text = any($${a.length}::text[])`);
          }
        });
        if (req.method === 'PATCH') {
          // runs as the signed-in person, so row level security decides what may change
          if (!w.length) return send(400, { message: 'an update needs a filter' });
          const set = Object.keys(body).map((k) => `"${k}" = $${a.push(body[k])}`);
          await db.as(uid, `update public."${t}" set ${set.join(', ')} where ${w.join(' and ')}`, a);
          return send(200, []);
        }
        const ord = /^(\w+)\.(asc|desc)/.exec(url.searchParams.get('order') ?? '');
        const rows = await db.as(uid, `select * from public."${t}"${w.length ? ` where ${w.join(' and ')}` : ''}${ord ? ` order by "${ord[1]}" ${ord[2]}` : ''} limit ${Number(url.searchParams.get('limit') ?? 500)}`, a);
        if (String(req.headers.accept).includes('vnd.pgrst.object')) return rows[0] ? send(200, rows[0]) : send(406, { code: 'PGRST116', message: '0 rows' });
        return send(200, rows);
      }
      return send(404, {});
    } catch (e) {
      return send(400, { message: (e as Error).message });
    }
  });
  server.listen(PORT, () => console.log('ready', Object.keys(users).join(' ')));
}
void main();
