/**
 * The in-app notification stack (not persisted: cards belong to this visit).
 *
 * Spam guards live here too: a key is shown once, a card in the same `group`
 * replaces the previous one in place (pause → resume swaps one card rather
 * than stacking two), and at most MAX cards are on screen.
 */
import { create } from 'zustand';
import type { Mood } from '@/assets/characters';

export type NoteTone = 'focus' | 'break' | 'reward' | 'social' | 'quiet';
export type NoteIcon = 'play' | 'pause' | 'sparkle' | 'coffee' | 'moon' | 'bell' | 'coin' | 'mail' | 'users' | 'flag';

export interface NoteAction {
  label: string;
  run: () => void | Promise<void>;
  primary?: boolean;
}

export interface Note {
  id: string;
  key: string;
  group?: string;
  title: string;
  body?: string;
  tone: NoteTone;
  icon: NoteIcon;
  mood: Mood;
  /** companion motion: one hop, a wave, a slow breath, a stretch */
  motion?: 'hop' | 'wave' | 'breathe' | 'stretch' | 'bloom';
  actions?: NoteAction[];
  /** stays until dismissed or acted on */
  sticky?: boolean;
  /** visible time before it leaves on its own (counted only while the tab is visible) */
  ttl: number;
  at: number;
}

export const MAX_NOTES = 3;

interface NotifyState {
  notes: Note[];
  push: (n: Omit<Note, 'id' | 'at'>) => string | null;
  patch: (key: string, p: Partial<Pick<Note, 'title' | 'body' | 'ttl'>>) => void;
  dismiss: (id: string) => void;
  dismissKey: (key: string) => void;
  clear: () => void;
}

let seq = 0;

/** Pure reducer behind `push` (exported for tests). */
export function pushNote(notes: Note[], n: Note, max = MAX_NOTES): Note[] {
  if (notes.some((x) => x.key === n.key)) return notes;
  const i = n.group ? notes.findIndex((x) => x.group === n.group) : -1;
  let next = i >= 0 ? notes.map((x, j) => (j === i ? n : x)) : [...notes, n];
  // too many: drop the oldest non-sticky card (sticky ones only go if all are sticky)
  while (next.length > max) {
    const drop = next.findIndex((x) => !x.sticky);
    next = next.filter((_, j) => j !== (drop >= 0 ? drop : 0));
  }
  return next;
}

export const useNotify = create<NotifyState>()((set, get) => ({
  notes: [],
  push: (n) => {
    if (get().notes.some((x) => x.key === n.key)) return null;
    const note: Note = { ...n, id: `n${++seq}`, at: Date.now() };
    set({ notes: pushNote(get().notes, note) });
    return note.id;
  },
  patch: (key, p) => set({ notes: get().notes.map((x) => (x.key === key ? { ...x, ...p } : x)) }),
  dismiss: (id) => set({ notes: get().notes.filter((x) => x.id !== id) }),
  dismissKey: (key) => set({ notes: get().notes.filter((x) => x.key !== key) }),
  clear: () => set({ notes: [] }),
}));
