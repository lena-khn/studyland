/**
 * Procedural ambient sound engine (Web Audio API). Every sound is synthesised
 * in the browser — no recordings, no third-party audio, no licensing needed.
 */
export type SoundId = 'rain' | 'thunder' | 'ocean' | 'forest' | 'birds' | 'fireplace' | 'wind' | 'white' | 'brown' | 'keyboard' | 'cafe' | 'crickets'
  // StudyLand Plus sound collections (src/game/plans.ts)
  | 'train' | 'chimes' | 'stream' | 'pages' | 'city';

export const SOUNDS: Array<{ id: SoundId; name: string; hint: string }> = [
  { id: 'rain', name: 'Rain', hint: 'Soft rain on the window' },
  { id: 'thunder', name: 'Thunder', hint: 'Distant rolling thunder' },
  { id: 'ocean', name: 'Ocean waves', hint: 'Slow waves on the shore' },
  { id: 'forest', name: 'Forest', hint: 'Rustling leaves' },
  { id: 'birds', name: 'Birds', hint: 'Little morning chirps' },
  { id: 'fireplace', name: 'Fireplace', hint: 'Crackling logs' },
  { id: 'wind', name: 'Wind', hint: 'Breezy afternoon' },
  { id: 'white', name: 'White noise', hint: 'Bright, even hiss' },
  { id: 'brown', name: 'Brown noise', hint: 'Deep, warm rumble' },
  { id: 'keyboard', name: 'Keyboard typing', hint: 'Someone working nearby' },
  { id: 'cafe', name: 'Café ambience', hint: 'Murmurs and cups' },
  { id: 'crickets', name: 'Night crickets', hint: 'A calm summer night' },
  { id: 'train', name: 'Night train', hint: 'Wheels on the rails, a slow sway' },
  { id: 'chimes', name: 'Wind chimes', hint: 'Glass chimes on a porch' },
  { id: 'stream', name: 'Garden stream', hint: 'Water over pebbles' },
  { id: 'pages', name: 'Library pages', hint: 'Pages turning, a pencil nearby' },
  { id: 'city', name: 'City rain', hint: 'Tyres on wet streets, far away' },
];

type NoiseKind = 'white' | 'pink' | 'brown';

class Voice {
  gain: GainNode;
  private nodes: AudioNode[] = [];
  private timers: number[] = [];
  constructor(
    private ctx: AudioContext,
    out: AudioNode,
  ) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
  }
  track<T extends AudioNode>(n: T) {
    this.nodes.push(n);
    return n;
  }
  every(ms: () => number, fn: () => void) {
    const loop = () => {
      fn();
      this.timers.push(window.setTimeout(loop, ms()));
    };
    this.timers.push(window.setTimeout(loop, ms()));
  }
  stop() {
    this.timers.forEach((t) => clearTimeout(t));
    this.nodes.forEach((n) => {
      try {
        (n as AudioScheduledSourceNode).stop?.();
      } catch {
        /* already stopped */
      }
      n.disconnect();
    });
    this.gain.disconnect();
  }
  get context() {
    return this.ctx;
  }
}

