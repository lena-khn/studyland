/**
 * Example community content for development and preview builds ONLY.
 *
 * It exists so designers and reviewers can see the commons with conversations in it without
 * signing in to a real project. It is never used in production: `DEMO_AVAILABLE` is false
 * unless this is a dev build or the preview deployment sets VITE_COMMUNITY_DEMO=1, and even
 * then it only switches on with `?demo` in the URL or when no cloud account is signed in.
 *
 * Everything here is labelled in the UI ("Example" on every person and post, and a banner on
 * the page). Example people are fictional, have no profiles, cannot be messaged, and nothing
 * you do in demo mode is sent anywhere: posts, stickers and votes stay in memory.
 *
 * The official starters mirror supabase/migrations/0022_community_starters.sql.
 */
import type { AvatarConfig } from '@/assets/plush/config';
import { DEFAULT_AVATAR } from '@/assets/plush/config';
import type { Channel, Post, Starter } from '@/services/social';

export const DEMO_AVAILABLE = import.meta.env.DEV || import.meta.env.VITE_COMMUNITY_DEMO === '1';
export const DEMO_AUTHOR_PREFIX = 'demo:';
export const isDemoPost = (p: Pick<Post, 'author'>) => p.author.startsWith(DEMO_AUTHOR_PREFIX);

export function demoRequested(signedIn: boolean) {
  if (!DEMO_AVAILABLE) return false;
  return !signedIn || new URLSearchParams(location.search).has('demo');
}

const CH: Array<[string, string, string, boolean, number]> = [
  ['announcements', 'Announcements', 'Official news from the StudyLand team.', true, 0],
  ['general', 'General discussion', 'Say hi and chat about life in StudyLand.', false, 1],
  ['study-together', 'Study together', 'Find study buddies and plan shared sessions.', false, 2],
  ['study-partner', 'Find a study partner', 'Share your subject and how long you like to study. Meet in public study rooms, never share contact details.', false, 3],
  ['house-showcase', 'House inspiration', 'Show off your home: tiny cottages and grand villas alike.', false, 4],
  ['garden-inspiration', 'Garden inspiration', 'Flower beds, orchards and cozy outdoor corners.', false, 5],
  ['achievements', 'Small wins', 'One thing you did today that you’re proud of. Every size counts.', false, 6],
  ['study-tips', 'Productivity tips', 'Routines, focus tricks and gentle ways to get started.', false, 7],
  ['cozy', 'Cozy conversations', 'Tea, rainy days, favourite snacks and everything between sessions.', false, 8],
  ['events', 'Community events', 'Gentle group challenges, study marathons and seasonal festivals.', false, 9],
  ['suggestions', 'Suggestions & feedback', 'What should we bring to StudyLand next?', false, 10],
];
const channels: Channel[] = CH.map(([slug, name, description, read_only, sort]) => ({ id: `demo-ch-${slug}`, slug, name, description, read_only, min_age_group: null, featured: true, sort }));
const chan = (slug: string) => channels.find((c) => c.slug === slug)!;

