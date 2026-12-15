import { useState } from 'react';
import { Pause, Play, Save, Trash2, Volume2, VolumeX } from 'lucide-react';
import { SOUNDS, mixer } from '@/lib/audio';
import { BUILTIN_PRESETS, PLUS_PRESETS, useSound, type SoundPreset } from '@/stores/sound';
import { isPlus } from '@/game/plans';
import { openLimit, startUse, useHasPlus } from '@/stores/plus';
import { TrialChip } from '@/features/plus/TrialChip';
import { PlusLockInline, PlusStar } from '@/features/plus/PlusMark';
import { Button, Input, Slider } from '@/components/ui';
import { cn } from '@/lib/utils';

/** Tiny sound-wave glyph whose bars grow with the volume (purely decorative). */
function Waves({ v }: { v: number }) {
  const h = [0.5, 0.9, 0.65, 1, 0.55];
  return (
    <svg viewBox="0 0 22 14" width={22} height={14} aria-hidden className="shrink-0">
      {h.map((k, i) => {
        const bh = 3 + k * 10 * Math.max(0.15, v);
        return <rect key={i} x={i * 4.5} y={14 - bh} width={3} height={bh} rx={1.5} fill={v > 0 ? 'var(--sl-sky-strong)' : 'var(--sl-border)'} />;
      })}
    </svg>
  );
}