export class AmbientMixer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices = new Map<SoundId, Voice>();
  private buffers = new Map<NoiseKind, AudioBuffer>();

  private ensure() {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private noise(kind: NoiseKind) {
    const ctx = this.ensure();
    let buf = this.buffers.get(kind);
    if (!buf) {
      const len = ctx.sampleRate * 4;
      buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w * 0.5;
        else if (kind === 'pink') {
          b0 = 0.99765 * b0 + w * 0.099046;
          b1 = 0.963 * b1 + w * 0.2965164;
          b2 = 0.57 * b2 + w * 1.0526913;
          d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.12;
        } else {
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.2;
        }
      }
      this.buffers.set(kind, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  private filter(type: BiquadFilterType, freq: number, q = 0.7) {
    const f = this.ensure().createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  private burst(v: Voice, freq: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass') {
    const ctx = v.context;
    const src = this.noise('white');
    const f = this.filter(type, freq, 2);
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(v.gain);
    src.start(t, Math.random() * 3);
    src.stop(t + dur + 0.05);
  }

  private chirp(v: Voice, vol: number) {
    const ctx = v.context;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    const base = 2200 + Math.random() * 1800;
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.5), t + 0.08);
    o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.16);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(v.gain);
    o.start(t);
    o.stop(t + 0.2);
  }

  /** A short cricket trill: a few quick pulses of a high sine. */
  private cricket(v: Voice, vol: number) {
    const ctx = v.context;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    const n = 3 + Math.floor(Math.random() * 3);
    o.frequency.value = 4100 + Math.random() * 900;
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < n; i++) {
      const s = t + i * 0.065;
      g.gain.linearRampToValueAtTime(vol, s + 0.012);
      g.gain.linearRampToValueAtTime(0, s + 0.048);
    }
    o.connect(g).connect(v.gain);
    o.start(t);
    o.stop(t + n * 0.065 + 0.05);
  }

  private build(id: SoundId): Voice {
    const ctx = this.ensure();
    const v = new Voice(ctx, this.master!);
    const loop = (kind: NoiseKind, ...chain: AudioNode[]) => {
      const src = v.track(this.noise(kind));
      let node: AudioNode = src;
      chain.forEach((c) => {
        v.track(c);
        node.connect(c);
        node = c;
      });
      node.connect(v.gain);
      src.start(0, Math.random() * 3);
      return src;
    };
    const lfo = (target: AudioParam, rate: number, depth: number) => {
      const o = v.track(ctx.createOscillator());
      const g = v.track(ctx.createGain());
      o.frequency.value = rate;
      g.gain.value = depth;
      o.connect(g).connect(target);
      o.start();
    };
    switch (id) {
      case 'white':
        loop('white', this.filter('lowpass', 9000));
        break;
      case 'brown':
        loop('brown', this.filter('lowpass', 900));
        break;
      case 'rain': {
        loop('pink', this.filter('highpass', 500), this.filter('lowpass', 7000));
        v.every(
          () => 40 + Math.random() * 120,
          () => this.burst(v, 3000 + Math.random() * 3000, 0.04, 0.25),
        );
        break;
      }
      case 'thunder': {
        const g = v.track(ctx.createGain());
        g.gain.value = 0;
        loop('brown', this.filter('lowpass', 180), g);
        v.every(
          () => 12000 + Math.random() * 20000,
          () => {
            const t = ctx.currentTime;
            g.gain.cancelScheduledValues(t);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(1.6, t + 0.6 + Math.random());
            g.gain.exponentialRampToValueAtTime(0.001, t + 5 + Math.random() * 3);
          },
        );
        break;
      }
      case 'ocean': {
        const g = v.track(ctx.createGain());
        g.gain.value = 0.55;
        loop('pink', this.filter('lowpass', 1100), g);
        lfo(g.gain, 0.09, 0.45);
        break;
      }
      case 'forest': {
        const f = this.filter('bandpass', 1400, 0.5);
        const g = v.track(ctx.createGain());
        g.gain.value = 0.6;
        loop('pink', f, g);
        lfo(g.gain, 0.17, 0.3);
        v.every(
          () => 3000 + Math.random() * 7000,
          () => this.chirp(v, 0.05),
        );
        break;
      }
      case 'birds':
        v.every(
          () => 300 + Math.random() * 2500,
          () => {
            const n = 1 + Math.floor(Math.random() * 3);
            for (let i = 0; i < n; i++) window.setTimeout(() => this.chirp(v, 0.12), i * 160);
          },
        );
        break;
      case 'crickets':
        // a hushed night bed plus scattered trills
        loop('pink', this.filter('lowpass', 500), (() => {
          const g = ctx.createGain();
          g.gain.value = 0.12;
          return g;
        })());
        v.every(
          () => 260 + Math.random() * 900,
          () => this.cricket(v, 0.035 + Math.random() * 0.03),
        );
        break;
      case 'fireplace':
        loop('brown', this.filter('lowpass', 500));
        v.every(
          () => 60 + Math.random() * 400,
          () => this.burst(v, 1500 + Math.random() * 2500, 0.03 + Math.random() * 0.04, 0.5, 'highpass'),
        );
        break;
      case 'wind': {
        const f = this.filter('bandpass', 600, 1.2);
        loop('white', f);
        lfo(f.frequency, 0.07, 300);
        break;
      }
      case 'train': {
        // a low carriage rumble that sways, and the double clack of the rail joints
        const g = v.track(ctx.createGain());
        g.gain.value = 0.55;
        loop('brown', this.filter('lowpass', 260), g);
        lfo(g.gain, 0.35, 0.12);
        v.every(
          () => 1150 + Math.random() * 120,
          () => {
            this.burst(v, 420 + Math.random() * 80, 0.09, 0.55, 'lowpass');
            window.setTimeout(() => this.burst(v, 380, 0.08, 0.45, 'lowpass'), 170);
          },
        );
        break;
      }
      case 'chimes': {
        // soft pentatonic glass, long decays, never in a pattern
        const notes = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093];
        v.every(
          () => 1800 + Math.random() * 5200,
          () => {
            const n = 1 + Math.floor(Math.random() * 3);
            for (let i = 0; i < n; i++)
              window.setTimeout(() => {
                const t = ctx.currentTime;
                const o = ctx.createOscillator();
                const o2 = ctx.createOscillator();
                const gg = ctx.createGain();
                const f = notes[Math.floor(Math.random() * notes.length)];
                o.frequency.value = f;
                o2.frequency.value = f * 2.76; // a bell-like partial
                gg.gain.setValueAtTime(0, t);
                gg.gain.linearRampToValueAtTime(0.06, t + 0.01);
                gg.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
                o.connect(gg);
                o2.connect(gg);
                gg.connect(v.gain);
                o.start(t);
                o2.start(t);
                o.stop(t + 3.3);
                o2.stop(t + 3.3);
              }, i * (180 + Math.random() * 260));
          },
        );
        break;
      }
      case 'stream': {
        const f = this.filter('bandpass', 1800, 0.8);
        const g = v.track(ctx.createGain());
        g.gain.value = 0.5;
        loop('pink', this.filter('highpass', 300), f, g);
        lfo(f.frequency, 0.6, 500);
        lfo(g.gain, 1.7, 0.12);
        v.every(
          () => 80 + Math.random() * 260,
          () => this.burst(v, 900 + Math.random() * 1600, 0.05, 0.18),
        );
        break;
      }
      case 'pages': {
        // a hush, the occasional page turn and a few pencil strokes
        loop('brown', this.filter('lowpass', 400), (() => {
          const g = ctx.createGain();
          g.gain.value = 0.18;
          return g;
        })());
        v.every(
          () => 6000 + Math.random() * 9000,
          () => this.burst(v, 2200 + Math.random() * 800, 0.35, 0.22, 'highpass'),
        );
        v.every(
          () => 900 + Math.random() * 3500,
          () => {
            const k = 2 + Math.floor(Math.random() * 4);
            for (let i = 0; i < k; i++) window.setTimeout(() => this.burst(v, 5200 + Math.random() * 1500, 0.06, 0.12), i * 110);
          },
        );
        break;
      }
      case 'city': {
        // distant traffic hum and, now and then, tyres hissing through puddles
        loop('brown', this.filter('lowpass', 220), (() => {
          const g = ctx.createGain();
          g.gain.value = 0.35;
          return g;
        })());
        v.every(
          () => 3500 + Math.random() * 7000,
          () => {
            const src = this.noise('pink');
            const f = this.filter('bandpass', 1400, 0.9);
            const gg = ctx.createGain();
            const t = ctx.currentTime;
            gg.gain.setValueAtTime(0, t);
            gg.gain.linearRampToValueAtTime(0.35, t + 1.2);
            gg.gain.linearRampToValueAtTime(0, t + 2.8);
            f.frequency.setValueAtTime(900, t);
            f.frequency.linearRampToValueAtTime(2200, t + 1.2);
            f.frequency.linearRampToValueAtTime(700, t + 2.8);
            src.connect(f).connect(gg).connect(v.gain);
            src.start(t, Math.random() * 3);
            src.stop(t + 3);
          },
        );
        break;
      }
      case 'keyboard':
        v.every(
          () => (Math.random() < 0.08 ? 900 + Math.random() * 1600 : 70 + Math.random() * 120),
          () => this.burst(v, 2500 + Math.random() * 1500, 0.035, 0.6),
        );
        break;
      case 'cafe': {
        const g = v.track(ctx.createGain());
        g.gain.value = 0.7;
        loop('pink', this.filter('bandpass', 700, 0.6), g);
        lfo(g.gain, 0.3, 0.2);
        v.every(
          () => 2500 + Math.random() * 6000,
          () => {
            const o = ctx.createOscillator();
            const gg = ctx.createGain();
            const t = ctx.currentTime;
            o.frequency.value = 2400 + Math.random() * 1200;
            gg.gain.setValueAtTime(0.05, t);
            gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
            o.connect(gg).connect(v.gain);
            o.start(t);
            o.stop(t + 0.45);
          },
        );
        break;
      }
    }
    return v;
  }

  /** Apply the full mixer state. Voices are created lazily and torn down at volume 0. */
  apply(volumes: Partial<Record<SoundId, number>>, master: number, muted: boolean) {
    const anyOn = !muted && Object.values(volumes).some((v) => (v ?? 0) > 0);
    if (!anyOn && !this.ctx) return;
    const ctx = this.ensure();
    this.master!.gain.setTargetAtTime(muted ? 0 : master, ctx.currentTime, 0.1);
    for (const s of SOUNDS) {
      const vol = volumes[s.id] ?? 0;
      let voice = this.voices.get(s.id);
      if (vol > 0 && !muted) {
        if (!voice) {
          voice = this.build(s.id);
          this.voices.set(s.id, voice);
        }
        voice.gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.2);
      } else if (voice) {
        const vv = voice;
        vv.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
        this.voices.delete(s.id);
        window.setTimeout(() => vv.stop(), 600);
      }
    }
  }

  duck(on: boolean) {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(on ? 0.05 : 1, this.ctx.currentTime, 0.2);
  }

  chime() {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    [659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.18);
      g.gain.linearRampToValueAtTime(0.18, t + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 1.2);
      o.connect(g).connect(ctx.destination);
      o.start(t + i * 0.18);
      o.stop(t + i * 0.18 + 1.3);
    });
  }
}

export const mixer = new AmbientMixer();
