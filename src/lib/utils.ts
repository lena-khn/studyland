import { format, startOfISOWeek } from 'date-fns';

import { extendTailwindMerge } from 'tailwind-merge';

/** tailwind-merge taught about StudyLand's theme tokens, so later classes reliably override earlier ones. */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: ['bg', 'bg2', 'card', 'card2', 'ink', 'muted', 'line', 'brand', 'mint', 'peach', 'pink', 'rose', 'sage', 'leaf', 'lav', 'butter', 'sky', 'danger', 'accent', 'accent-edge', 'accent-bright', 'accent-soft', 'accent-ink', 'accent-wash'],
      font: ['sans', 'display'],
      text: ['label', 'small', 'lead', 'title', 'display', 'hero', 'timer'],
      radius: ['blob', 'control', 'tile', 'card', 'sheet'],
      shadow: ['soft', 'lift'],
    },
  },
});

export function cn(...parts: Array<string | false | null | undefined | 0>): string {
  return twMerge(parts.filter(Boolean).join(' '));
}

/** Collision-resistant id; uses crypto.randomUUID when available. */
export function uid(prefix = ''): string {
  const c = globalThis.crypto;
  const id = c && 'randomUUID' in c ? c.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}_${id}` : id;
}

export const dayKey = (d: Date | number = new Date()) => format(d, 'yyyy-MM-dd');
export const weekKey = (d: Date | number = new Date()) => format(startOfISOWeek(d), 'yyyy-MM-dd');

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 5) return 'Cozy late night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