export function SoundMixer({ compact = false }: { compact?: boolean }) {
  const s = useSound();
  const [name, setName] = useState('');
  const hasPlus = useHasPlus();
  const [sampling, setSampling] = useState<string | null>(null);
  /** Plus sounds can be heard before upgrading: eight seconds, then the mix goes back. */
  const sample = (vols: Partial<Record<string, number>>, id: string) => {
    setSampling(id);
    mixer.apply({ ...s.volumes, ...vols } as typeof s.volumes, s.master, false);
    window.setTimeout(() => {
      const now = useSound.getState();
      mixer.apply(now.volumes, now.master, now.muted || !now.playing);
      setSampling((x) => (x === id ? null : x));
    }, 8000);
  };
  const [sampled, setSampled] = useState<string | null>(null);
  const free = (p: SoundPreset) => Object.keys(p.volumes).every((id) => !isPlus('sound', id));
  const start = () => {
    s.setPlaying(true);
    mixer.apply(s.volumes, s.master, s.muted);
  };
  const stop = () => {
    s.setPlaying(false);
    mixer.apply({}, s.master, true);
  };
  const shown = compact ? SOUNDS.filter((x) => ['rain', 'cafe', 'fireplace', 'ocean', 'brown', 'birds'].includes(x.id)) : SOUNDS;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2.5 rounded-tile bg-sky/40 p-2 pr-3">
        {s.playing ? (
          <Button size="sm" variant="secondary" onClick={stop}>
            <Pause size={16} /> Stop
          </Button>
        ) : (
          <Button size="sm" onClick={start}>
            <Play size={16} fill="currentColor" /> Play
          </Button>
        )}
        <button
          onClick={s.toggleMute}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card shadow-[0_2px_0_var(--sl-border)] ring-1 ring-line transition hover:-translate-y-0.5"
          aria-label={s.muted ? 'Unmute all' : 'Mute all'}
          aria-pressed={s.muted}
        >
          {s.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <Slider label="Master volume" value={s.master} onChange={s.setMaster} className="flex-1" />
      </div>
      <div className={cn('grid gap-2', compact ? 'grid-cols-2' : 'sm:grid-cols-2')}>
        {shown.map((snd) => {
          const v = s.volumes[snd.id] ?? 0;
          return (
            <div
              key={snd.id}
              className={cn(
                'rounded-control px-3 py-2.5 transition-all duration-200',
                v > 0 ? 'bg-sky/45 shadow-[inset_0_-3px_0_rgba(108,185,216,.35)]' : 'bg-bg2/70 hover:-translate-y-0.5 hover:bg-bg2',
              )}
            >
              <div className="mb-1 flex items-center gap-2 text-sm font-extrabold">
                <Waves v={v} />
                <span className="flex-1 truncate">{snd.name}</span>
                {isPlus('sound', snd.id) && (hasPlus ? <PlusStar size={14} /> : <PlusLockInline />)}
                {!(isPlus('sound', snd.id) && !hasPlus) && <span className="text-xs font-bold text-muted tabular-nums">{Math.round(v * 100)}%</span>}
              </div>
              {isPlus('sound', snd.id) && !hasPlus ? (
                <div className="flex items-center gap-2 text-xs font-bold">
                  <button type="button" className="rounded-full bg-card px-2.5 py-1 ring-1 ring-line hover:ring-[var(--sl-outline)]" onClick={() => sample({ [snd.id]: 0.5 }, snd.id)} disabled={sampling === snd.id}>
                    {sampling === snd.id ? 'playing…' : 'listen'}
                  </button>
                  <button type="button" className="text-muted underline underline-offset-2 hover:text-ink" onClick={() => openLimit('ambient-sounds', { title: snd.name })}>
                    part of plus
                  </button>
                </div>
              ) : (
              <Slider
                label={`${snd.name} volume`}
                value={v}
                onChange={(val) => {
                  s.setVolume(snd.id, val);
                  if (!s.playing) start();
                }}
              />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        {[...BUILTIN_PRESETS.filter((p) => !free(p)), ...PLUS_PRESETS].map((p) => (
          <button
            key={p.id}
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full bg-card px-3.5 py-1.5 text-sm font-extrabold shadow-[0_2px_0_var(--sl-border)] ring-1 ring-line transition hover:-translate-y-0.5"
            onClick={() => {
              if (!hasPlus) {
                sample(p.volumes, p.id);
                setSampled(p.id);
                return;
              }
              s.loadPreset(p.id);
              mixer.apply(p.volumes, s.master, false);
            }}
          >
            {hasPlus ? <PlusStar size={13} title={null} /> : <PlusLockInline />} {sampling === p.id ? 'playing…' : p.name}
          </button>
        ))}
        {[...BUILTIN_PRESETS.filter(free), ...s.presets].map((p) => (
          <span key={p.id} className="inline-flex items-center rounded-full bg-card shadow-[0_2px_0_var(--sl-border)] ring-1 ring-line transition hover:-translate-y-0.5">
            <button
              className="rounded-full px-3.5 py-1.5 text-sm font-extrabold"
              onClick={() => {
                // a mix saved on Plus still opens: its free sounds play, the rest can be heard for a moment
                if (!hasPlus && !free(p)) sample(p.volumes, p.id);
                else {
                  s.loadPreset(p.id);
                  mixer.apply(p.volumes, s.master, false);
                }
              }}
            >
              {sampling === p.id ? 'playing…' : p.name}
            </button>
            {!BUILTIN_PRESETS.includes(p) && (
              <button className="pr-2.5 text-muted hover:text-danger" onClick={() => s.deletePreset(p.id)} aria-label={`Delete preset ${p.name}`}>
                <Trash2 size={13} />
              </button>
            )}
          </span>
        ))}
        <button
          className="rounded-full px-3.5 py-1.5 text-sm font-extrabold text-muted hover:bg-ink/5 hover:text-ink"
          onClick={() => {
            s.silence();
            mixer.apply({}, s.master, s.muted);
          }}
        >
          Peaceful silence
        </button>
      </div>
      {!hasPlus && sampled && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted" role="status">
          That was a few seconds of a Plus mix.
          <button type="button" className="font-semibold text-ink underline underline-offset-2" onClick={() => openLimit('ambient-sounds', { title: [...BUILTIN_PRESETS, ...PLUS_PRESETS].find((p) => p.id === sampled)?.name })}>
            See what’s in Plus
          </button>
        </p>
      )}
      {!compact && (
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!(await startUse('sound-mixes'))) return;
            s.savePreset(name);
            setName('');
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this mix" aria-label="Preset name" maxLength={30} />
          <Button type="submit" variant="secondary">
            <Save size={16} /> Save
          </Button>
          <TrialChip feature="sound-mixes" short className="self-center" />
        </form>
      )}
      <p className="text-sm text-muted">All sounds are made live in your browser. StudyLand is lovely in silence too.</p>
    </div>
  );
}
