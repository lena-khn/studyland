/**
 * The floating interface over the study café. One surface style (`.hud-surface`),
 * one button (`.hud-btn`), one type ramp (see "Study room HUD" in index.css), so
 * nothing is styled on its own.
 *
 *  top centre    shared timer: phase, time left, progress ring; host controls on hover/focus
 *  top left      room name, subject and who's here
 *  top right     participants, invite, view settings
 *  bottom centre seat, activity, reactions, sounds · hide, leave
 *  bottom right  group chat (collapsed to one button)
 *  bottom left   zoom (pointer devices; touch uses pinch)
 *
 * Secondary choices live in panels that open from their button and close on Esc.
 */
import { TrialChip } from '@/features/plus/TrialChip';
import { useEffect, useState, type ReactNode } from 'react';
import { Armchair, BookOpen, Check, Eye, EyeOff, Locate, LogOut, MessageCircle, Minus, Music2, Pause, Play, Plus, Settings2, SmilePlus, Square, UserPlus, X } from 'lucide-react';
import type { PhaseInfo } from '@/features/community/rules';
import { sessionMinutes } from '@/features/community/rules';
import { AvatarWithStatus } from '@/features/community/bits';
import type { AvatarConfig } from '@/assets/characters';
import type { RoomLighting } from '@/services/social';
import { cn, formatDuration } from '@/lib/utils';
import { REACTIONS, ReactionIcon, type ReactionId } from './reactions';
import { ACTIVITIES } from './useStudyRoom';
import { QUICK_PHRASES, phraseText, type PhraseId } from './quickchat';
import type { StudyActivity } from './StudyScene';

/* ───────── primitives ───────── */
export function HudButton({ label, onClick, children, pressed, expanded, small, className, tone }: { label: string; onClick: () => void; children: ReactNode; pressed?: boolean; expanded?: boolean; small?: boolean; className?: string; tone?: 'danger' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      className={cn('hud-btn', small && 'hud-btn-sm', tone === 'danger' && 'hud-btn-danger', className)}
    >
      {children}
    </button>
  );
}

export function HudPanel({ title, children, onClose, className, origin }: { title: string; children: ReactNode; onClose: () => void; className?: string; origin?: string }) {
  return (
    <div className={cn('hud-surface hud-pop pointer-events-auto p-2', className)} role="dialog" aria-label={title} style={origin ? ({ ['--hud-origin' as string]: origin } as React.CSSProperties) : undefined}>
      <div className="flex items-center justify-between py-1 pl-2.5 pr-0.5">
        <span className="hud-label">{title}</span>
        <HudButton label="Close" onClick={onClose} small>
          <X />
        </HudButton>
      </div>
      {children}
    </div>
  );
}

