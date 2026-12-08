/**
 * Quick chat: a fixed set of friendly phrases anyone in a room can send. They show
 * as a speech bubble over the sender and in the room's chat panel.
 *
 * Works in every room, open ones included. Open rooms have no typed chat (they mix
 * people who don't know each other), so only these phrases are sent there. The
 * broadcast carries a phrase id, never text, so nothing else can get through.
 */
export const QUICK_PHRASES = [
  { id: 'hi', text: 'Hi everyone!' },
  { id: 'luck', text: 'Good luck!' },
  { id: 'gotthis', text: 'You’ve got this!' },
  { id: 'focus', text: 'Back to focus' },
  { id: 'break', text: 'Break time!' },
  { id: 'stretch', text: 'Stretch break' },
  { id: 'water', text: 'Water break' },
  { id: 'almost', text: 'Almost done!' },
  { id: 'proud', text: 'Proud of us!' },
  { id: 'thanks', text: 'Thanks for studying with me' },
  { id: 'brb', text: 'Be right back' },
  { id: 'bye', text: 'See you next time!' },
] as const;

export type PhraseId = (typeof QUICK_PHRASES)[number]['id'];

const BY_ID = new Map<string, string>(QUICK_PHRASES.map((p) => [p.id, p.text]));

export const isPhrase = (x: unknown): x is PhraseId => typeof x === 'string' && BY_ID.has(x);
export const phraseText = (id: PhraseId) => BY_ID.get(id)!;

/** How long a bubble stays over someone's head. */
export const SAY_MS = 5200;
/** Minimum gap between two of my own phrases. */
export const SAY_COOLDOWN_MS = 1500;
