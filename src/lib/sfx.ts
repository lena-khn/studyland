/**
 * Timer & notification sound effects, synthesised in the browser (Web Audio).
 *
 * No recordings, so no third-party audio or licences: every cue is a few
 * notes played on one of six small "instruments" (the sound themes). See
 * docs/SOUND_CREDITS.md.
 *
 * Rules this module enforces on its own:
 *  - nothing plays before the page has had a user gesture (autoplay policy);
 *  - the same cue can't stack on itself within a short window;
 *  - completion cues are exclusive: a new one stops the previous one;
 *  - `stopAll()` silences everything that's ringing, at once (used by Mute all).
 */

export type Cue = 'start' | 'pause' | 'resume' | 'focusEnd' | 'breakStart' | 'breakEnd' | 'points' | 'invite' | 'join';
export type SoundTheme = 'chimes' | 'bells' | 'wooden' | 'nature' | 'piano' | 'minimal';
export type Melody = 'bloom' | 'lullaby' | 'sparkle' | 'tower' | 'none';
export type Bus = 'timer' | 'notif';

export const SOUND_THEMES: Array<{ id: SoundTheme; name: string; hint: string }> = [
  { id: 'chimes', name: 'Soft chimes', hint: 'Airy glass chimes' },
  { id: 'bells', name: 'Cozy bells', hint: 'Warm little bells' },
  { id: 'wooden', name: 'Wooden', hint: 'Marimba and wood blocks' },
  { id: 'nature', name: 'Nature', hint: 'Water drops and birdsong' },
  { id: 'piano', name: 'Gentle piano', hint: 'Soft felt piano' },
  { id: 'minimal', name: 'Minimal', hint: 'Short, pure tones' },
];

export const MELODIES: Array<{ id: Melody; name: string }> = [
  { id: 'bloom', name: 'Bloom' },
  { id: 'lullaby', name: 'Lullaby' },
  { id: 'sparkle', name: 'Sparkle' },
  { id: 'tower', name: 'Bell tower' },
  { id: 'none', name: 'Silent' },
];

export const CUE_BUS: Record<Cue, Bus> = { start: 'timer', pause: 'timer', resume: 'timer', focusEnd: 'timer', breakStart: 'timer', breakEnd: 'timer', points: 'notif', invite: 'notif', join: 'notif' };

/** One note: semitones above the theme's root, start time (s), velocity 0..1, optional length multiplier. */
type Note = [semi: number, at: number, vel: number, len?: number];

const MELODY_NOTES: Record<Exclude<Melody, 'none'>, Note[]> = {
  // rising major arpeggio that settles on the octave: the "you did it" phrase
  bloom: [
    [0, 0, 0.55],
    [4, 0.16, 0.55],
    [7, 0.32, 0.6],
    [12, 0.5, 0.75, 1.6],
    [16, 0.82, 0.35, 1.8],
  ],
  lullaby: [
    [7, 0, 0.5],
    [4, 0.28, 0.45],
    [5, 0.56, 0.45],
    [2, 0.84, 0.45],
    [0, 1.12, 0.6, 2],
  ],
  sparkle: [
    [12, 0, 0.4],
    [16, 0.08, 0.4],
    [19, 0.16, 0.45],
    [24, 0.24, 0.5],
    [19, 0.4, 0.3],
    [24, 0.52, 0.55, 1.6],
  ],
  tower: [
    [12, 0, 0.7, 1.8],
    [7, 0.55, 0.55, 1.8],
    [0, 1.1, 0.6, 2.2],
  ],
};

const CUES: Record<Exclude<Cue, 'focusEnd' | 'breakEnd' | 'pause'>, Note[]> = {
  // a soft two-note chime, a fifth apart
  start: [
    [7, 0, 0.5],
    [12, 0.1, 0.45, 1.4],
  ],
  // subtle confirm: quick, quiet, upward
  resume: [
    [5, 0, 0.32, 0.6],
    [12, 0.07, 0.3, 0.8],
  ],
  // calm: slow, lower, falling
  breakStart: [
    [7, 0, 0.35, 1.5],
    [4, 0.3, 0.32, 1.5],
    [0, 0.6, 0.35, 2],
  ],
  // reward: a short glittering run
  points: [
    [12, 0, 0.3, 0.6],
    [16, 0.06, 0.3, 0.6],
    [19, 0.12, 0.32, 0.6],
    [24, 0.18, 0.4, 1.2],
  ],
  // friendly ping
  invite: [
    [7, 0, 0.45, 0.9],
    [14, 0.13, 0.45, 1.2],
  ],
  join: [[9, 0, 0.28, 0.9]],
};

/** Root note per theme (Hz) and how far a cue sits below/above it. */
const ROOT: Record<SoundTheme, number> = { chimes: 783.99, bells: 523.25, wooden: 392, nature: 880, piano: 440, minimal: 659.25 };
const BREAK_DROP = -5; // break cues sit a fourth lower: calmer

