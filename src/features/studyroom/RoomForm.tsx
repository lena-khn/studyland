/** Room settings shared by "New study room" (lobby) and "Room settings" (in the room). */
import { STUDY_PLACES, isPlusPlace } from '@/features/studyroom/themes';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { PlusBadge } from '@/features/plus/PlusMark';
import { openLimit, plusGate, useAllowance, useHasPlus } from '@/stores/plus';
import { TrialChip } from '@/features/plus/TrialChip';
import { LIMITS } from '@/game/plans';
import { Input, Select } from '@/components/ui';
import type { RoomAccess } from '@/services/social';
import { cn } from '@/lib/utils';

/** @deprecated every place is the full room now */
export const CAFE_ENVS = { has: (_: string) => true };
export const ACCESS_LABEL: Record<RoomAccess, string> = { invite: 'Invite only', friends: 'Friends', public: 'Open (moderated)' };
export const AMBIENCES: Array<{ id: string; label: string; mix: Record<string, number> }> = [
  { id: 'cafe', label: 'Café murmur', mix: { cafe: 0.45, keyboard: 0.12 } },
  { id: 'rain', label: 'Rain on the window', mix: { rain: 0.55, cafe: 0.18 } },
  { id: 'fireplace', label: 'Fireplace', mix: { fireplace: 0.5, rain: 0.12 } },
  { id: 'nature', label: 'Garden birds', mix: { birds: 0.35, wind: 0.2 } },
  { id: 'quiet', label: 'Quiet', mix: {} },
];

/** Shared fields for creating and editing a room. */
export function RoomForm(p: {
  name: string;
  setName: (v: string) => void;
  subject: string;
  setSubject: (v: string) => void;
  env: string;
  setEnv: (v: string) => void;
  access: RoomAccess;
  setAccess: (v: RoomAccess) => void;
  capacity: number;
  setCapacity: (v: number) => void;
  ambience: string;
  setAmbience: (v: string) => void;
  focus: number;
  setFocus: (v: number) => void;
  brk: number;
  setBrk: (v: number) => void;
}) {
  const hasPlus = useHasPlus();
  const places = useAllowance('study-places');
  const max = hasPlus ? LIMITS.plus.roomCapacity : LIMITS.free.roomCapacity;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-bold">
          Room name
          <Input value={p.name} onChange={(e) => p.setName(e.target.value)} maxLength={40} placeholder="Library buddies" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">
          Subject <span className="sr-only">(optional)</span>
          <Input value={p.subject} onChange={(e) => p.setSubject(e.target.value)} maxLength={40} placeholder="Biology, essays, coding…" />
        </label>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-bold">Place</legend>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {STUDY_PLACES.map((e) => {
            const plus = isPlusPlace(e.id);
            const locked = plus && !hasPlus && places.left === 0;
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (locked) return openLimit('study-places', { id: e.id, title: e.name, preview: <PlaceVignette place={e.id} /> });
                    p.setEnv(e.id);
                    p.setAmbience(e.ambience);
                  }}
                  aria-pressed={p.env === e.id}
                  aria-label={`${e.name}${plus ? (locked ? ', StudyLand Plus, locked' : ', StudyLand Plus') : ''}`}
                  className={cn('relative flex w-full flex-col overflow-hidden rounded-control text-left text-xs font-bold transition', p.env === e.id ? 'ring-2 ring-[var(--sl-outline)] shadow-[0_0_0_6px_var(--sl-honey)]' : 'ring-1 ring-line hover:-translate-y-0.5')}
                >
                  <span className="block h-20">
                    <PlaceVignette place={e.id} />
                  </span>
                  {plus && <PlusBadge className="absolute right-1.5 top-1.5" size={20} locked={locked} />}
                  <span className="flex items-center justify-between gap-1 bg-card px-2 py-1">
                    <span className="truncate">{e.name}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {!hasPlus && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
            <TrialChip feature="study-places" />
            <span>Places with a star are Plus. A try is used when a session starts there, not before, and friends you invite never need Plus.</span>
          </div>
        )}
      </fieldset>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm font-bold">
          Focus
          <Select value={p.focus} onChange={(e) => p.setFocus(Number(e.target.value))}>
            {[15, 25, 30, 45, 50, 60, 90].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">
          Break
          <Select value={p.brk} onChange={(e) => p.setBrk(Number(e.target.value))}>
            {[3, 5, 10, 15].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">
          People
          <Select
            value={Math.min(p.capacity, max)}
            onChange={(e) => {
              const n = Number(e.target.value);
              // bigger rooms are a Plus feature: the server caps Free hosts at LIMITS.free too
              if (n > max) {
                plusGate('feature', 'large-rooms', { title: `Rooms for up to ${LIMITS.plus.roomCapacity}` });
                return;
              }
              p.setCapacity(n);
            }}
          >
            {Array.from({ length: LIMITS.plus.roomCapacity - 1 }, (_, i) => i + 2).map((n) => (
              <option key={n} value={n}>
                up to {n}
                {n > max ? ' · Plus (locked)' : ''}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">
          Ambience
          <Select value={p.ambience} onChange={(e) => p.setAmbience(e.target.value)}>
            {AMBIENCES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-bold">Who can come in</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ['invite', 'Invite only', 'Friends you invite and people with your link.'],
              ['friends', 'Friends', 'Any of your friends can walk in from the lobby.'],
              ['public', 'Open (moderated)', 'Anyone your age can join. Filtered chat, reports and blocking apply.'],
            ] as Array<[RoomAccess, string, string]>
          ).map(([v, label, hint]) => (
            <button key={v} type="button" onClick={() => p.setAccess(v)} aria-pressed={p.access === v} className={cn('rounded-control p-2 text-left transition', p.access === v ? 'bg-[#cfe7d6] ring-2 ring-[#57ad82]' : 'bg-bg2 ring-1 ring-line hover:-translate-y-0.5')}>
              <span className="block text-sm font-extrabold">{label}</span>
              <span className="block text-xs text-muted">{hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

