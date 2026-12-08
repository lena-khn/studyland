/**
 * Settings → Sounds & alerts. Everything here is saved with the rest of the
 * settings (IndexedDB), so it carries across visits.
 */
import { useState } from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { Select, Slider, Toggle } from '@/components/ui';
import { useSettings } from '@/stores/settings';
import { useSound } from '@/stores/sound';
import { MELODIES, SOUND_THEMES, sfx, type Cue, type Melody } from '@/lib/sfx';
import { cn } from '@/lib/utils';
import { cueVolume, fire, playCue } from './fx';

const PREVIEWS: Array<{ cue: Cue; label: string }> = [
  { cue: 'start', label: 'Start' },
  { cue: 'pause', label: 'Pause' },
  { cue: 'resume', label: 'Resume' },
  { cue: 'focusEnd', label: 'Focus done' },
  { cue: 'breakStart', label: 'Break' },
  { cue: 'breakEnd', label: 'Break done' },
  { cue: 'points', label: 'Points' },
  { cue: 'invite', label: 'Invite' },
];

function PreviewBtn({ onClick, label, disabled }: { onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-ink/[0.05] px-3 text-[13px] font-bold transition-[transform,background-color] hover:-translate-y-0.5 hover:bg-ink/[0.09] active:translate-y-0 disabled:opacity-40" aria-label={`Preview: ${label}`}>
      <Play size={12} fill="currentColor" strokeWidth={0} />
      {label}
    </button>
  );
}

function Labeled({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2">
      <span>
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

export function SoundSettings({ onMessage }: { onMessage?: (m: string) => void }) {
  const s = useSettings();
  const fx = s.fx;
  const setFx = s.setFx;
  const ambient = useSound((x) => x.master);
  const setAmbient = useSound((x) => x.setMaster);
  const [msg, setMsg] = useState<string | null>(null);
  const say = (m: string) => (onMessage ? onMessage(m) : setMsg(m));

  const preview = (cue: Cue, melody?: Melody) => {
    if (cueVolume(cue) <= 0) return say(fx.muteAll ? 'Mute all is on.' : 'Timer sounds are off.');
    playCue(cue, melody);
  };

  return (
    <div className="flex flex-col">
      <div className={cn('mb-2 flex items-center justify-between gap-3 rounded-tile px-4 py-3', fx.muteAll ? 'bg-peach/60' : 'bg-bg2')}>
        <span className="flex items-center gap-2.5 font-bold">
          {fx.muteAll ? <VolumeX size={18} /> : <Volume2 size={18} />}
          {fx.muteAll ? 'Everything is muted' : 'Sounds are on'}
        </span>
        <button
          type="button"
          aria-pressed={fx.muteAll}
          onClick={() => {
            setFx({ muteAll: !fx.muteAll });
            if (!fx.muteAll) sfx.stopAll();
          }}
          className="sl-ctl h-9 !w-auto shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-bold"
        >
          {fx.muteAll ? 'Unmute' : 'Mute all'}
        </button>
      </div>

      <Toggle checked={fx.timerSounds} onChange={(v) => setFx({ timerSounds: v })} label="Timer sounds" description="Start, pause, resume and the end of each focus and break." />
      <div className={cn('flex flex-col', (!fx.timerSounds || fx.muteAll) && 'pointer-events-none opacity-50')}>
        <Labeled label="Timer volume">
          <Slider label="Timer volume" value={fx.timerVolume} onChange={(v) => setFx({ timerVolume: v })} className="w-48" />
        </Labeled>
        <Labeled label="Focus complete">
          <span className="flex items-center gap-2">
            <Select aria-label="Focus complete sound" value={fx.focusDoneSound} onChange={(e) => setFx({ focusDoneSound: e.target.value as Melody })} className="h-9 w-40 py-0 text-sm">
              {MELODIES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
            <PreviewBtn label="Hear it" onClick={() => preview('focusEnd', fx.focusDoneSound)} disabled={fx.focusDoneSound === 'none'} />
          </span>
        </Labeled>
        <Labeled label="Break complete">
          <span className="flex items-center gap-2">
            <Select aria-label="Break complete sound" value={fx.breakDoneSound} onChange={(e) => setFx({ breakDoneSound: e.target.value as Melody })} className="h-9 w-40 py-0 text-sm">
              {MELODIES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
            <PreviewBtn label="Hear it" onClick={() => preview('breakEnd', fx.breakDoneSound)} disabled={fx.breakDoneSound === 'none'} />
          </span>
        </Labeled>
      </div>

      <div className="mt-3">
        <span className="block font-bold">Sound theme</span>
        <div role="radiogroup" aria-label="Sound theme" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {SOUND_THEMES.map((t) => {
            const on = fx.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setFx({ theme: t.id });
                  if (!fx.muteAll) window.setTimeout(() => playCue('start'), 0);
                }}
                className={cn('rounded-tile px-3 py-2.5 text-left ring-1 transition-colors', on ? 'bg-[var(--sl-honey)] text-[#1d2a24] ring-[var(--sl-outline)]' : 'bg-card ring-line hover:bg-ink/[0.04]')}
              >
                <span className="block font-bold">{t.name}</span>
                <span className="block text-xs opacity-70">{t.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        <span className="block font-bold">Preview</span>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PREVIEWS.map((p) => (
            <PreviewBtn key={p.cue} label={p.label} onClick={() => preview(p.cue)} />
          ))}
        </div>
      </div>

      <Labeled label="Notification volume" hint="Points, invitations, friends arriving.">
        <Slider label="Notification volume" value={fx.notifVolume} onChange={(v) => setFx({ notifVolume: v })} className="w-48" />
      </Labeled>
      <Labeled label="Ambient volume" hint="Rain, café, birds and the rest of the mixer.">
        <Slider label="Ambient volume" value={ambient} onChange={setAmbient} className="w-48" />
      </Labeled>

      <Toggle checked={fx.inAppCards} onChange={(v) => setFx({ inAppCards: v })} label="Timer cards" description="Small cards when a session starts, pauses or ends. They never cover the clock." />
      <Toggle checked={fx.inviteNotifs} onChange={(v) => setFx({ inviteNotifs: v })} label="Study invitations" description="A card and a friendly ping when a friend invites you to a room." />
      <Toggle
        checked={s.browserNotifs}
        onChange={async (v) => {
          if (!v) return s.set({ browserNotifs: false });
          // permission is only asked for here, after you switch it on
          if (typeof Notification === 'undefined') return say('This browser doesn’t support notifications.');
          const p = await Notification.requestPermission();
          s.set({ browserNotifs: p === 'granted' });
          if (p !== 'granted') say('Permission wasn’t granted. You can change it in your browser’s site settings.');
          else
            void fire({ key: `test:${Date.now()}`, category: 'reward', title: 'Notifications are on', body: 'We’ll nudge you gently when a session ends.', cue: 'invite', tone: 'social', icon: 'bell', mood: 'wave', motion: 'wave' });
        }}
        label="Browser notifications"
        description="When StudyLand is open in a background tab. Nothing arrives once the browser is closed."
      />
      {msg && <p className="mt-2 rounded-control bg-bg2 px-3 py-2 text-sm font-semibold">{msg}</p>}
      <p className="mt-2 text-sm text-muted">Sounds wait for your first click or key press on the page, as browsers ask. Every sound is made in your browser; no recordings are downloaded.</p>
    </div>
  );
}
