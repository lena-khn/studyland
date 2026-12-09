/** Corners, stickers, official starters, prompt answers and polls (migration 0022). */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
let general: string;
type Starter = { id: string; kind: string; pinned: boolean; answers: number; poll_counts: Record<string, number> | null; my_vote: number | null };

beforeAll(async () => {
  db = await createDb();
  general = (await db.admin<{ id: string }>(`select id from community_channels where slug = 'general'`))[0].id;
});

describe('corners', () => {
  it('lists the featured corners in order and keeps the older ones', async () => {
    const rows = await db.admin<{ slug: string; featured: boolean }>(`select slug, featured from community_channels order by sort`);
    const featured = rows.filter((r) => r.featured).map((r) => r.slug);
    expect(featured).toEqual(['announcements', 'general', 'study-together', 'study-partner', 'house-showcase', 'garden-inspiration', 'achievements', 'study-tips', 'cozy', 'events', 'suggestions']);
    expect(rows.find((r) => r.slug === 'books')?.featured).toBe(false);
  });
});

describe('stickers', () => {
  it('accepts the new sticker reactions and nothing else', async () => {
    const a = await db.user();
    const b = await db.user();
    const post = await db.rpc<string>(a, 'create_post', [general, 'Sticker test post', null, 'post', null]);
    await db.rpc(b, 'toggle_post_reaction', [post, 'tea']);
    await db.rpc(b, 'toggle_post_reaction', [post, 'hug']);
    await rejects(db.rpc(b, 'toggle_post_reaction', [post, 'skull']), /check|violat/);
    const [row] = (await db.rows<{ id: string; reactions: Record<string, number> }>(a, 'feed_posts', [general, 'all', null, 50, null, null])).filter((p) => p.id === post);
    expect(row.reactions).toEqual({ tea: 1, hug: 1 });
  });
});

describe('starters', () => {
  it('shows official starters with real counts only', async () => {
    const reader = await db.user();
    const rows = await db.rows<Starter>(reader, 'community_starters_feed', []);
    expect(rows[0].id).toBe('welcome');
    expect(rows.every((r) => r.answers === 0)).toBe(true);
    expect(rows.find((r) => r.id === 'silence-or-sound')?.poll_counts).toEqual({});
  });

  it('counts answers to a prompt within the reader’s age group', async () => {
    const teen = await db.user({ age: 'teen' });
    const adult = await db.user({ age: 'adult' });
    await db.rpc(teen, 'create_post', [general, 'Biology flashcards today', null, 'post', { prompt: 'studying-today' }]);
    await db.rpc(adult, 'create_post', [general, 'Tax law reading', null, 'post', { prompt: 'studying-today' }]);
    const teenView = (await db.rows<Starter>(teen, 'community_starters_feed', [])).find((r) => r.id === 'studying-today')!;
    expect(teenView.answers).toBe(1);
    await rejects(db.rpc(teen, 'create_post', [general, 'Answering a made up prompt', null, 'post', { prompt: 'nope' }]), /invalid attachment/);
  });

  it('records one vote per person and keeps age groups apart', async () => {
    const a = await db.user({ age: 'teen' });
    const b = await db.user({ age: 'teen' });
    const c = await db.user({ age: 'adult' });
    await db.rpc(a, 'vote_starter_poll', ['silence-or-sound', 1]);
    await db.rpc(a, 'vote_starter_poll', ['silence-or-sound', 2]);
    await db.rpc(b, 'vote_starter_poll', ['silence-or-sound', 2]);
    await db.rpc(c, 'vote_starter_poll', ['silence-or-sound', 0]);
    const mine = (await db.rows<Starter>(a, 'community_starters_feed', [])).find((r) => r.id === 'silence-or-sound')!;
    expect(mine.poll_counts).toEqual({ '2': 2 });
    expect(mine.my_vote).toBe(2);
    await rejects(db.rpc(a, 'vote_starter_poll', ['silence-or-sound', 9]), /invalid option/);
    await rejects(db.rpc(a, 'vote_starter_poll', ['welcome', 0]), /unknown poll/);
  });

  it('keeps children out', async () => {
    const kid = await db.user({ age: 'child' });
    expect(await db.rows(kid, 'community_starters_feed', [])).toHaveLength(0);
    await rejects(db.rpc(kid, 'vote_starter_poll', ['silence-or-sound', 0]), /age/);
  });
});