const STARTERS: Array<Omit<Starter, 'answers' | 'poll_counts' | 'my_vote'>> = [
  { id: 'welcome', channel_slug: 'general', kind: 'welcome', title: 'Welcome to StudyLand!', body: 'This is the town commons: a calm place to study together, share your little world and cheer each other on. Start by telling us what you’re studying today, or join a study room and work alongside others.', poll_options: null, pinned: true, sort: 0 },
  { id: 'how-community-works', channel_slug: 'general', kind: 'guide', title: 'How the commons works', body: 'Be kind, keep it about studying and your little world, and never share contact details or personal information. Meet study partners in public study rooms. You can mute, block or report anyone, and moderators read every report.', poll_options: null, pinned: true, sort: 1 },
  { id: 'commons-open', channel_slug: 'announcements', kind: 'announcement', title: 'The commons has new corners', body: 'Find a study partner, cozy conversations, small wins and more. Each corner has its own little mascot. Tell us what you think in Suggestions & feedback.', poll_options: null, pinned: false, sort: 2 },
  { id: 'studying-today', channel_slug: 'general', kind: 'prompt', title: 'What are you studying today?', body: 'Tell us about your goals for the day. Big or small, writing it down helps.', poll_options: null, pinned: false, sort: 10 },
  { id: 'find-partner', channel_slug: 'study-partner', kind: 'prompt', title: 'Find a study partner', body: 'Looking for someone to study alongside? Share your subject and your favourite session length. Meet in a public study room.', poll_options: null, pinned: false, sort: 11 },
  { id: 'dream-house', channel_slug: 'house-showcase', kind: 'prompt', title: 'What’s your dream house?', body: 'A peaceful countryside cottage, a modern apartment or a little house surrounded by flowers?', poll_options: null, pinned: false, sort: 12 },
  { id: 'small-wins-club', channel_slug: 'achievements', kind: 'prompt', title: 'Small wins club', body: 'What’s one thing you accomplished today that you’re proud of?', poll_options: null, pinned: false, sort: 13 },
  { id: 'study-setup', channel_slug: 'study-tips', kind: 'prompt', title: 'Share your study setup', body: 'What makes your study space feel comfortable and productive?', poll_options: null, pinned: false, sort: 14 },
  { id: 'garden-inspiration', channel_slug: 'garden-inspiration', kind: 'prompt', title: 'Garden inspiration', body: 'Which flowers, trees and decorations would you love to see in your little world?', poll_options: null, pinned: false, sort: 15 },
  { id: 'feature-ideas', channel_slug: 'suggestions', kind: 'prompt', title: 'What should we bring to StudyLand next?', body: 'Share an idea. The team reads this corner every week.', poll_options: null, pinned: false, sort: 16 },
  { id: 'cozy-break', channel_slug: 'cozy', kind: 'prompt', title: 'What’s your favourite study break?', body: 'A cup of tea, a short walk, a song on repeat? Tell us how you recharge.', poll_options: null, pinned: false, sort: 17 },
  { id: 'silence-or-sound', channel_slug: 'general', kind: 'poll', title: 'Today’s discussion: silence or sound?', body: 'Do you prefer studying in complete silence or with ambient sounds?', poll_options: ['Complete silence', 'Rain or café sounds', 'Soft music', 'It depends on the day'], pinned: false, sort: 20 },
  { id: 'dream-house-poll', channel_slug: 'house-showcase', kind: 'poll', title: 'Pick a dream house', body: 'If you could build only one, which would it be?', poll_options: ['Countryside cottage', 'Modern apartment', 'Little house in the flowers', 'Treehouse'], pinned: false, sort: 21 },
];

/* fictional example people: clearly named as examples, no profiles behind them */
const people: Array<{ id: string; name: string; avatar: AvatarConfig }> = [
  { id: 'demo:mira', name: 'Mira (example)', avatar: { ...DEFAULT_AVATAR, hair: 'buns', hairColor: '#c98b5a', outfit: 'cardigan', outfitColor: '#b9d8b5', skin: '#f6cfae', expression: 'smile' } },
  { id: 'demo:jun', name: 'Jun (example)', avatar: { ...DEFAULT_AVATAR, hair: 'short', hairColor: '#2f2626', outfit: 'sweater', outfitColor: '#bfdff0', skin: '#e4b08a', expression: 'calm', glasses: 'round' } },
  { id: 'demo:ada', name: 'Ada (example)', avatar: { ...DEFAULT_AVATAR, hair: 'curly', hairColor: '#5b4036', outfit: 'hoodie', outfitColor: '#d8c9f1', skin: '#9c6a4b', expression: 'grin' } },
  { id: 'demo:sol', name: 'Sol (example)', avatar: { ...DEFAULT_AVATAR, hair: 'long', hairColor: '#f1d28b', outfit: 'overalls', outfitColor: '#ffe5a3', skin: '#ffe3cf', expression: 'joy', hat: 'beret', hatColor: '#f4735d' } },
];

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
let seq = 0;
function post(author: number, slug: string, body: string, min: number, extra: Partial<Post> = {}): Post {
  const c = chan(slug);
  const p = people[author];
  return {
    id: `demo-post-${++seq}`,
    channel_id: c.id,
    channel_slug: c.slug,
    channel_name: c.name,
    author: p.id,
    author_name: p.name,
    author_username: null,
    author_avatar: p.avatar,
    body,
    kind: 'post',
    attachment: null,
    pinned: false,
    created_at: ago(min),
    reply_count: 0,
    reactions: {},
    my_reactions: [],
    ...extra,
  };
}

let posts: Post[] = [];
let replies: Record<string, Post[]> = {};
let votes: Record<string, Record<string, number>> = {};
let myVotes: Record<string, number> = {};

