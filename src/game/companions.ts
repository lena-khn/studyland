/**
 * Who your companions are, and how you get to know them.
 *
 * Friendship only ever grows: it counts focus minutes spent together, so breaks, missed days and a
 * cancelled plan change nothing. Companions are never sad, ill or gone.
 */
import type { CompanionKind, Mood } from '@/assets/characters';

export interface Pal {
  kind: CompanionKind;
  name: string;
  accessory?: string;
  coat?: string;
}
/** What is remembered per companion: [the name you gave them, minutes studied together]. Short on purpose: it syncs in a small profile field. */
export type CompanionBook = Partial<Record<CompanionKind, [string, number]>>;

export interface Personality {
  traits: string;
  loves: string;
  /** what they get up to on your land when nothing else is going on */
  habits: Mood[];
}
export const PERSONALITY: Record<CompanionKind, Personality> = {
  cat: { traits: 'Dozy, proud, secretly soft', loves: 'the warm spot you just left', habits: ['sleep', 'wake', 'idle', 'play'] },
  bunny: { traits: 'Bouncy and easily impressed', loves: 'a finished to-do list', habits: ['play', 'happy', 'garden', 'idle'] },
  panda: { traits: 'Slow, kind, always hungry', loves: 'a long snack', habits: ['eat', 'idle', 'read', 'break'] },
  hamster: { traits: 'Busy and very organised', loves: 'hiding seeds for later', habits: ['eat', 'build', 'play', 'idle'] },
  duckling: { traits: 'Curious about everything', loves: 'learning a new word', habits: ['read', 'walk', 'play', 'idle'] },
  frog: { traits: 'Patient, then suddenly not', loves: 'rain on the roof', habits: ['idle', 'sleep', 'happy', 'garden'] },
  bear: { traits: 'A hug with ears', loves: 'honey cake on Sundays', habits: ['cook', 'break', 'sleep', 'idle'] },
  llama: { traits: 'Unbothered, well dressed', loves: 'a good view', habits: ['idle', 'walk', 'break', 'paint'] },
  capybara: { traits: 'Calm enough for two', loves: 'a warm bath', habits: ['break', 'idle', 'sleep', 'read'] },
  fox: { traits: 'Clever and a bit nosy', loves: 'keeping watch at the window', habits: ['read', 'walk', 'idle', 'play'] },
  penguin: { traits: 'Formal until there’s ice', loves: 'sliding', habits: ['walk', 'play', 'idle', 'break'] },
  dog: { traits: 'Pure enthusiasm', loves: 'you, mostly', habits: ['play', 'happy', 'walk', 'sleep'] },
  star: { traits: 'Quiet and full of wishes', loves: 'clear nights', habits: ['idle', 'happy', 'sleep', 'read'] },
  cloud: { traits: 'Dreamy, drifts off mid-chat', loves: 'humming lullabies', habits: ['sleep', 'idle', 'break', 'paint'] },
};

/** Friendship steps. Each one leaves a photo in the companion's album, taken somewhere nice. */
export const MEMORIES: ReadonlyArray<{ min: number; title: string; caption: string; place: string; mood: Mood }> = [
  { min: 25, title: 'First session', caption: 'The day you two started.', place: 'cafe', mood: 'wave' },
  { min: 120, title: 'Good friends', caption: '{n} saves you a seat now.', place: 'library', mood: 'read' },
  { min: 600, title: 'Best of friends', caption: 'Ten hours together, and still talking.', place: 'greenhouse', mood: 'garden' },
  { min: 1500, title: 'Inseparable', caption: '{n} packed the snacks. You brought the flask.', place: 'beach', mood: 'eat' },
  { min: 3000, title: 'Family', caption: 'Fifty hours. {n} picked the spot.', place: 'rooftop', mood: 'cheer' },
];

export function friendship(minutes: number) {
  const got = MEMORIES.filter((m) => minutes >= m.min).length;
  const next = MEMORIES[got] ?? null;
  const from = got ? MEMORIES[got - 1].min : 0;
  return { title: got ? MEMORIES[got - 1].title : 'Just met', memories: got, next, pct: next ? Math.min(1, (minutes - from) / (next.min - from)) : 1 };
}

/** Add minutes for everyone who was out with you. Returns the book and whoever just reached a new step. */
export function studiedTogether(book: CompanionBook, out: Pal[], minutes: number) {
  const next: CompanionBook = { ...book };
  const reached: Array<{ kind: CompanionKind; name: string; title: string }> = [];
  for (const p of out) {
    const before = book[p.kind]?.[1] ?? 0;
    const after = before + Math.max(0, Math.floor(minutes));
    next[p.kind] = [p.name, after];
    if (friendship(after).memories > friendship(before).memories) reached.push({ kind: p.kind, name: p.name, title: friendship(after).title });
  }
  return { book: next, reached };
}
