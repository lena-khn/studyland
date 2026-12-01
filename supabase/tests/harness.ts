/**
 * Test harness: boots an in-process Postgres (PGlite), applies a small Supabase shim and
 * every migration in supabase/migrations in order, then lets tests act as a signed-in user
 * (role `authenticated` with a JWT `sub`) so RLS policies and SECURITY DEFINER functions
 * run exactly as they would behind PostgREST.
 */
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');

export type Age = 'child' | 'teen' | 'adult';

export interface Db {
  pg: PGlite;
  /** Run SQL as a signed-in user (or anon with null). Returns rows. */
  as<T = Record<string, unknown>>(user: string | null, sql: string, params?: unknown[]): Promise<T[]>;
  /** Call a scalar-returning RPC as a user. */
  rpc<T = unknown>(user: string, fn: string, args?: unknown[]): Promise<T>;
  /** Call an RPC that returns one composite row (e.g. `returns messages`). */
  rec<T = Record<string, unknown>>(user: string, fn: string, args?: unknown[]): Promise<T>;
  /** Call a set-returning RPC as a user. */
  rows<T = Record<string, unknown>>(user: string, fn: string, args?: unknown[]): Promise<T[]>;
  /** Run SQL as the database owner (bypasses RLS): for setup and assertions only. */
  admin<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Create an auth user (fires the signup trigger). Returns its id. */
  user(opts?: { username?: string; age?: Age; name?: string }): Promise<string>;
  /** Make two users friends via the real request/accept flow. */
  befriend(a: string, b: string): Promise<void>;
}

let seq = 0;

export async function createDb(): Promise<Db> {
  const pg = new PGlite({ extensions: { pgcrypto, citext } });
  await pg.exec(readFileSync(join(ROOT, 'tests', 'supabase-shim.sql'), 'utf8'));
  const dir = join(ROOT, 'migrations');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    try {
      await pg.exec(readFileSync(join(dir, f), 'utf8'));
    } catch (e) {
      throw new Error(`migration ${f} failed: ${(e as Error).message}`);
    }
  }

  async function as<T>(user: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
    return pg.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']);
      await tx.query(`set local role ${user ? 'authenticated' : 'anon'}`);
      const r = await tx.query<T>(sql, params);
      return r.rows;
    });
  }
  const ph = (args: unknown[]) => args.map((_, i) => `$${i + 1}`).join(', ');
  async function rpc<T>(user: string, fn: string, args: unknown[] = []): Promise<T> {
    const r = await as<Record<string, unknown>>(user, `select public.${fn}(${ph(args)}) as r`, args);
    return r[0]?.r as T;
  }
  async function rec<T>(user: string, fn: string, args: unknown[] = []): Promise<T> {
    const r = await as<T>(user, `select (public.${fn}(${ph(args)})).*`, args);
    return r[0];
  }
  async function rows<T>(user: string, fn: string, args: unknown[] = []): Promise<T[]> {
    return as<T>(user, `select * from public.${fn}(${ph(args)})`, args);
  }
  async function admin<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await pg.query<T>(sql, params)).rows;
  }
  async function user(opts: { username?: string; age?: Age; name?: string } = {}) {
    seq += 1;
    const username = opts.username ?? `u${seq}_${Math.random().toString(36).slice(2, 7)}`;
    const r = await admin<{ id: string }>(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [
      `${username}@example.test`,
      JSON.stringify({ username, display_name: opts.name ?? username }),
    ]);
    const id = r[0].id;
    await admin(`update public.profiles set age_group = $2 where id = $1`, [id, opts.age ?? 'teen']);
    return id;
  }
  async function befriend(a: string, b: string) {
    await rpc(a, 'send_friend_request', [b]);
    const req = await admin<{ id: string }>(`select id from public.friend_requests where from_user = $1 and to_user = $2 and status = 'pending'`, [a, b]);
    await rpc(b, 'respond_friend_request', [req[0].id, true]);
  }
  return { pg, as, rpc, rec, rows, admin, user, befriend };
}

/** Expect a promise to reject with a message matching `re`. */
export async function rejects(p: Promise<unknown>, re: RegExp) {
  let msg: string | null = null;
  try {
    await p;
  } catch (e) {
    msg = (e as Error).message;
  }
  if (msg === null) throw new Error(`expected rejection matching ${re}`);
  if (!re.test(msg)) throw new Error(`expected error ${re}, got: ${msg}`);
}