/* ───────── timer ───────── */
/** A small clock face: 12 ticks, a soft track and a glowing arc with a bead at its tip. */
function Dial({ progress, color, size = 52, paused }: { progress: number; color: string; size?: number; paused?: boolean }) {
  const c0 = size / 2;
  const r = c0 - 5;
  const len = 2 * Math.PI * r;
  const p = Math.max(0.001, Math.min(1, progress));
  const a = p * 2 * Math.PI - Math.PI / 2;
  return (
    <span className="hud-dial" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={c0} cy={c0} r={r + 4} fill="var(--sl-card-2)" />
        {Array.from({ length: 12 }, (_, i) => {
          const t = (i / 12) * 2 * Math.PI;
          const big = i % 3 === 0;
          const r1 = r - 7;
          const r2 = r - (big ? 11.5 : 9.5);
          return <line key={i} x1={c0 + Math.sin(t) * r1} y1={c0 - Math.cos(t) * r1} x2={c0 + Math.sin(t) * r2} y2={c0 - Math.cos(t) * r2} stroke="var(--hud-faint)" strokeWidth={big ? 1.6 : 1} strokeLinecap="round" opacity={big ? 0.9 : 0.55} />;
        })}
        <circle cx={c0} cy={c0} r={r} fill="none" stroke="var(--hud-line)" strokeWidth={4} />
        <g className={paused ? undefined : 'hud-dial-glow'}>
          <circle cx={c0} cy={c0} r={r} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${len * p} ${len}`} transform={`rotate(-90 ${c0} ${c0})`} className="transition-[stroke-dasharray] duration-1000 ease-linear" />
          <circle cx={c0 + Math.cos(a) * r} cy={c0 + Math.sin(a) * r} r={3.6} fill="var(--sl-card)" stroke={color} strokeWidth={1.5} className="transition-all duration-1000 ease-linear" />
        </g>
        <circle cx={c0} cy={c0} r={2.2} fill={color} />
      </svg>
    </span>
  );
}

export function TimerHud({ phase, canControl, onPause, onResume, onEnd }: { phase: PhaseInfo; canControl: boolean; onPause: () => void; onResume: () => void; onEnd: () => void }) {
  const focus = phase.phase === 'focus';
  const label = phase.paused ? 'Paused' : focus ? 'Focus' : 'Break';
  const color = phase.paused ? 'var(--hud-faint)' : focus ? 'var(--hud-focus)' : 'var(--hud-break)';
  const ink = phase.paused ? 'var(--hud-muted)' : focus ? 'var(--sl-accent-ink)' : '#3f6573';
  // ending stops everyone's session, so it takes a second tap (it sits right next to pause)
  const [arming, setArming] = useState(false);
  useEffect(() => {
    if (!arming) return;
    const t = window.setTimeout(() => setArming(false), 4000);
    return () => window.clearTimeout(t);
  }, [arming]);
  return (
    <div
      className={cn('hud-surface hud-clock group pointer-events-auto flex items-center gap-3.5', !phase.paused && 'hud-live')}
      style={{ ['--dial-c' as string]: color, ['--dial-ink' as string]: ink } as React.CSSProperties}
      role="timer"
      aria-live="off"
      aria-label={`${label}, ${formatDuration(phase.phaseLeftMs)} left${phase.cycles > 1 ? `, round ${phase.cycle} of ${phase.cycles}` : ''}`}
    >
      <Dial progress={phase.progress} color={color} paused={phase.paused} />
      <div className="flex flex-col gap-1.5">
        <span className={cn('hud-time', phase.paused && 'opacity-60')}>{formatDuration(phase.phaseLeftMs)}</span>
        <span className="flex items-center gap-2 whitespace-nowrap">
          <span className="hud-phase">
            <span className="hud-phase-dot" aria-hidden />
            {label}
          </span>
          {phase.cycles > 1 && (
            <span className="hud-rounds" title={`Round ${phase.cycle} of ${phase.cycles}`} aria-hidden>
              {Array.from({ length: phase.cycles }, (_, i) => (
                <i key={i} data-on={i < phase.cycle ? '' : undefined} data-now={i === phase.cycle - 1 ? '' : undefined} />
              ))}
            </span>
          )}
        </span>
      </div>
      {canControl && (
        <div className="-mr-2 flex items-center gap-1 transition-opacity duration-200 [@media(hover:hover)]:w-0 [@media(hover:hover)]:overflow-hidden [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:w-auto [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:w-auto [@media(hover:hover)]:group-hover:opacity-100">
          <span className="hud-sep mx-1" aria-hidden />
          <HudButton label={phase.paused ? 'Resume for everyone' : 'Pause for everyone'} onClick={phase.paused ? onResume : onPause} small className="hud-round">
            {phase.paused ? <Play /> : <Pause />}
          </HudButton>
          {arming ? (
            <button
              type="button"
              onClick={() => {
                setArming(false);
                onEnd();
              }}
              className="hud-btn hud-btn-danger h-8 w-auto whitespace-nowrap rounded-full px-3 text-[12px] font-bold"
              autoFocus
            >
              End for everyone?
            </button>
          ) : (
            <HudButton label="End the session for everyone" onClick={() => setArming(true)} small className="hud-round">
              <Square />
            </HudButton>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────── before a session starts ───────── */
function Choice({ label, value, options, onChange, unit }: { label: string; value: number; options: number[]; onChange: (v: number) => void; unit?: string }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="hud-label mb-1.5 px-0.5">{label}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            aria-pressed={value === o}
            className={cn('h-8 min-w-10 rounded-lg px-2.5 text-[13px] font-bold tabular-nums transition', value === o ? 'bg-[var(--hud-sel)] text-[var(--hud-on-sel)]' : 'bg-[var(--hud-hover)] text-[var(--hud-ink)] hover:bg-[var(--hud-press)]')}
          >
            {o}
            {unit && value === o ? <span className="ml-0.5 text-[11px] opacity-70">{unit}</span> : null}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function WaitingHud({ here, canStart, hostName, defaults, onStart, plusPlace = false }: { plusPlace?: boolean; here: number; canStart: boolean; hostName: string | null; defaults: { focus: number; brk: number }; onStart: (focus: number, brk: number, cycles: number) => void }) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(defaults.focus);
  const [brk, setBrk] = useState(defaults.brk);
  const [cycles, setCycles] = useState(2);
  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2">
      <div className="hud-surface flex items-center gap-3 py-2 pl-4 pr-2">
        <div className="flex flex-col py-0.5">
          <span className="text-[14px] font-bold leading-tight">Settling in</span>
          <span className="text-[12px] font-semibold text-[var(--hud-muted)]">{canStart ? `${here} here · start when everyone’s ready` : `${hostName ?? 'The host'} starts the timer`}</span>
        </div>
        {canStart && (
          <button type="button" className="hud-primary" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <Play size={15} strokeWidth={2.2} /> Start
          </button>
        )}
      </div>
      {canStart && open && (
        <HudPanel title="New session" onClose={() => setOpen(false)} className="w-[min(92vw,340px)]" origin="50% 0%">
          <div className="flex flex-col gap-3 px-2.5 pb-2 pt-1">
            <Choice label="Focus" value={focus} options={[25, 30, 45, 50, 60, 90]} onChange={setFocus} unit="min" />
            <Choice label="Break" value={brk} options={[5, 10, 15]} onChange={setBrk} unit="min" />
            <Choice label="Rounds" value={cycles} options={[1, 2, 3, 4]} onChange={setCycles} />
            <button
              type="button"
              className="hud-primary mt-1 w-full"
              onClick={() => {
                setOpen(false);
                onStart(focus, brk, cycles);
              }}
            >
              Start together · {sessionMinutes(focus, brk, cycles)} min
            </button>
            <div className="flex flex-col items-center gap-1.5">
              <TrialChip feature="host-sessions" />
              {plusPlace && <TrialChip feature="study-places" />}
            </div>
          </div>
        </HudPanel>
      )}
    </div>
  );
}

/* ───────── corners ───────── */
export function RoomInfo({ name, subject, here, conn }: { name: string; subject?: string; here: number; conn: 'connecting' | 'live' | 'lost' }) {
  return (
    <div className="hud-surface pointer-events-auto max-w-[min(42vw,260px)] px-3.5 py-2">
      <div className="truncate font-display text-[15px] font-medium leading-snug">{name}</div>
      <div className="truncate text-[12px] font-semibold text-[var(--hud-muted)]">
        {subject ? `${subject} · ` : ''}
        {here} here
      </div>
      {conn !== 'live' && (
        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-bold text-[var(--hud-break)]" role="status">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
          {conn === 'connecting' ? 'Connecting…' : 'Reconnecting… your minutes are safe'}
        </div>
      )}
    </div>
  );
}

export function PeopleCluster({
  faces,
  here,
  canInvite,
  peopleOpen,
  viewOpen,
  onInvite,
  onPeople,
  onView,
}: {
  faces: AvatarConfig[];
  here: number;
  canInvite: boolean;
  peopleOpen: boolean;
  viewOpen: boolean;
  onInvite: () => void;
  onPeople: () => void;
  onView: () => void;
}) {
  const shown = faces.slice(0, 3);
  return (
    <div className="hud-surface pointer-events-auto flex items-center gap-0.5 p-1">
      <button type="button" onClick={onPeople} aria-expanded={peopleOpen} aria-label={`People in the room: ${here}`} title="People in the room" className="hud-btn hud-btn-wide gap-2 px-2">
        <span className="flex -space-x-2" aria-hidden>
          {shown.map((cfg, i) => (
            <span key={i} className="rounded-full ring-2 ring-[var(--hud-solid)]">
              <AvatarWithStatus cfg={cfg} size={24} />
            </span>
          ))}
        </span>
        <span className="text-[13px] font-bold tabular-nums">{here}</span>
      </button>
      {canInvite && (
        <HudButton label="Invite friends" onClick={onInvite}>
          <UserPlus />
        </HudButton>
      )}
      <HudButton label="View and room settings" onClick={onView} expanded={viewOpen}>
        <Settings2 />
      </HudButton>
    </div>
  );
}

export type ToolPanel = 'activity' | 'react' | 'sound' | null;

export function Toolbar({ panel, setPanel, choosing, onChoose, onHide, onLeave }: { panel: ToolPanel; setPanel: (p: ToolPanel) => void; choosing: boolean; onChoose: () => void; onHide: () => void; onLeave: () => void }) {
  const toggle = (p: ToolPanel) => setPanel(panel === p ? null : p);
  return (
    <nav className="hud-surface pointer-events-auto flex items-center gap-0.5 p-1" aria-label="Room tools">
      <HudButton label={choosing ? 'Done choosing a seat' : 'Change seat'} onClick={onChoose} pressed={choosing}>
        <Armchair />
      </HudButton>
      <HudButton label="Study activity" onClick={() => toggle('activity')} expanded={panel === 'activity'}>
        <BookOpen />
      </HudButton>
      <HudButton label="Send a reaction" onClick={() => toggle('react')} expanded={panel === 'react'}>
        <SmilePlus />
      </HudButton>
      <HudButton label="Ambient sounds" onClick={() => toggle('sound')} expanded={panel === 'sound'}>
        <Music2 />
      </HudButton>
      <span className="hud-sep mx-1" aria-hidden />
      <HudButton label="Hide the interface (H)" onClick={onHide}>
        <EyeOff />
      </HudButton>
      <HudButton label="Leave the room" onClick={onLeave} tone="danger">
        <LogOut />
      </HudButton>
    </nav>
  );
}

export function ChatButton({ open, unread, onToggle }: { open: boolean; unread: boolean; onToggle: () => void }) {
  return (
    <div className="hud-surface pointer-events-auto p-1">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-label={unread ? 'Room chat, new messages' : 'Room chat'} title="Room chat" className="hud-btn hud-btn-wide gap-2 px-3">
        <MessageCircle />
        <span className="hidden text-[13px] font-bold sm:inline">Chat</span>
        {unread && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--hud-break)] ring-2 ring-[var(--hud-solid)]" />}
      </button>
    </div>
  );
}

export function ZoomControls({ onIn, onOut, onHome }: { onIn: () => void; onOut: () => void; onHome: () => void }) {
  return (
    <div className="hud-surface pointer-events-auto hidden flex-col p-1 [@media(hover:hover)]:flex" aria-label="Camera">
      <HudButton label="Zoom in (+)" onClick={onIn} small>
        <Plus />
      </HudButton>
      <HudButton label="Zoom out (−)" onClick={onOut} small>
        <Minus />
      </HudButton>
      <HudButton label="Back to the tables (0)" onClick={onHome} small>
        <Locate />
      </HudButton>
    </div>
  );
}

/* ───────── quick chat ───────── */
/** Tap a phrase: it pops over your head for everyone in the room. */
export function QuickPhrases({ onPick, className }: { onPick: (p: PhraseId) => void; className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)} role="group" aria-label="Quick chat">
      {QUICK_PHRASES.map((p) => (
        <button key={p.id} type="button" onClick={() => onPick(p.id)} className="hud-chip">
          {p.text}
        </button>
      ))}
    </div>
  );
}

/** Recent quick-chat lines, newest at the bottom. */
export function SayLog({ log, nameOf, me }: { log: Array<{ key: number; from: string; phrase: PhraseId }>; nameOf: (id: string) => string | null; me: string }) {
  const lines = log.filter((l) => l.from === me || nameOf(l.from) != null).slice(-8);
  if (!lines.length) return <p className="px-2.5 py-3 text-center text-[13px] font-semibold text-[var(--hud-muted)]">Say hi with a quick phrase. It pops up over your head.</p>;
  return (
    <ul className="flex flex-col gap-1 px-1.5 py-1.5" aria-live="polite">
      {lines.map((l) => (
        <li key={l.key} className={cn('max-w-[85%] rounded-2xl px-3 py-1.5 text-[13px] font-semibold leading-snug', l.from === me ? 'self-end bg-[var(--hud-press)] text-[var(--sl-accent-ink)]' : 'self-start bg-[var(--hud-raise)] text-[var(--hud-ink)] shadow-[inset_0_0_0_1px_var(--hud-line)]')}>
          {l.from !== me && <span className="block text-[11px] font-extrabold text-[var(--hud-muted)]">{nameOf(l.from)}</span>}
          {phraseText(l.phrase)}
        </li>
      ))}
    </ul>
  );
}

/* ───────── panels ───────── */
export function ActivityPicker({ value, onPick }: { value: StudyActivity; onPick: (a: StudyActivity) => void }) {
  return (
    <div className="flex flex-col gap-0.5" role="radiogroup" aria-label="Study activity">
      {ACTIVITIES.map((a) => (
        <button key={a.id} type="button" role="radio" aria-checked={value === a.id} onClick={() => onPick(a.id)} className="hud-row">
          <span className="flex-1">{a.label}</span>
          {value === a.id && <Check size={16} strokeWidth={2} className="text-[var(--hud-focus)]" />}
        </button>
      ))}
      <p className="px-2.5 pb-1 pt-1.5 text-[12px] font-semibold text-[var(--hud-faint)]">Everyone sees your avatar do this while you focus.</p>
    </div>
  );
}

export function ReactionPicker({ onPick }: { onPick: (r: ReactionId) => void }) {
  return (
    <ul className="grid grid-cols-3 gap-1 p-1">
      {REACTIONS.map((r) => (
        <li key={r.id}>
          <button type="button" onClick={() => onPick(r.id)} className="flex w-full flex-col items-center gap-1 rounded-[var(--hud-r-sm)] px-2 py-2 text-[11px] font-bold text-[var(--hud-muted)] transition hover:bg-[var(--hud-press)] hover:text-[var(--hud-ink)] active:scale-95" title={r.label}>
            <ReactionIcon id={r.id} size={28} />
            <span className="leading-tight">{r.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const LIGHTS: Array<{ id: RoomLighting; label: string }> = [
  { id: 'auto', label: 'Clock' },
  { id: 'day', label: 'Day' },
  { id: 'golden', label: 'Golden' },
  { id: 'night', label: 'Night' },
  { id: 'rain', label: 'Rain' },
];

export function ViewSettings({
  showNames,
  setShowNames,
  lighting,
  canLight,
  onLighting,
  onRoomSettings,
}: {
  showNames: boolean;
  setShowNames: (v: boolean) => void;
  lighting?: RoomLighting;
  canLight: boolean;
  onLighting: (l: RoomLighting) => void;
  onRoomSettings?: () => void;
}) {
  return (
    <div className="flex flex-col gap-1 pb-1">
      <button type="button" role="switch" aria-checked={showNames} onClick={() => setShowNames(!showNames)} className="hud-row">
        <span className="flex-1">
          Always show names
          <span className="block text-[12px] font-semibold text-[var(--hud-faint)]">Otherwise hover or tap someone</span>
        </span>
        <span className={cn('relative h-5 w-9 rounded-full transition-colors', showNames ? 'bg-[var(--hud-focus)]' : 'bg-[var(--hud-press)]')} aria-hidden>
          <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-[var(--hud-ink)] transition-[left] duration-150', showNames ? 'left-[18px]' : 'left-0.5')} />
        </span>
      </button>
      {lighting && (
        <div className="px-2.5 pt-2">
          <div className="hud-label mb-1.5">Light {canLight ? '· for everyone' : '· set by the host'}</div>
          <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="Café light">
            {LIGHTS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={lighting === l.id}
                disabled={!canLight}
                onClick={() => onLighting(l.id)}
                title={l.id === 'auto' ? 'Follows each person’s own clock' : undefined}
                className={cn('h-8 rounded-lg text-[12px] font-bold transition disabled:cursor-default', lighting === l.id ? 'bg-[var(--hud-sel)] text-[var(--hud-on-sel)]' : 'bg-[var(--hud-hover)] text-[var(--hud-ink)] enabled:hover:bg-[var(--hud-press)] disabled:opacity-50')}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {onRoomSettings && (
        <button type="button" onClick={onRoomSettings} className="hud-row mt-1">
          <Settings2 size={16} strokeWidth={1.75} className="text-[var(--hud-muted)]" />
          <span className="flex-1">Room settings…</span>
        </button>
      )}
    </div>
  );
}

export function ShowUiButton({ onShow }: { onShow: () => void }) {
  return (
    <button type="button" onClick={onShow} className="sl-hud hud-surface hud-btn pointer-events-auto fixed bottom-4 right-4 z-10 opacity-50 transition-opacity hover:opacity-100 focus-visible:opacity-100" aria-label="Show the interface (H)" title="Show the interface (H)">
      <Eye />
    </button>
  );
}

/** A short line under the timer: hints and errors. */
export function HudNotice({ children, tone, onClick }: { children: ReactNode; tone?: 'danger'; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} className={cn('hud-surface hud-pop pointer-events-auto px-3.5 py-2 text-[13px] font-semibold', tone === 'danger' && 'text-[var(--hud-danger)]')} role={tone === 'danger' ? 'alert' : 'status'}>
      {children}
    </Tag>
  );
}