interface Instrument {
  note(ctx: AudioContext, out: AudioNode, f: number, t: number, vel: number, len: number, track: (n: AudioScheduledSourceNode) => void): void;
  /** the pause click */
  tap(ctx: AudioContext, out: AudioNode, t: number, track: (n: AudioScheduledSourceNode) => void): void;
}

function env(ctx: AudioContext, out: AudioNode, t: number, peak: number, attack: number, decay: number) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

function osc(ctx: AudioContext, type: OscillatorType, f: number, t: number, stop: number, to: AudioNode, track: (n: AudioScheduledSourceNode) => void) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.connect(to);
  o.start(t);
  o.stop(stop);
  track(o);
  return o;
}

let noiseBuf: AudioBuffer | null = null;
function noise(ctx: AudioContext) {
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  return s;
}

/** A tiny filtered-noise click plus a short sine: soft, not mechanical. */
function softClick(ctx: AudioContext, out: AudioNode, t: number, track: (n: AudioScheduledSourceNode) => void, freq = 1800, body = 520, vol = 0.22) {
  const n = noise(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 3;
  n.connect(bp).connect(env(ctx, out, t, vol, 0.002, 0.03));
  n.start(t);
  n.stop(t + 0.06);
  track(n);
  osc(ctx, 'sine', body, t, t + 0.12, env(ctx, out, t, vol * 0.8, 0.003, 0.08), track);
}

const INSTRUMENTS: Record<SoundTheme, Instrument> = {
  chimes: {
    note(ctx, out, f, t, vel, len, track) {
      const d = 1.6 * len;
      osc(ctx, 'sine', f, t, t + d + 0.1, env(ctx, out, t, 0.28 * vel, 0.006, d), track);
      osc(ctx, 'sine', f * 2.76, t, t + d * 0.5 + 0.1, env(ctx, out, t, 0.06 * vel, 0.004, d * 0.45), track);
      osc(ctx, 'sine', f * 5.4, t, t + 0.4, env(ctx, out, t, 0.025 * vel, 0.002, 0.25), track);
    },
    tap: (ctx, out, t, track) => softClick(ctx, out, t, track, 3200, 1560, 0.16),
  },
  bells: {
    note(ctx, out, f, t, vel, len, track) {
      const parts: Array<[ratio: number, amp: number, decay: number]> = [
        [0.5, 0.12, 2.4],
        [1, 0.26, 2.0],
        [2, 0.12, 1.3],
        [2.4, 0.08, 1.0],
        [3, 0.05, 0.8],
        [4.2, 0.03, 0.5],
      ];
      for (const [r, a, dk] of parts) osc(ctx, 'sine', f * r, t, t + dk * len + 0.1, env(ctx, out, t, a * vel, 0.004, dk * len), track);
    },
    tap: (ctx, out, t, track) => softClick(ctx, out, t, track, 2400, 1046, 0.18),
  },
  wooden: {
    note(ctx, out, f, t, vel, len, track) {
      osc(ctx, 'sine', f, t, t + 0.7 * len + 0.1, env(ctx, out, t, 0.36 * vel, 0.003, 0.55 * len), track);
      osc(ctx, 'sine', f * 4, t, t + 0.16, env(ctx, out, t, 0.09 * vel, 0.002, 0.1), track);
      osc(ctx, 'sine', f * 10, t, t + 0.05, env(ctx, out, t, 0.03 * vel, 0.001, 0.03), track);
    },
    tap: (ctx, out, t, track) => softClick(ctx, out, t, track, 1200, 330, 0.26),
  },
  nature: {
    note(ctx, out, f, t, vel, len, track) {
      // a water-drop pluck that slides up into a whistled note
      const g = env(ctx, out, t, 0.22 * vel, 0.01, 0.7 * len);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * 0.78, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      const vib = ctx.createOscillator();
      const vg = ctx.createGain();
      vib.frequency.value = 6;
      vg.gain.value = f * 0.012;
      vib.connect(vg).connect(o.frequency);
      o.connect(g);
      o.start(t);
      vib.start(t);
      o.stop(t + 0.8 * len + 0.1);
      vib.stop(t + 0.8 * len + 0.1);
      track(o);
      track(vib);
    },
    tap(ctx, out, t, track) {
      // a single drip
      const g = env(ctx, out, t, 0.2, 0.002, 0.12);
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(1400, t);
      o.frequency.exponentialRampToValueAtTime(700, t + 0.08);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.15);
      track(o);
    },
  },
  piano: {
    note(ctx, out, f, t, vel, len, track) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, t);
      lp.frequency.exponentialRampToValueAtTime(900, t + 1.2 * len);
      lp.connect(out);
      const d = 1.4 * len;
      osc(ctx, 'triangle', f, t, t + d + 0.1, env(ctx, lp, t, 0.3 * vel, 0.004, d), track);
      osc(ctx, 'sine', f * 2.003, t, t + d * 0.6 + 0.1, env(ctx, lp, t, 0.08 * vel, 0.004, d * 0.6), track);
      osc(ctx, 'sine', f * 0.998, t, t + d + 0.1, env(ctx, lp, t, 0.12 * vel, 0.004, d), track);
    },
    tap: (ctx, out, t, track) => softClick(ctx, out, t, track, 1600, 220, 0.2),
  },
  minimal: {
    note(ctx, out, f, t, vel, len, track) {
      osc(ctx, 'sine', f, t, t + 0.45 * len + 0.1, env(ctx, out, t, 0.24 * vel, 0.01, 0.35 * len), track);
    },
    tap: (ctx, out, t, track) => softClick(ctx, out, t, track, 2600, 880, 0.12),
  },
};