function seed() {
  if (posts.length) return;
  const a = post(0, 'general', 'Organic chemistry today: two chapters of reaction mechanisms, then flashcards. Going for three 25-minute sessions with a tea break in the middle.', 18, { attachment: { prompt: 'studying-today' }, reactions: { heart: 2, sprout: 1 } });
  const b = post(1, 'study-partner', 'Looking for a quiet study partner for history essays. I like 50-minute sessions in the library room, weekday evenings.', 42, { attachment: { prompt: 'find-partner' }, reactions: { wave: 1 } });
  const c = post(2, 'achievements', 'Finished my first full mock exam without checking my phone once.', 75, { kind: 'post', attachment: { prompt: 'small-wins-club' }, reactions: { clap: 3, heart: 1 } });
  const d = post(3, 'garden-inspiration', 'A little orchard with a bench under the cherry tree, and lanterns along the path so it glows after night sessions.', 130, { attachment: { prompt: 'garden-inspiration' }, reactions: { sprout: 2 } });
  const e = post(1, 'cozy', 'Rain sounds plus a mug of jasmine tea. Anyone else find it easier to start when it’s grey outside?', 210, { attachment: { prompt: 'cozy-break' }, reactions: { tea: 2 } });
  posts = [a, b, c, d, e];
  replies = {
    [a.id]: [post(2, 'general', 'Good luck! Mechanisms clicked for me once I started drawing the arrows from memory.', 12), post(0, 'general', 'Thank you, trying that next session.', 9)],
    [b.id]: [post(3, 'study-partner', 'I study history too. See you in the public library room around 7?', 30)],
    [c.id]: [post(1, 'achievements', 'That’s huge. Well done.', 60)],
  };
  Object.entries(replies).forEach(([id, r]) => {
    const p = posts.find((x) => x.id === id);
    if (p) p.reply_count = r.length;
  });
  votes = { 'silence-or-sound': { 0: 2, 1: 4, 2: 1, 3: 2 }, 'dream-house-poll': { 0: 3, 2: 4, 3: 2 } };
}

const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120));
const listeners = new Set<() => void>();
const ping = () => listeners.forEach((l) => l());

export const demoCommunity = {
  async channels(): Promise<Channel[]> {
    return delay(channels);
  },
  async feed(opts: { channelId?: string | null; scope?: 'all' | 'friends' | 'mine'; before?: string | null; search?: string; parentId?: string | null; limit?: number }): Promise<Post[]> {
    seed();
    if (opts.parentId) return delay(opts.before ? [] : [...(replies[opts.parentId] ?? [])]);
    if (opts.before || opts.scope === 'friends') return delay(opts.scope === 'friends' ? posts.filter((p) => p.author === 'me') : []);
    const q = opts.search?.trim().toLowerCase();
    return delay(posts.filter((p) => (!opts.channelId || p.channel_id === opts.channelId) && (!q || p.body.toLowerCase().includes(q))));
  },
  async create(channelId: string, body: string, opts?: { parentId?: string; kind?: Post['kind']; attachment?: Post['attachment'] }) {
    seed();
    const c = channels.find((x) => x.id === channelId) ?? chan('general');
    const p: Post = { ...post(0, c.slug, body, 0), author: 'me', author_name: 'You', author_avatar: null, kind: opts?.kind ?? 'post', attachment: opts?.attachment ?? null };
    if (opts?.parentId) {
      (replies[opts.parentId] ??= []).push(p);
      const parent = posts.find((x) => x.id === opts.parentId);
      if (parent) parent.reply_count++;
    } else posts = [p, ...posts];
    ping();
    return p.id;
  },
  async react(postId: string, reaction: string) {
    // like the network: the UI's optimistic update lands first
    await delay(null);
    const all = [...posts, ...Object.values(replies).flat()];
    const p = all.find((x) => x.id === postId);
    if (!p) return;
    const mine = p.my_reactions.includes(reaction);
    p.my_reactions = mine ? p.my_reactions.filter((r) => r !== reaction) : [...p.my_reactions, reaction];
    p.reactions = { ...p.reactions, [reaction]: Math.max(0, (p.reactions[reaction] ?? 0) + (mine ? -1 : 1)) };
  },
  async remove(postId: string) {
    posts = posts.filter((p) => p.id !== postId);
    ping();
  },
  subscribe(_channelId: string | null, onChange: () => void) {
    listeners.add(onChange);
    return () => void listeners.delete(onChange);
  },
};

export const demoStarters = {
  async list(): Promise<Starter[]> {
    seed();
    return delay(
      STARTERS.map((s) => ({
        ...s,
        answers: posts.filter((p) => p.attachment?.prompt === s.id).length,
        poll_counts: s.kind === 'poll' ? { ...(votes[s.id] ?? {}) } : null,
        my_vote: myVotes[s.id] ?? null,
      })),
    );
  },
  async vote(id: string, option: number) {
    seed();
    const v = (votes[id] ??= {});
    const prev = myVotes[id];
    if (prev !== undefined) v[prev] = Math.max(0, (v[prev] ?? 1) - 1);
    v[option] = (v[option] ?? 0) + 1;
    myVotes[id] = option;
  },
};
