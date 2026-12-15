/**
 * A small supabase-js stand-in for the billing Edge Functions: the calls they make, run on the in-process
 * database as `service_role`, so a missing grant fails here as it would in production. Never deployed.
 */
import type { Db } from './harness';

/* ───────────────────────── supabase-js ───────────────────────── */
// on globalThis: each function is loaded fresh, which gives it its own copy of this module
const shared = globalThis as unknown as { __fnDb: Db };
type Res<T = unknown> = { data: T; error: { message: string } | null; count?: number };
const val = (v: unknown) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v);

async function asService<T>(sql: string, params: unknown[]): Promise<T[]> {
  return shared.__fnDb.pg.transaction(async (tx) => {
    await tx.query('set local role service_role');
    return (await tx.query<T>(sql, params)).rows;
  });
}

export const useDatabase = (db: Db) => void (shared.__fnDb = db);

class Query implements PromiseLike<Res> {
  private op: 'select' | 'insert' | 'update' = 'select';
  private cols = '*';
  private body: Record<string, unknown> = {};
  private where: string[] = [];
  private params: unknown[] = [];
  private tail = '';
  private one = false;
  private head = false;
  constructor(private table: string) {}
  private cond(col: string, op: string, v: unknown) {
    this.params.push(val(v));
    this.where.push(`"${col}" ${op} $${this.params.length}`);
    return this;
  }
  select(cols = '*', o: { count?: string; head?: boolean } = {}) {
    this.cols = cols;
    this.head = !!o.head;
    return this;
  }
  insert(b: Record<string, unknown>) {
    this.op = 'insert';
    this.body = b;
    return this;
  }
  update(b: Record<string, unknown>) {
    this.op = 'update';
    this.body = b;
    return this;
  }
  eq = (c: string, v: unknown) => this.cond(c, '=', v);
  neq = (c: string, v: unknown) => this.cond(c, '<>', v);
  gt = (c: string, v: unknown) => this.cond(c, '>', v);
  lt = (c: string, v: unknown) => this.cond(c, '<', v);
  in(c: string, vs: unknown[]) {
    const marks = vs.map((v) => `$${this.params.push(v)}`);
    this.where.push(`"${c}" in (${marks.join(', ')})`);
    return this;
  }
  is(c: string, _null: null) {
    this.where.push(`"${c}" is null`);
    return this;
  }
  not(c: string, _is: 'is', _null: null) {
    this.where.push(`"${c}" is not null`);
    return this;
  }
  order(c: string, o: { ascending?: boolean; nullsFirst?: boolean } = {}) {
    this.tail += ` order by "${c}" ${o.ascending === false ? 'desc' : 'asc'}${o.nullsFirst === false ? ' nulls last' : ''}`;
    return this;
  }
  limit(n: number) {
    this.tail += ` limit ${n}`;
    return this;
  }
  maybeSingle() {
    this.one = true;
    return this as unknown as PromiseLike<Res<Record<string, unknown> | null>>;
  }
  private async run(): Promise<Res> {
    const w = this.where.length ? ` where ${this.where.join(' and ')}` : '';
    try {
      if (this.op === 'insert') {
        const k = Object.keys(this.body);
        await asService(`insert into public.${this.table} (${k.map((x) => `"${x}"`).join(', ')}) values (${k.map((_, i) => `$${i + 1}`).join(', ')})`, Object.values(this.body).map(val));
        return { data: null, error: null };
      }
      if (this.op === 'update') {
        const p = [...this.params];
        const set = Object.entries(this.body).map(([k, v]) => `"${k}" = $${p.push(val(v))}`);
        await asService(`update public.${this.table} set ${set.join(', ')}${w}`, p);
        return { data: null, error: null };
      }
      if (this.head) return { data: null, error: null, count: Number((await asService<{ n: number }>(`select count(*) n from public.${this.table}${w}`, this.params))[0].n) };
      // PostgREST sends timestamps as text
      const rows = JSON.parse(JSON.stringify(await asService(`select ${this.cols} from public.${this.table}${w}${this.tail}`, this.params))) as unknown[];
      return { data: this.one ? rows[0] ?? null : rows, error: null };
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } };
    }
  }
  then<A, B>(ok?: ((v: Res) => A | PromiseLike<A>) | null, no?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.run().then(ok, no);
  }
}

/** What the Edge Functions get instead of `https://esm.sh/@supabase/supabase-js` (see vite.config.ts). */
export function createClient(_url: string, _key: string, opts: { global?: { headers?: { Authorization?: string } } } = {}) {
  return {
    from: (t: string) => new Query(t),
    async rpc(fn: string, args: Record<string, unknown> = {}): Promise<Res> {
      const k = Object.keys(args);
      try {
        const [meta] = await shared.__fnDb.admin<{ s: boolean }>(`select proretset s from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace`, [fn]);
        const call = `public.${fn}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')})`;
        const rows = await asService<Record<string, unknown>>(meta?.s ? `select * from ${call}` : `select ${call} as r`, Object.values(args).map(val));
        return { data: meta?.s ? rows : rows[0]?.r ?? null, error: null };
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } };
      }
    },
    auth: {
      async getUser() {
        const token = opts.global?.headers?.Authorization?.replace('Bearer ', '') ?? '';
        // tests pass the user id itself; tools/local-backend passes its unsigned local token
        const id = token.includes('.') ? (JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub as string) : token;
        const [u] = await shared.__fnDb.admin<{ id: string; email: string }>(`select id, email from auth.users where id::text = $1`, [id]);
        return u ? { data: { user: u }, error: null } : { data: { user: null }, error: { message: 'bad jwt' } };
      },
    },
  };
}