const semis = (root: number, s: number) => root * Math.pow(2, s / 12);

export interface PlayOpts {
  theme: SoundTheme;
  /** 0..1, already including the bus volume */
  volume: number;
  /** for focusEnd / breakEnd */
  melody?: Melody;
}

/** Notes a cue will play (exported for tests and the settings preview). */
export function cueNotes(cue: Cue, melody: Melody = 'bloom'): Note[] {
  if (cue === 'pause') return [];
  if (cue === 'focusEnd' || cue === 'breakEnd') return melody === 'none' ? [] : MELODY_NOTES[melody];
  return CUES[cue];
}

/** How long a cue rings, roughly (s). */
export function cueLength(cue: Cue, melody: Melody = 'bloom') {
  const n = cueNotes(cue, melody);
  return n.length ? Math.max(...n.map(([, at, , len = 1]) => at + 1.6 * len)) : 0.15;
}

const REPEAT_GUARD_MS = 260;

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private unlocked = false;
  private armed = false;
  private ringing = new Set<{ gain: GainNode; nodes: AudioScheduledSourceNode[]; exclusive: boolean; until: number }>();
  private lastCue = new Map<Cue, number>();

  /** Listen for the first gesture; until then nothing may play. */
  arm() {
    if (this.armed || typeof window === 'undefined') return;
    this.armed = true;
    const on = () => {
      this.unlocked = true;
      this.ensure();
      window.removeEventListener('pointerdown', on, true);
      window.removeEventListener('keydown', on, true);
      window.removeEventListener('touchend', on, true);
    };
    window.addEventListener('pointerdown', on, true);
    window.addEventListener('keydown', on, true);
    window.addEventListener('touchend', on, true);
  }

  get ready() {
    return this.unlocked;
  }

  private ensure() {
    if (!this.unlocked) return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      // a gentle limiter keeps stacked notes from ever getting harsh
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  /** Play a cue. Returns false when it was skipped (locked, silent, repeated). */
  play(cue: Cue, o: PlayOpts): boolean {
    if (o.volume <= 0) return false;
    const ctx = this.ensure();
    if (!ctx || !this.master) return false;
    const nowMs = performance.now();
    const last = this.lastCue.get(cue);
    if (last !== undefined && nowMs - last < REPEAT_GUARD_MS) return false;
    this.lastCue.set(cue, nowMs);

    const exclusive = cue === 'focusEnd' || cue === 'breakEnd';
    if (exclusive) this.stop((r) => r.exclusive, 0.08);

    const inst = INSTRUMENTS[o.theme] ?? INSTRUMENTS.chimes;
    const gain = ctx.createGain();
    gain.gain.value = Math.min(1, Math.max(0, o.volume));
    gain.connect(this.master);
    const nodes: AudioScheduledSourceNode[] = [];
    const track = (n: AudioScheduledSourceNode) => nodes.push(n);
    const t0 = ctx.currentTime + 0.02;
    const root = ROOT[o.theme] * (cue === 'breakStart' || cue === 'breakEnd' ? Math.pow(2, BREAK_DROP / 12) : 1);

    if (cue === 'pause') inst.tap(ctx, gain, t0, track);
    else for (const [s, at, vel, len = 1] of cueNotes(cue, o.melody)) inst.note(ctx, gain, semis(root, s), t0 + at, vel, len, track);
    if (!nodes.length) {
      gain.disconnect();
      return false;
    }
    const rec = { gain, nodes, exclusive, until: nowMs + cueLength(cue, o.melody) * 1000 + 400 };
    this.ringing.add(rec);
    window.setTimeout(() => {
      if (this.ringing.delete(rec)) gain.disconnect();
    }, rec.until - nowMs);
    return true;
  }

  private stop(which: (r: { exclusive: boolean }) => boolean, fade: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const r of [...this.ringing]) {
      if (!which(r)) continue;
      this.ringing.delete(r);
      r.gain.gain.cancelScheduledValues(t);
      r.gain.gain.setValueAtTime(r.gain.gain.value, t);
      r.gain.gain.linearRampToValueAtTime(0, t + fade);
      for (const n of r.nodes) {
        try {
          n.stop(t + fade + 0.01);
        } catch {
          /* already stopped */
        }
      }
      window.setTimeout(() => r.gain.disconnect(), (fade + 0.05) * 1000);
    }
  }

  /** Silence everything that's ringing right now. */
  stopAll() {
    this.stop(() => true, 0.03);
  }

  /** For the debug panel and tests in the browser. */
  get ringingCount() {
    return this.ringing.size;
  }
}

export const sfx = new Sfx();
